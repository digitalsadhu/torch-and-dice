import {
  ActiveDialogueState,
  ActiveWorldEvent,
  ArtisanId,
  BiomeId,
  BuildingId,
  BuildingState,
  CampaignState,
  CartTier,
  ChestEntity,
  ChronicleEntry,
  CodexBestiaryEntry,
  CodexLoreEntry,
  CombatActionMode,
  DialogueChoice,
  DialogueCondition,
  DialogueEffect,
  DungeonFloor,
  DungeonNpcEntity,
  DungeonState,
  FacingDir,
  FieldCodexState,
  FloatingText,
  HeroClass,
  HirelingRole,
  InteriorStationId,
  InventoryItem,
  LogTone,
  MonsterEntity,
  MonsterKind,
  NpcDefinition,
  OverworldState,
  PartyMember,
  PortalEntity,
  PropEntity,
  QuestState,
  SaveCategory,
  SpellId,
  TimeOfDay,
  TrapEntity,
  VisualEffect,
  WeatherId,
  WanderingGroupEntry,
  WorldEventEffect,
  WorldFactionId,
} from './types';
import {
  getArcaneDiscountMultiplier,
  getChurchDiscountMultiplier,
  getCrownRewardMultiplier,
  getFactionStanding,
  getMerchantBuyMultiplier,
  getMerchantSellBonus,
  getRangerForageBonus,
  getRangerLostReduction,
  getSylvanTownMultiplier,
  WORLD_FACTIONS,
} from '../data/factions';
import { TROPHY_DROP_RULES, TROPHY_RECIPES } from '../data/trophyCrafting';
import { generateCampfireBanter, pickBossEpithet, rollBattleScar } from '../data/personality';
import {
  BackstoryPerkId,
  DelveBondDef,
  getBackstoryDef,
  getDelveBondDef,
  getPromotedRetainerBackstory,
  pickDefaultBondForClass,
  rollBioForBackstory,
} from './backstoryRegistry';
import { runDungeonEcologyOnEntry } from '../data/dungeonEcology';
import { DUNGEON_ODDITIES_BY_ID } from '../data/dungeonOddities';
import { OVERWORLD_TREASURE_MAPS } from '../data/treasureMaps';
import { getCelestialAlignment, getSentientBladeWhisper } from '../data/livingMagic';
import { ONBOARDING_TIPS, OnboardingTipDef, OnboardingTipId } from '../data/onboardingTips';
import { getFloorEnvironment } from '../data/biomes';
import { getQuestRecommendedLevel, getSettlementTierInfo, getTownEconomy, getTownMageArchive } from '../data/worldPack';
import {
  buildInitialOverworldState,
  buildWildernessSkirmishFloor,
  DUNGEON_HEXES,
  findDungeonAtHex,
  findOverworldPath,
  findPoiAtHex,
  findTownAtHex,
  getAvailableCaravanContracts,
  getHexesInRadius,
  getHexNeighbors,
  getHexTerrain,
  hexDistance,
  hexKey,
  isHexPassable,
  OVERWORLD_HEIGHT,
  OVERWORLD_POIS,
  OVERWORLD_WIDTH,
  rollWildernessEncounter,
  TERRAIN_META,
  TOWN_HEXES,
} from '../data/overworldMap';
import { rollInitialWanderingPool, rollSingleWanderingGroup } from '../data/wanderingTables';
import { getCalendarDate, SEASON_META } from '../data/calendar';
import { getRoomIndexAt, getRoomNarration, RoomNarration } from '../data/roomNarrations';
import { rollWeatherForDay, WEATHER_META } from '../data/weather';
import { tickOverworldRoamers } from '../data/livingWorld';
import { spawnNamedBoss } from '../data/bosses';
import { BOSS_SPELLBOOK_DROPS, instantiateNamedItem, NAMED_ITEMS } from '../data/items';
import { ALL_NPCS, NPCS } from '../data/npcs';
import {
  findBuildingDoorAt,
  findBuildingDoorwayAt,
  findBuildingPlotAt,
  findScenicBuildingAt,
  findScenicBuildingDoorAt,
  findScenicBuildingDoorwayAt,
  findTownPath,
  getActiveTownStreetNpcs,
  getTownMapLayout,
  isTownGateTile,
  isTownTileWalkable,
} from '../data/townMaps';
import {
  findInteriorPath,
  findInteriorStationAt,
  getBuildingInterior,
  isInteriorExitTile,
  isInteriorTileWalkable,
  PlacedInteriorNpc,
  placeInteriorNpcs,
} from '../data/buildingInteriors';
import { BossDeathTheme, VfxSystem } from '../render/vfx';
import { getSpriteAtlas } from '../render/sprites';
import { sfx } from '../audio/sfx';
import {
  abilityMod,
  applyLevelUp,
  ARCANE_SPELLS,
  areFactionsRival,
  ARMORS,
  canLevelUp,
  CART_TIER_META,
  CLASS_META,
  computeCartCargoCn,
  computePartyEncumbrance,
  createHero,
  createHireling,
  createInitialCart,
  createLootItem,
  getClassTitle,
  getDefaultFactionForKind,
  getDelveMomentum,
  getEffectiveStr,
  getFactionLabel,
  getMasteryBonuses,
  getMasteryWeaponKey,
  getMaxTorchCapacity,
  getMemberAc,
  getMemberAttackBonus,
  getMemberMaxMoves,
  getMemberWeapon,
  getPrimeReqXpMultiplier,
  getRoleLabel,
  getSavingThrows,
  getScrollCaseCapacity,
  getSpellSlotLevels,
  getThiefSkills,
  getTurnUndeadRequirement,
  isArcaneCaster,
  isIntelligentFaction,
  makeId,
  MONSTER_TEMPLATES,
  spawnMonster,
  SPELLS,
  WEAPONS,
} from './bxRules';
import { computeVisibility, hasLineOfSight, isWalkableTile, VisibilityResult } from './fov';
import { hashSeed, rollDice, rollDie, SeededRng } from './rng';
import {
  clearSavedCampaign,
  createNewCampaign,
  getCurrentDungeon,
  getCurrentFloor,
  getCurrentTown,
  getOrGenerateFloor,
  loadCampaign,
  migrateCampaignState,
  NewCampaignOptions,
  rollTavernRecruits,
} from './world';
import { SaveSlotId, saveStore } from './saveStore';

export interface LevelUpReport {
  memberId: string;
  name: string;
  heroClass: HeroClass;
  oldLevel: number;
  newLevel: number;
  oldTitle: string;
  newTitle: string;
  hitDie: number;
  hpRoll: number;
  conMod: number;
  hpGained: number;
  oldMaxHp: number;
  newMaxHp: number;
  oldAtk: number;
  newAtk: number;
  saveDiffs: Array<{ label: string; oldVal: number; newVal: number }>;
  thiefDiffs?: {
    openLocks: [number, number];
    findTraps: [number, number];
    stealth: [number, number];
    pickPockets: [number, number];
    hearNoise: [number, number];
    backstab: [number, number];
  };
  scrollCaseDiff?: [number, number];
  turnUndeadNote?: string;
  newSlots: Array<{ slotIndex: number; spellLevel: number; school: 'arcane' | 'divine' }>;
  masteryPointsAvailable: number;
}

export interface ReachableResult {
  tiles: Map<string, number>;
}

export interface EndedTurnSnapshot {
  memberId: string;
  memberName: string;
  prevMovesRemaining: number;
  prevHasMoved: boolean;
  prevHasActed: boolean;
  prevGuarding: boolean;
}

export interface SleepTransitionInfo {
  locationName: string;
  kicker?: string;
  dateLabel: string;
  seasonLabel: string;
  seasonIcon: string;
  festivalName?: string;
  festivalIcon?: string;
  summary: string;
}

export interface OverworldRationStatus {
  standard: number;
  hearty: number;
  cartRations: number;
  total: number;
  dailyBurn: number;
  extraWeatherRation: number;
  daysLeft: number;
  starvationDays: number;
  canForageHere: boolean;
  onTownHex: boolean;
  level: 'ok' | 'low' | 'empty' | 'starving';
}

export interface RetreatPreviewInfo {
  chancePct: number;
  basePct: number;
  encTier: 'light' | 'heavy' | 'overloaded';
  allIncapacitated: boolean;
  adjacentFoes: number;
  adjacentFoeNames: string[];
  hasBossPursuer: boolean;
  outnumbered: boolean;
  scoutBonus: boolean;
  scoutReason: string | null;
  dropKind: 'gold' | 'rations' | 'none';
  estDropGold: number;
  dropRationsMin: number;
  dropRationsMax: number;
  torchBurn: number;
  streakLost: number;
  streakLabel: string | null;
  hirelingMoraleHit: boolean;
  isWilderness: boolean;
  onStairsUp: boolean;
}

export interface NpcQuestIndicator {
  hasAvailable: boolean;
  hasClaimable: boolean;
  availableIds: string[];
  claimableIds: string[];
}

export interface QuestGiverLocationInfo {
  npcId: string;
  npcName: string;
  townId: string;
  townName: string;
  buildingId?: BuildingId;
  buildingLabel?: string;
  isStreetNpc: boolean;
  isInCurrentTown: boolean;
}

export type LockActionMethod = 'key' | 'knock' | 'pick' | 'disarm' | 'force' | 'open';

export interface LockActionOption {
  method: LockActionMethod;
  label: string;
  tag: string;
  detail: string;
  tone: 'gold' | 'magic' | 'danger' | 'normal';
  disabled?: boolean;
}

export interface LockInteractionInfo {
  targetKind: 'door' | 'chest';
  x: number;
  y: number;
  chestId?: string;
  title: string;
  subtitle: string;
  statusWarnings: string[];
  options: LockActionOption[];
}

export interface CodexAtlasSummary {
  revealedHexes: number;
  totalHexes: number;
  mappedPct: number;
  dungeonsDiscovered: number;
  dungeonsPacified: number;
  totalDungeons: number;
  poisVisited: number;
  totalPois: number;
  bestiaryDiscovered: number;
  bestiaryMastered: number;
  totalMonsters: number;
}

export interface StairRetreatPreview {
  destinationLabel: string;
  overloaded: boolean;
  estDropGold: number;
  partingThreats: Array<{
    monsterName: string;
    targetName: string;
    targetHp: number;
    targetMaxHp: number;
    partingMod: number;
  }>;
}

export interface OddityOptionView {
  actionId: string;
  label: string;
  tag: string;
  detail: string;
  tone: 'gold' | 'magic' | 'danger' | 'normal';
  disabled?: boolean;
}

export interface OddityInteractionInfo {
  propId: string;
  oddityId: string;
  icon: string;
  title: string;
  description: string;
  probedHint: string | null;
  options: OddityOptionView[];
}

export interface BossDefeatBannerInfo {
  name: string;
  xp: number;
  theme: BossDeathTheme;
  subdued: boolean;
  isDungeonLord: boolean;
  subtitle?: string;
}

export interface LootAcquiredInfo {
  kind: 'chest' | 'boss' | 'library';
  title: string;
  subtitle?: string;
  gold?: number;
  streakLabel?: string;
  supplies?: string[];
  items: InventoryItem[];
  learnedSpell?: { name: string; level: number; description: string; learners: string[] };
  bossNames?: string[];
  xpGained?: number;
  questCompletedTitles?: string[];
}

export interface DiscoveryModalInfo {
  icon: string;
  eyebrow: string;
  title: string;
  body: string;
  effects: string[];
  tone?: 'gold' | 'good' | 'magic' | 'warn';
}

export type TownPanelAction =
  | { kind: 'building'; buildingId: BuildingId; stationId?: InteriorStationId | null }
  | { kind: 'station'; buildingId: BuildingId; stationId: InteriorStationId | null }
  | { kind: 'scenic'; scenicId: string }
  | { kind: 'exit_building' }
  | { kind: 'quests' }
  | { kind: 'map' }
  | { kind: 'overview' }
  | { kind: 'npc'; npcId: string }
  | { kind: 'dungeon'; dungeonId: string; depth?: number };

export class GameController {
  public state: CampaignState;
  public visibility: VisibilityResult = { visible: new Set(), light: new Map() };
  public floatingTexts: FloatingText[] = [];
  public effects: VisualEffect[] = [];
  public vfx = new VfxSystem();
  public awaitingRoundEndConfirm = false;
  public activeDialogue: ActiveDialogueState | null = null;
  public townAutoPath: Array<{ x: number; y: number }> = [];
  public dungeonAutoPath: Array<{ x: number; y: number }> = [];
  public overworldAutoPath: Array<{ q: number; r: number }> = [];
  public townPendingAction: TownPanelAction | null = null;
  public activeInteriorStationId: InteriorStationId | null = null;
  private pendingBarrelConfirmId: string | null = null;
  public onTownPanelAction?: (action: TownPanelAction) => void;
  public onSleepTransition?: (info: SleepTransitionInfo) => void;
  public onBossDefeated?: (info: BossDefeatBannerInfo) => void;
  public onLootAcquired?: (info: LootAcquiredInfo) => void;
  public onDiscoveryModal?: (info: DiscoveryModalInfo) => void;
  public onLockInteraction?: (info: LockInteractionInfo) => void;
  public onStairRetreatConfirm?: (preview: StairRetreatPreview) => void;
  public onOddityInteraction?: (info: OddityInteractionInfo) => void;
  public onRoomNarration?: (narration: RoomNarration) => void;
  public onTacticalTip?: (tip: OnboardingTipDef) => void;
  public onOpenCartManifest?: () => void;
  public activeDiceGame: {
    wagerGp: number;
    playerScore: number;
    rolls: Array<[number, number]>;
    lastRoll: [number, number] | null;
    houseTarget: number;
    luckRerollAvailable: boolean;
    doublePayout: boolean;
    status: 'playing' | 'won' | 'lost' | 'busted';
    message: string;
  } | null = null;
  private pendingBattleSpoils: {
    bossNames: string[];
    xpGained: number;
    items: InventoryItem[];
    gold: number;
    supplies: string[];
    questCompletedTitles: string[];
  } | null = null;

  private lastTownStepAt = 0;
  private lastDungeonStepAt = 0;
  private overworldWalkTimer: number | null = null;
  private lastTownPlacedKey = '';
  private endedTurnUndoStack: EndedTurnSnapshot[] = [];
  private nextFxId = 1;
  private listeners: Array<() => void> = [];
  private monsterTurnTimer: number | null = null;

  constructor() {
    this.state = loadCampaign() ?? createNewCampaign();
    // Clean up legacy phantom Threat on undiscovered, never-entered dungeons & re-sync world events!
    for (const d of Object.values(this.state.world.dungeons)) {
      if (!this.isDungeonThreatActive(d) && (d.threat ?? 0) > 0) {
        d.threat = 0;
      }
    }
    this.refreshThreatWorldEvents();
    this.syncAllActiveQuests();
    this.ensureTownPartyPositions(false);
    this.recomputeVisibility();
    if (this.state.combat.active) {
      const floor = getCurrentFloor(this.state);
      if (!floor || this.getEngagedMonsters(floor).length === 0) {
        this.resetCombatState();
        this.addLog('The corridor is quiet — combat ends.', 'good');
      } else if (this.state.combat.phase === 'monsters') {
        // Recover cleanly if the page was reloaded during the 240ms monster phase timer!
        this.scheduleMonsterPhase(false);
      } else if (!this.getActiveCombatMember()) {
        if (!this.selectNextReadyPartyMember()) {
          this.startCombatRound();
        }
      }
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private emit(): void {
    if (this.state.world.currentLocation.kind === 'town') {
      const tid = this.state.world.currentLocation.townId;
      if (!this.state.world.visitedTownIds) this.state.world.visitedTownIds = [];
      if (!this.state.world.visitedTownIds.includes(tid)) {
        this.state.world.visitedTownIds.push(tid);
      }
    }
    void saveStore.saveToSlot(saveStore.getActiveSlot(), this.state);
    for (const fn of this.listeners) fn();
  }

  public snapshotSafeTownBackup(): void {
    void saveStore.saveTownBackup(saveStore.getActiveSlot(), this.state);
  }

  public addLog(text: string, tone: LogTone = 'normal'): void {
    this.state.log.push({
      id: this.state.nextLogId++,
      text,
      tone,
    });
    if (this.state.log.length > 90) {
      this.state.log.splice(0, this.state.log.length - 90);
    }
  }

  private spawnFloat(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      id: this.nextFxId++,
      x,
      y,
      text,
      color,
      createdAt: performance.now(),
      durationMs: 950,
    });
  }

  private spawnEffect(
    kind: VisualEffect['kind'],
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: string,
    durationMs = 360
  ): void {
    this.effects.push({
      id: this.nextFxId++,
      kind,
      fromX,
      fromY,
      toX,
      toY,
      color,
      createdAt: performance.now(),
      durationMs,
    });
  }

  public pruneTransientFx(now: number): void {
    this.floatingTexts = this.floatingTexts.filter((f) => now - f.createdAt < f.durationMs);
    this.effects = this.effects.filter((e) => now - e.createdAt < e.durationMs);
  }

  public exportCampaignJson(): string {
    saveStore.markExported(this.state.world.day);
    return JSON.stringify(this.state, null, 2);
  }

  public applyLoadedCampaign(loaded: CampaignState, slot?: SaveSlotId, notice?: string): void {
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
      this.monsterTurnTimer = null;
    }
    if (slot) saveStore.setActiveSlot(slot);
    this.state = loaded;
    this.activeDialogue = null;
    this.dungeonAutoPath = [];
    this.townAutoPath = [];
    this.overworldAutoPath = [];
    this.floatingTexts = [];
    this.effects = [];
    for (const d of Object.values(this.state.world.dungeons)) {
      if (!this.isDungeonThreatActive(d) && (d.threat ?? 0) > 0) d.threat = 0;
    }
    this.refreshThreatWorldEvents();
    this.syncAllActiveQuests();
    this.ensureTownPartyPositions(false);
    this.recomputeVisibility();
    if (notice) this.addLog(notice, 'gold');
    this.emit();
  }

  public async loadFromSlot(slot: SaveSlotId, opts?: { silent?: boolean }): Promise<boolean> {
    const loaded = await saveStore.loadFromSlot(slot);
    if (!loaded) return false;
    this.applyLoadedCampaign(
      loaded,
      slot,
      opts?.silent ? undefined : `Loaded Campaign Slot ${slot} (Day ${loaded.world.day}).`
    );
    return true;
  }

  public async restoreSafeTownBackup(slot: SaveSlotId): Promise<boolean> {
    const bak = await saveStore.loadTownBackup(slot);
    if (!bak) return false;
    this.applyLoadedCampaign(
      bak,
      slot,
      `RESTORED SAFE-TOWN BACKUP for Slot ${slot} (Day ${bak.world.day})!`
    );
    return true;
  }

  public importCampaignJson(raw: string, targetSlot?: SaveSlotId): boolean {
    try {
      const parsed = migrateCampaignState(JSON.parse(raw) as CampaignState);
      if (!parsed) return false;
      this.applyLoadedCampaign(
        parsed,
        targetSlot ?? saveStore.getActiveSlot(),
        `Imported Borderlands campaign into Slot ${targetSlot ?? saveStore.getActiveSlot()}!`
      );
      this.snapshotSafeTownBackup();
      return true;
    } catch {
      return false;
    }
  }

  public startNewCampaign(
    targetSlot?: SaveSlotId,
    customSeed?: number,
    options?: NewCampaignOptions
  ): void {
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
      this.monsterTurnTimer = null;
    }
    const slot = targetSlot ?? saveStore.getActiveSlot();
    saveStore.setActiveSlot(slot);
    if (slot === 1) clearSavedCampaign();
    this.state = createNewCampaign(customSeed, options);
    this.activeDialogue = null;
    this.dungeonAutoPath = [];
    this.townAutoPath = [];
    this.overworldAutoPath = [];
    this.floatingTexts = [];
    this.effects = [];
    this.ensureTownPartyPositions(true);
    this.recomputeVisibility();
    this.emit();
    this.snapshotSafeTownBackup();
  }

  // ---------------------------------------------------------------------------
  // Party & Saving Throw Helpers
  // ---------------------------------------------------------------------------

  public getCartGuard(): PartyMember | null {
    const cart = this.state.cart;
    if (!cart || !cart.guardMemberId) return null;
    const guard = this.state.party.find(
      (m) => m.id === cart.guardMemberId && m.alive && m.kind === 'hireling'
    );
    return guard ?? null;
  }

  /** True when a hireling/warhound is stationed outside watching the Cart while the party delves underground. */
  public isMemberGuardingCartUnderground(member: PartyMember): boolean {
    const cart = this.state.cart;
    const loc = this.state.world.currentLocation;
    if (!cart || !cart.attached || !cart.guardMemberId) return false;
    if (loc.kind !== 'dungeon' || loc.depth < 1) return false;
    return member.id === cart.guardMemberId && member.alive && member.kind === 'hireling';
  }

  /** True when the party currently has physical access to their Expedition Cart (to load/unload cargo). */
  public isCartAccessibleHere(): boolean {
    const cart = this.state.cart;
    if (!cart) return false;
    const loc = this.state.world.currentLocation;
    if (loc.kind === 'town') {
      return cart.attached || cart.parkedTownId === loc.townId;
    }
    if (loc.kind === 'overworld') {
      return (
        cart.attached ||
        Boolean(cart.parkedHex && cart.parkedHex.q === loc.q && cart.parkedHex.r === loc.r)
      );
    }
    if (loc.kind === 'dungeon') {
      return loc.depth === 0 && cart.attached;
    }
    return false;
  }

  public getLivingParty(): PartyMember[] {
    return this.state.party.filter((m) => m.alive && !this.isMemberGuardingCartUnderground(m));
  }

  public getLivingHeroes(): PartyMember[] {
    return this.state.party.filter((m) => m.alive && m.kind === 'hero');
  }

  public getLivingHirelings(): PartyMember[] {
    return this.state.party.filter((m) => m.alive && m.kind === 'hireling');
  }

  /** In town, only living heroes walk the streets & interiors (Leader strictly at [0]); hirelings relax at the Tavern! */
  public getTownWalkingParty(): PartyMember[] {
    const heroes = this.getLivingHeroes();
    return heroes.length > 0 ? heroes : this.getLivingParty();
  }

  public getLeader(): PartyMember | null {
    return this.getLivingHeroes()[0] ?? this.getLivingParty()[0] ?? null;
  }

  public getActiveCombatMember(): PartyMember | null {
    if (!this.state.combat.active || !this.state.combat.activeMemberId) return null;
    return this.state.party.find((m) => m.id === this.state.combat.activeMemberId && m.alive) ?? null;
  }

  public isPartyWiped(): boolean {
    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) return true;
    // If every remaining living hero is permanently petrified to stone, the expedition cannot act!
    if (heroes.every((h) => h.petrified)) return true;
    return false;
  }

  /** Instantly rallies a fresh balanced 4-hero Lv 1 band in Town after a Party Wipe so players are never stuck! */
  public quickRecruitFreshBand(): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    if (this.getLivingHeroes().length > 0) return;

    const rng = new SeededRng(hashSeed(this.state.world.seed, `rally:${town.id}:${this.state.world.day}:${Date.now()}`));
    const classes: HeroClass[] = ['fighter', 'cleric', 'thief', 'magic-user'];
    const freshHeroes = classes.map((cls) => createHero(cls, rng, undefined, true));
    const hirelings = this.state.party.filter((m) => m.alive && m.kind === 'hireling');
    this.state.party = [...freshHeroes, ...hirelings];
    if (this.state.supplies.torches < 3) this.state.supplies.torches = 4;
    if (this.state.supplies.torchTurnsLeft <= 0) this.state.supplies.torchTurnsLeft = 60;
    if (this.state.supplies.rations < 4) this.state.supplies.rations = 4;
    this.ensureTownPartyPositions(true);
    sfx.play('levelup');
    this.addLog(
      `FRESH EXPEDITION RALLIED at ${town.name}! ${freshHeroes.map((h) => `${h.name} (${getRoleLabel(h)})`).join(', ')} take up the fallen band’s torch!`,
      'gold'
    );
    this.emit();
    this.onTownPanelAction?.({ kind: 'overview' });
  }

  public hasHeroBackstoryPerk(member: PartyMember, perk: BackstoryPerkId): boolean {
    return getBackstoryDef(member.backstoryId)?.perkId === perk;
  }

  public hasPartyBackstoryPerk(perk: BackstoryPerkId): boolean {
    return this.getLivingHeroes().some((h) => this.hasHeroBackstoryPerk(h, perk));
  }

  public recordHeroChronicle(member: PartyMember, text: string): void {
    if (member.kind !== 'hero') return;
    if (!Array.isArray(member.chronicle)) member.chronicle = [];
    const entry = { day: this.state.world.day, text };
    // Avoid back-to-back duplicate lines on the same day
    const last = member.chronicle[member.chronicle.length - 1];
    if (last && last.day === entry.day && last.text === entry.text) return;
    member.chronicle.push(entry);
    // Keep Day 1 origin entry + most recent 11 milestones (12 total max)
    if (member.chronicle.length > 12) {
      member.chronicle = [member.chronicle[0], ...member.chronicle.slice(-11)];
    }
  }

  public updateHeroBio(memberId: string, newBio: string): void {
    const member = this.state.party.find((m) => m.id === memberId && m.kind === 'hero');
    if (!member) return;
    const cleaned = newBio.replace(/\s+/g, ' ').trim().slice(0, 240);
    member.bio = cleaned || rollBioForBackstory(member.backstoryId ?? '', Date.now());
    this.emit();
  }

  public rerollHeroBio(memberId: string): void {
    const member = this.state.party.find((m) => m.id === memberId && m.kind === 'hero');
    if (!member) return;
    const def = getBackstoryDef(member.backstoryId);
    if (!def || def.bioTemplates.length === 0) return;
    const candidates = def.bioTemplates.filter((b) => b !== member.bio);
    const pool = candidates.length > 0 ? candidates : def.bioTemplates;
    member.bio = pool[Math.floor(Math.random() * pool.length)];
    this.emit();
  }

  public getHeroBondStatus(
    member: PartyMember
  ): { def: DelveBondDef; current: number; target: number; fulfilled: boolean } | null {
    if (member.kind !== 'hero') return null;
    const def = getDelveBondDef(member.bondId);
    if (!def) return null;
    const fulfilled = Boolean(member.bondFulfilled);
    let current = member.bondProgress ?? 0;
    switch (def.kind) {
      case 'banked_gp':
        current = this.state.treasuryGp + (this.state.bankedGp ?? 0);
        break;
      case 'gold_hauled':
        current =
          this.state.treasuryGp +
          (this.state.bankedGp ?? 0) +
          this.state.carriedGp +
          (this.state.cart?.haulGp ?? 0) +
          (this.state.cart?.goldGp ?? 0);
        break;
      case 'delves_survived':
        current = member.delvesSurvived ?? 0;
        break;
      case 'level_reached':
        current = member.level;
        break;
      case 'spells_or_level':
        current = member.level >= 3 ? def.target : member.bondProgress ?? 0;
        break;
      case 'boss_slain':
      case 'undead_slain':
      case 'floor_cleared':
        current = member.bondProgress ?? 0;
        break;
    }
    return {
      def,
      current: fulfilled ? def.target : Math.min(def.target, current),
      target: def.target,
      fulfilled,
    };
  }

  public checkPartyBonds(event?: {
    undeadSlain?: boolean;
    bossSlain?: boolean;
    floorCleared?: boolean;
    spellLearnedMemberId?: string;
  }): void {
    const living = this.getLivingHeroes();
    for (const hero of living) {
      if (hero.bondFulfilled) continue;
      const def = getDelveBondDef(hero.bondId);
      if (!def) continue;
      if (event?.undeadSlain && def.kind === 'undead_slain') {
        hero.bondProgress = (hero.bondProgress ?? 0) + 1;
      }
      if (event?.bossSlain && def.kind === 'boss_slain') {
        hero.bondProgress = (hero.bondProgress ?? 0) + 1;
      }
      if (event?.floorCleared && def.kind === 'floor_cleared') {
        hero.bondProgress = (hero.bondProgress ?? 0) + 1;
      }
      if (
        event?.spellLearnedMemberId &&
        def.kind === 'spells_or_level' &&
        (event.spellLearnedMemberId === hero.id || isArcaneCaster(hero))
      ) {
        hero.bondProgress = (hero.bondProgress ?? 0) + 1;
      }

      const status = this.getHeroBondStatus(hero);
      if (status && status.current >= status.target) {
        hero.bondFulfilled = true;
        const fastMult = this.hasHeroBackstoryPerk(hero, 'fast_learner') ? 1.05 : 1;
        const xpGain = Math.max(
          1,
          Math.round(def.xpReward * getPrimeReqXpMultiplier(hero) * fastMult)
        );
        hero.xp += xpGain;
        this.recordHeroChronicle(hero, `Fulfilled ambition "${def.title}" (+${xpGain} XP)!`);
        sfx.play('levelup');
        if (this.state.world.currentLocation.kind === 'dungeon') {
          this.spawnFloat(hero.x, hero.y, 'AMBITION FULFILLED!', '#ffd859');
        }
        this.addLog(
          `★ AMBITION FULFILLED!! ${hero.name} completes "${def.title}" — +${xpGain} XP!`,
          'gold'
        );
      }
    }
  }

  private rollSavingThrow(member: PartyMember, category: SaveCategory): { passed: boolean; roll: number; target: number } {
    const saves = getSavingThrows(member);
    const target = saves[category];
    const originSaveBonus =
      ((category === 'deathPoison' || category === 'paralysisStone') &&
        (this.hasHeroBackstoryPerk(member, 'undead_ward') ||
          this.hasHeroBackstoryPerk(member, 'veteran_grit'))
        ? 1
        : 0) +
      (category === 'deathPoison' && this.hasHeroBackstoryPerk(member, 'poison_ward') ? 1 : 0);
    const buffBonus =
      originSaveBonus +
      (member.blessedDelve ? 1 : 0) +
      ((member.protEvilRounds ?? 0) > 0 ? 1 : 0) +
      ((member.blessCombatRounds ?? 0) > 0 ? 1 : 0) +
      ((member.fearWardRounds ?? 0) > 0 ? 2 : 0) +
      (member.trinketTrait === 'divination_wand' ? 1 : 0) +
      (member.ringTrait === 'prot_good' || member.ringTrait === 'silver_honor' ? 1 : 0) -
      (member.pitCursed ? 1 : 0);
    const roll = rollDie(20) + buffBonus;
    return { passed: roll >= target, roll, target };
  }

  public hasPartyTrait(trait: NonNullable<PartyMember['ringTrait']>): boolean {
    return this.getLivingHeroes().some(
      (h) =>
        h.weaponTrait === trait ||
        h.armorTrait === trait ||
        h.ringTrait === trait ||
        h.trinketTrait === trait ||
        WEAPONS[h.weaponId]?.trait === trait
    );
  }

  private isMemberPoisonImmune(member: PartyMember): boolean {
    return (
      member.armorTrait === 'venomward' ||
      member.ringTrait === 'venomward' ||
      member.trinketTrait === 'venomward'
    );
  }

  /** True when exploring an open-sky outdoor floor (or skylight castle) during Dawn/Day/Dusk (0 torch burn!). */
  public isFloorSunlit(floorArg?: DungeonFloor | null): boolean {
    if (this.state.world.currentLocation.kind !== 'dungeon') return false;
    const floor = floorArg ?? getCurrentFloor(this.state);
    if (floor?.blueprintId?.startsWith('wilderness_skirmish_')) return true;
    const dungeon = getCurrentDungeon(this.state);
    if (!floor || !dungeon) return false;
    const env = getFloorEnvironment(floor, dungeon.theme);
    return env.openSky && this.getTimeOfDay() !== 'night';
  }

  public isPartyInDarkness(): boolean {
    if (this.state.world.currentLocation.kind !== 'dungeon') return false;
    if (this.isFloorSunlit()) return false;
    if (this.hasPartyTrait('revealing') || this.hasPartyTrait('glowing_light')) return false;
    return (
      this.state.supplies.torchTurnsLeft <= 0 &&
      (this.state.supplies.lightSpellTurns ?? 0) <= 0
    );
  }

  public hasActiveTorchbearer(): boolean {
    return this.state.party.some(
      (m) => m.alive && m.kind === 'hireling' && m.hirelingRole === 'torchbearer' && !m.fleeing
    );
  }

  /**
   * Classic 1981 B/X off-hand torch rule:
   * If you have no active Torchbearer (and aren't lit by a Light spell or Lantern of Revealing),
   * one hero must hold the party's torch in their off-hand (stowing shields & giving -2 ATK on 2H weapons).
   */
  public getHeroTorchCarrier(): PartyMember | null {
    if (this.isFloorSunlit()) return null;
    if (this.hasActiveTorchbearer()) return null;
    if ((this.state.supplies.lightSpellTurns ?? 0) > 0) return null;
    if (this.hasPartyTrait('revealing') || this.hasPartyTrait('glowing_light')) return null;
    if (this.state.supplies.torchTurnsLeft <= 0) return null;

    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) return null;
    if (this.state.torchCarrierId) {
      const preferred = heroes.find((h) => h.id === this.state.torchCarrierId);
      if (preferred) return preferred;
    }
    // Auto-select the first hero with a free offhand (no shield & 1-handed weapon), else first hero!
    const freeOffhand = heroes.find((h) => !h.hasShield && !getMemberWeapon(h).twoHanded);
    return freeOffhand ?? heroes[0];
  }

  public isMemberHoldingOffhandTorch(member: PartyMember): boolean {
    if (this.state.world.currentLocation.kind !== 'dungeon') return false;
    return this.getHeroTorchCarrier()?.id === member.id;
  }

  public setHeroTorchCarrier(
    memberId: string
  ): { ok: boolean; message: string; tone: 'good' | 'warn' | 'magic' } {
    const hero = this.getLivingHeroes().find((h) => h.id === memberId);
    if (!hero) return { ok: false, message: 'Hero not found.', tone: 'warn' };
    if (this.hasActiveTorchbearer()) {
      const msg = 'Your Torchbearer hireling is already carrying the party torch!';
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    const hasLitTorch = this.state.supplies.torchTurnsLeft > 0;
    const hasSpareTorch = this.state.supplies.torches > 0;
    if (!hasLitTorch && !hasSpareTorch) {
      const msg = 'No torches available! Buy torches at a Town Outfitter or cast Light.';
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }

    this.state.torchCarrierId = hero.id;
    const inUndergroundDungeon =
      this.state.world.currentLocation.kind === 'dungeon' && !this.isFloorSunlit();
    let litNote = '';
    if (
      inUndergroundDungeon &&
      !hasLitTorch &&
      hasSpareTorch &&
      (this.state.supplies.lightSpellTurns ?? 0) <= 0 &&
      !this.hasPartyTrait('revealing') &&
      !this.hasPartyTrait('glowing_light')
    ) {
      this.state.supplies.torches -= 1;
      this.state.supplies.torchTurnsLeft = 60;
      litNote = ' and lights a fresh torch (60 turns)';
    }

    const activelyHolding = this.isMemberHoldingOffhandTorch(hero);
    const shieldWarn = hero.hasShield ? ' (Shield stowed while holding torch!)' : '';
    const twoHandWarn = getMemberWeapon(hero).twoHanded ? ' (-2 ATK with 2H weapon while holding torch!)' : '';
    const msg = activelyHolding
      ? `${hero.name} takes the party torch in their off-hand${litNote}.${shieldWarn}${twoHandWarn}`
      : `${hero.name} is designated as the party’s torch carrier when underground.${shieldWarn}${twoHandWarn}`;
    this.addLog(msg, 'gold');
    this.recomputeVisibility();
    this.emit();
    return { ok: true, message: msg, tone: 'good' };
  }

  public getTorchLightRadius(): number {
    if (this.isFloorSunlit()) {
      return this.getTimeOfDay() === 'dusk' ? 7.0 : 8.2;
    }
    if (!this.isPartyInDarkness()) {
      const floor = getCurrentFloor(this.state);
      const dungeon = getCurrentDungeon(this.state);
      const mod = floor && dungeon ? getFloorEnvironment(floor, dungeon.theme).lightRadiusMod : 0;
      const base = this.hasActiveTorchbearer() ? 6.2 : 4.8;
      return Math.max(3.2, base + mod);
    }
    return 1.15;
  }

  public recomputeVisibility(): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) {
      this.visibility = { visible: new Set(), light: new Map() };
      return;
    }
    const living = this.getLivingParty();
    const radius = this.getTorchLightRadius();
    const inDark = this.isPartyInDarkness();
    const heroCarrierId = this.getHeroTorchCarrier()?.id;
    const sources = living.map((m) => {
      if (inDark) {
        // Authentic B/X Pitch Darkness: ONLY Dwarves & Elves get dim 2.2-tile Infravision; humans & hirelings are blind beyond arm's reach!
        const hasInfra = Boolean(m.heroClass && CLASS_META[m.heroClass].hasInfravision);
        return {
          x: m.x,
          y: m.y,
          radius: hasInfra ? 2.2 : 1.15,
        };
      }
      return {
        x: m.x,
        y: m.y,
        radius:
          m.kind === 'hireling' && m.hirelingRole === 'torchbearer'
            ? radius + 0.6
            : m.id === heroCarrierId
              ? radius + 0.3
              : Math.max(2.5, radius - 0.5),
      };
    });
    this.visibility = computeVisibility(floor, sources);

    // Field Codex passive recording: discovered biome & sighted living monsters in LOS
    const dungeon = getCurrentDungeon(this.state);
    if (dungeon) {
      this.recordCodexBiome(dungeon.theme);
      const locLabel = `${dungeon.name} (Fl ${floor.depth})`;
      for (const m of floor.monsters) {
        if (!m.alive) continue;
        if (this.visibility.visible.has(`${m.x},${m.y}`)) {
          this.recordBestiarySighting(m.kind, locLabel);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Field Codex, Bestiary & Vertical Shortcut Helpers (EX-4 & EX-5)
  // ---------------------------------------------------------------------------

  public getCodex(): FieldCodexState {
    if (!this.state.codex) {
      this.state.codex = {
        bestiary: {},
        lore: [],
        discoveredBiomes: [],
        stats: {
          secretDoorsFound: 0,
          crackedWallsBreached: 0,
          secretVaultsUnlocked: 0,
          shortcutsOpened: 0,
          librariesStudied: 0,
          shrinesExamined: 0,
        },
        unreadCount: 0,
      };
    }
    return this.state.codex;
  }

  public markCodexRead(): void {
    const codex = this.getCodex();
    if (codex.unreadCount > 0) {
      codex.unreadCount = 0;
      this.emit();
    }
  }

  private getCurrentCodexLocationLabel(): string {
    const loc = this.state.world.currentLocation;
    if (loc.kind === 'dungeon') {
      const dun = this.state.world.dungeons[loc.dungeonId];
      return dun ? `${dun.name} (Fl ${loc.depth})` : `Dungeon Fl ${loc.depth}`;
    }
    if (loc.kind === 'town') {
      return this.state.world.towns[loc.townId]?.name ?? 'Settlement';
    }
    const ow = this.state.world.overworld;
    if (ow) {
      const t = getHexTerrain(ow.partyHex.q, ow.partyHex.r);
      return `${TERRAIN_META[t].label} (${ow.partyHex.q},${ow.partyHex.r})`;
    }
    return 'Frontier';
  }

  public recordCodexBiome(biome: BiomeId): void {
    const codex = this.getCodex();
    if (!codex.discoveredBiomes.includes(biome)) {
      codex.discoveredBiomes.push(biome);
      codex.unreadCount += 1;
    }
  }

  public recordCodexLore(entry: Omit<CodexLoreEntry, 'day'>): boolean {
    const codex = this.getCodex();
    if (codex.lore.some((l) => l.id === entry.id)) return false;
    codex.lore.unshift({
      ...entry,
      day: this.state.world.day,
    });
    if (codex.lore.length > 120) {
      codex.lore.length = 120;
    }
    codex.unreadCount += 1;
    return true;
  }

  public recordBestiarySighting(kind: MonsterKind, locLabel?: string): void {
    const tpl = MONSTER_TEMPLATES[kind];
    if (!tpl) return;
    const codex = this.getCodex();
    const existing = codex.bestiary[kind];
    if (!existing) {
      codex.bestiary[kind] = {
        kind,
        firstSeenDay: this.state.world.day,
        firstSeenWhere: locLabel ?? this.getCurrentCodexLocationLabel(),
        seen: 1,
        slain: 0,
        parleyed: 0,
        tier: 1,
      };
      codex.unreadCount += 1;
    } else {
      existing.seen = Math.max(existing.seen, 1);
    }
  }

  public recordBestiaryKill(monster: MonsterEntity): void {
    const tpl = MONSTER_TEMPLATES[monster.kind];
    if (!tpl) return;
    this.recordBestiarySighting(monster.kind);
    const codex = this.getCodex();
    const entry = codex.bestiary[monster.kind]!;
    const prevTier = entry.tier;
    entry.slain += 1;
    if (entry.tier < 2) entry.tier = 2;
    if (entry.slain >= 3 || monster.boss || tpl.hitDice >= 5) {
      entry.tier = 3;
      entry.weaknessesKnown = true;
    }
    if (entry.tier > prevTier) {
      codex.unreadCount += 1;
      if (entry.tier === 3) {
        this.state.delveMonsterXp += 25;
        this.addLog(
          `Field Codex Mastered: ${tpl.name} — full tactical weaknesses & lore recorded in Codex [B] (+25 Delve XP)!`,
          'magic'
        );
      }
    }
  }

  public recordBestiaryParley(monster: MonsterEntity): void {
    const tpl = MONSTER_TEMPLATES[monster.kind];
    if (!tpl) return;
    this.recordBestiarySighting(monster.kind);
    const codex = this.getCodex();
    const entry = codex.bestiary[monster.kind]!;
    entry.parleyed += 1;
    if (entry.tier < 2) {
      entry.tier = 2;
      codex.unreadCount += 1;
    }
  }

  public recordBestiaryWeaknessObserved(kind: MonsterKind, note: string): void {
    const tpl = MONSTER_TEMPLATES[kind];
    if (!tpl) return;
    this.recordBestiarySighting(kind);
    const codex = this.getCodex();
    const entry = codex.bestiary[kind]!;
    if (entry.tier >= 3 && entry.weaknessesKnown) return;
    entry.tier = 3;
    entry.weaknessesKnown = true;
    codex.unreadCount += 1;
    this.addLog(`Field Note (${tpl.name}): ${note} — recorded in Field Codex [B]!`, 'magic');
  }

  public getCodexAtlasSummary(): CodexAtlasSummary {
    const codex = this.getCodex();
    const ow = this.state.world.overworld;
    const totalHexes = OVERWORLD_WIDTH * OVERWORLD_HEIGHT;
    const revealedHexes = ow ? ow.exploredHexes.length : 0;
    const mappedPct = Math.min(100, Math.round((revealedHexes / Math.max(1, totalHexes)) * 100));
    const allDungeons = Object.values(this.state.world.dungeons);
    const dungeonsDiscovered = allDungeons.filter(
      (d) => Object.keys(d.floors).length > 0 || (ow?.discoveredDungeons.includes(d.id) ?? false)
    ).length;
    const dungeonsPacified = allDungeons.filter((d) => d.bossDefeated).length;
    const entries = Object.values(codex.bestiary).filter((e): e is CodexBestiaryEntry => Boolean(e));
    return {
      revealedHexes,
      totalHexes,
      mappedPct,
      dungeonsDiscovered,
      dungeonsPacified,
      totalDungeons: allDungeons.length,
      poisVisited: ow ? ow.visitedPois.length : 0,
      totalPois: OVERWORLD_POIS.length,
      bestiaryDiscovered: entries.length,
      bestiaryMastered: entries.filter((e) => e.tier >= 3).length,
      totalMonsters: Object.keys(MONSTER_TEMPLATES).length,
    };
  }

  public researchBestiaryInTown(): boolean {
    if (this.state.world.currentLocation.kind !== 'town') return false;
    const cost = this.getEffectivePrice(30);
    const codex = this.getCodex();
    const candidates = (Object.values(codex.bestiary).filter((e): e is CodexBestiaryEntry => Boolean(e)) ?? [])
      .filter((e) => e.tier < 3)
      .slice(0, 2);
    if (candidates.length === 0) {
      this.addLog('Every creature currently in your Bestiary is already Mastered (Tier 3)!', 'normal');
      this.emit();
      return false;
    }
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to consult local scholars & study monster treatises.`, 'warn');
      this.emit();
      return false;
    }
    const names: string[] = [];
    for (const c of candidates) {
      c.tier = 3;
      c.weaknessesKnown = true;
      names.push(MONSTER_TEMPLATES[c.kind]?.name ?? c.kind);
    }
    sfx.play('quest');
    this.addLog(
      `Scholarly Research (${cost} GP): Mastered full Bestiary entries for ${names.join(' & ')} in your Field Codex [B]!`,
      'magic'
    );
    this.emit();
    return true;
  }

  public getUnlockedShortcutDepths(): number[] {
    const dun = getCurrentDungeon(this.state);
    if (!dun || !dun.unlockedShortcutDepths?.length) return [];
    return [...dun.unlockedShortcutDepths].filter((d) => d >= 2 && d <= dun.maxDepth).sort((a, b) => a - b);
  }

  public descendViaShortcut(targetDepth: number): void {
    if (this.state.combat.active) return;
    const dungeon = getCurrentDungeon(this.state);
    const floor = getCurrentFloor(this.state);
    if (!dungeon || !floor) return;
    if (floor.depth > 1) {
      this.addLog('Rope-shaft shortcuts can only be entered from the Staging Clearing or Floor 1!', 'warn');
      this.emit();
      return;
    }
    if (!dungeon.unlockedShortcutDepths?.includes(targetDepth)) {
      this.addLog(`No unlocked shortcut shaft leads to Floor ${targetDepth} yet.`, 'warn');
      this.emit();
      return;
    }

    this.state.world.currentLocation = {
      kind: 'dungeon',
      dungeonId: dungeon.id,
      depth: targetDepth,
    };
    const destFloor = getOrGenerateFloor(dungeon, targetDepth);
    if (!this.isFloorSunlit(destFloor)) {
      if (this.state.supplies.torchTurnsLeft <= 0 && this.state.supplies.torches > 0) {
        this.state.supplies.torches -= 1;
        this.state.supplies.torchTurnsLeft = 60;
      }
      if (this.state.supplies.torchTurnsLeft > 0) {
        this.state.supplies.torchTurnsLeft = Math.max(0, this.state.supplies.torchTurnsLeft - 5);
      }
    }
    const shaftProp = (destFloor.props ?? []).find(
      (p) => p.kind === 'shortcut_shaft' && (p.shortcutTargetDepth ?? targetDepth) === targetDepth
    );
    const anchor = shaftProp ? { x: shaftProp.x, y: shaftProp.y } : destFloor.stairsUp;
    this.deployPartyNear(destFloor, anchor.x, anchor.y);
    sfx.play('door');
    this.recomputeVisibility();
    this.addLog(
      `⛓ Rappelled down the unlocked Rope-Shaft Shortcut straight to ${dungeon.name} — Floor ${targetDepth} (-5T torchlight, bypassing upper floors)!`,
      'gold'
    );
    const eco = runDungeonEcologyOnEntry(dungeon, destFloor, this.state.world.day, this.state.fallen);
    for (const l of eco.logs) this.addLog(l.text, l.tone);
    this.checkRoomEntryNarration(destFloor);
    this.emit();
  }

  // ---------------------------------------------------------------------------
  // Classic 1981 B/X Non-Combat Dungeon Oddities Engine
  // ---------------------------------------------------------------------------

  public buildOddityInteractionInfo(prop: PropEntity): OddityInteractionInfo | null {
    if (prop.kind !== 'oddity' || !prop.oddityId) return null;
    const def = DUNGEON_ODDITIES_BY_ID[prop.oddityId];
    if (!def) return null;

    const living = this.getLivingHeroes();
    const s = this.state.supplies;
    const totalGold = this.state.carriedGp + this.state.treasuryGp;
    const variant = Math.max(0, Math.min(2, prop.oddityVariant ?? 0)) as 0 | 1 | 2;

    const options: OddityOptionView[] = [];
    for (const act of def.actions) {
      const req = act.requires;
      if (req?.notProbedOnly && prop.oddityProbed) continue;

      let disabled = false;
      let suffix = '';
      if (req?.tool === 'pole' && !s.hasTenFootPole) {
        disabled = true;
        suffix = " (Needs 10' Pole)";
      } else if (req?.tool === 'crowbar' && !s.hasCrowbar) {
        disabled = true;
        suffix = ' (Needs Crowbar)';
      } else if (req?.tool === 'torch' && s.torches <= 0) {
        disabled = true;
        suffix = ' (No spare Torches)';
      } else if (req?.tool === 'oil' && s.oilFlasks <= 0) {
        disabled = true;
        suffix = ' (No Oil Flasks)';
      } else if (req?.tool === 'holy_water' && (s.holyWaterVials ?? 0) <= 0) {
        disabled = true;
        suffix = ' (No Holy Water)';
      } else if (req?.tool === 'spikes' && s.ironSpikes <= 0) {
        disabled = true;
        suffix = ' (No Iron Spikes)';
      }
      if (!disabled && req?.gold && totalGold < req.gold) {
        disabled = true;
        suffix = ` (Need ${req.gold} GP)`;
      }
      if (!disabled && req?.heroClass && !living.some((h) => h.heroClass && req.heroClass!.includes(h.heroClass))) {
        continue; // Hide class-specific option when party lacks that class (e.g. Cleric-only sanctify vs Holy Water option)
      }
      if (!disabled && req?.spell) {
        const hasSp = living.some(
          (h) => h.spellsRemaining.includes(req.spell!) || h.scrolls.includes(req.spell!)
        );
        if (!hasSp) continue;
      }

      options.push({
        actionId: act.id,
        label: act.label,
        tag: act.tag,
        detail: `${act.detail}${suffix}`,
        tone: act.tone,
        disabled,
      });
    }

    return {
      propId: prop.id,
      oddityId: def.id,
      icon: def.icon,
      title: def.name,
      description: def.description,
      probedHint: prop.oddityProbed ? def.variantHints[variant] : null,
      options,
    };
  }

  private revealUnexploredFloorArea(floor: DungeonFloor, maxRooms = 3): number {
    let revealedTiles = 0;
    const targetRooms = floor.rooms.filter(
      (r) => !floor.explored[r.cy]?.[r.cx]
    );
    const pick = targetRooms.length > 0 ? targetRooms.slice(0, maxRooms) : floor.rooms.slice(0, maxRooms);
    for (const rm of pick) {
      for (let y = Math.max(0, rm.y - 1); y <= Math.min(floor.height - 1, rm.y + rm.h); y++) {
        for (let x = Math.max(0, rm.x - 1); x <= Math.min(floor.width - 1, rm.x + rm.w); x++) {
          if (!floor.explored[y][x]) {
            floor.explored[y][x] = true;
            revealedTiles += 1;
          }
        }
      }
    }
    if (revealedTiles === 0) {
      // Reveal unexplored corridor strips if all rooms are already mapped
      for (let y = 1; y < floor.height - 1; y++) {
        for (let x = 1; x < floor.width - 1; x++) {
          if (floor.tiles[y][x] !== 'void' && !floor.explored[y][x]) {
            floor.explored[y][x] = true;
            revealedTiles += 1;
          }
        }
      }
    }
    return revealedTiles;
  }

  private revealOneFloorSecretOrTrap(floor: DungeonFloor): string | null {
    for (let y = 1; y < floor.height - 1; y++) {
      for (let x = 1; x < floor.width - 1; x++) {
        const t = floor.tiles[y][x];
        if (t === 'door_secret' || t === 'door_secret_oneway') {
          floor.tiles[y][x] = 'door_secret_open';
          floor.explored[y][x] = true;
          this.getCodex().stats.secretDoorsFound += 1;
          this.spawnFloat(x, y, 'SECRET DOOR!', '#62e5ff');
          return 'Exposed a hidden SECRET DOOR on this floor!';
        }
        if (t === 'wall_cracked') {
          floor.tiles[y][x] = 'rubble_wall';
          floor.explored[y][x] = true;
          this.spawnFloat(x, y, 'CRACKED WALL!', '#ffd859');
          return 'Exposed a hollow CRACKED MASONRY wall on this floor!';
        }
      }
    }
    const hiddenTrap = floor.traps.find((tr) => !tr.detected && !tr.disarmed && !tr.triggered);
    if (hiddenTrap) {
      hiddenTrap.detected = true;
      floor.explored[hiddenTrap.y][hiddenTrap.x] = true;
      this.spawnFloat(hiddenTrap.x, hiddenTrap.y, 'TRAP MARKED!', '#ffd859');
      return 'Marked a hidden floor trap on your map!';
    }
    return null;
  }

  public resolveOddityAction(propId: string, actionId: string): void {
    if (this.state.combat.active) return;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;
    const prop = (floor.props ?? []).find((p) => p.id === propId && p.kind === 'oddity' && !p.used);
    if (!prop || !prop.oddityId) return;
    const def = DUNGEON_ODDITIES_BY_ID[prop.oddityId];
    if (!def) return;
    const act = def.actions.find((a) => a.id === actionId);
    if (!act) return;

    const living = this.getLivingHeroes();
    const variant = Math.max(0, Math.min(2, prop.oddityVariant ?? 0)) as 0 | 1 | 2;
    const codex = this.getCodex();
    const locLabel = this.getCurrentCodexLocationLabel();
    const finishOddity = (xpGain = 0, loreNote?: string) => {
      prop.used = true;
      codex.stats.odditiesExplored = (codex.stats.odditiesExplored ?? 0) + 1;
      if (xpGain > 0) this.state.delveMonsterXp += xpGain;
      this.recordCodexLore({
        id: `oddity_${floor.seed}_${prop.x}_${prop.y}`,
        category: 'monolith',
        title: def.name,
        body: loreNote ? `${loreNote} — ${def.codexLore}` : def.codexLore,
        locationLabel: locLabel,
      });
    };

    const makeHealingPotion = (): InventoryItem => ({
      id: makeId('pot'),
      category: 'potion',
      templateId: 'potion_healing',
      name: 'Potion of Healing',
      identified: true,
      weightCn: 5,
      valueGp: 50,
      potionEffect: 'heal',
    });

    // Probing actions reveal the true hidden variant WITHOUT consuming the oddity, and re-open the card!
    if (act.kind === 'probe' || act.kind === 'drop_torch_well') {
      if (act.kind === 'drop_torch_well') {
        if (this.state.supplies.torches <= 0) {
          this.addLog('No spare Torches left to drop down the well!', 'warn');
          this.emit();
          return;
        }
        this.state.supplies.torches -= 1;
        sfx.play('fire');
      } else {
        sfx.play('quest');
      }
      prop.oddityProbed = true;
      this.advanceExplorationTurn(floor);
      this.spawnFloat(prop.x, prop.y, 'TESTED!', '#62e5ff');
      this.addLog(`${def.name}: ${def.variantHints[variant]}`, 'magic');
      this.emit();
      const updated = this.buildOddityInteractionInfo(prop);
      if (updated && this.onOddityInteraction) {
        this.onOddityInteraction(updated);
      }
      return;
    }

    // Consume any required gold / supply for committing actions
    if (act.requires?.gold && !this.spendDungeonGold(act.requires.gold)) {
      this.addLog(`Need ${act.requires.gold} GP to make that offering!`, 'warn');
      this.emit();
      return;
    }

    const hasClass = (...classes: HeroClass[]) =>
      living.some((h) => h.heroClass && classes.includes(h.heroClass));
    const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
    const hasPole = Boolean(this.state.supplies.hasTenFootPole);

    switch (act.kind) {
      case 'drink_pool': {
        finishOddity(25);
        if (variant === 0) {
          const heal = rollDie(6) + 2;
          for (const m of this.getLivingParty()) {
            m.hp = Math.min(m.maxHp, m.hp + heal);
            m.poisoned = false;
            this.vfx.spawnHealCrosses(m.x, m.y);
          }
          sfx.play('heal');
          this.spawnFloat(prop.x, prop.y, `ELIXIR +${heal} HP!`, '#69e38a');
          this.addLog(
            `SWEET SILVER ELIXIR! Drinking from ${def.name} restores +${heal} HP to every party member and purges Poison (+25 Delve XP)!`,
            'good'
          );
        } else if (variant === 1) {
          const tiles = this.revealUnexploredFloorArea(floor, 3);
          for (const h of living) h.blessedDelve = true;
          sfx.play('magic');
          this.vfx.spawnHolyWave(prop.x, prop.y);
          this.spawnFloat(prop.x, prop.y, 'CLAIRVOYANCE!', '#c89bff');
          this.addLog(
            `ARCANE VISION! Visions flash behind your eyes — ${tiles > 0 ? 'unexplored chambers reveal themselves on your map, and ' : ''}your band gains +1 ATK & Saves for this delve (+25 Delve XP)!`,
            'magic'
          );
        } else {
          const save = this.rollSavingThrow(leader, 'deathPoison');
          sfx.play('trap');
          if (save.passed) {
            this.spawnFloat(leader.x, leader.y, 'SPAT OUT!', '#ffd859');
            this.addLog(
              `ACRID BURN! ${leader.name} spits out the caustic liquid just in time (Saved ${save.roll} vs ${save.target}) — takes 1 scorching dmg.`,
              'warn'
            );
            this.damagePartyMember(leader, 1, def.name);
          } else {
            const dmg = rollDie(4) + 1;
            leader.poisoned = true;
            this.vfx.spawnPoisonBurst(leader.x, leader.y);
            this.spawnFloat(leader.x, leader.y, `CAUSTIC -${dmg}!`, '#6be04c');
            this.addLog(
              `CAUSTIC POOL! ${leader.name} swallows bitter alchemy (failed Save ${save.roll} vs ${save.target}) — ${dmg} dmg & POISONED!`,
              'danger'
            );
            this.damagePartyMember(leader, dmg, def.name);
          }
        }
        break;
      }

      case 'bottle_pool': {
        finishOddity(25);
        sfx.play('chest');
        if (variant === 0) {
          this.state.pack.push(makeHealingPotion());
          this.spawnFloat(prop.x, prop.y, '+HEAL POTION!', '#69e38a');
          this.addLog(`Bottled a crystal vial from ${def.name} — gained 1 Potion of Healing (+25 Delve XP)!`, 'gold');
        } else if (variant === 1) {
          this.state.supplies.holyWaterVials = (this.state.supplies.holyWaterVials ?? 0) + 1;
          this.spawnFloat(prop.x, prop.y, '+HOLY WATER!', '#62e5ff');
          this.addLog(`Decanted radiant silver water from ${def.name} — gained +1 Vial of Holy Water (+25 Delve XP)!`, 'magic');
        } else {
          this.state.supplies.oilFlasks += 1;
          this.spawnFloat(prop.x, prop.y, '+VOLATILE OIL!', '#ff9d5c');
          this.addLog(`Carefully siphoned caustic pitch from ${def.name} — gained +1 volatile Oil Flask (+25 Delve XP)!`, 'gold');
        }
        break;
      }

      case 'offering': {
        finishOddity(25);
        for (const h of living) h.blessedDelve = true;
        const tip = this.revealOneFloorSecretOrTrap(floor);
        sfx.play('magic');
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, 'BLESSED!', '#ffd859');
        this.addLog(
          `OFFERING ACCEPTED! ${def.name} chimes warmly — heroes gain +1 ATK & Saves for this delve (+25 Delve XP)${tip ? ` · ${tip}` : ''}`,
          'gold'
        );
        break;
      }

      case 'riddle_lore': {
        const smartBonus =
          hasClass('magic-user', 'elf', 'cleric') || living.some((h) => h.abilities.int >= 13 || h.abilities.wis >= 13);
        const xp = smartBonus ? 35 : 20;
        const tip = smartBonus ? this.revealOneFloorSecretOrTrap(floor) : null;
        const bonusGp = variant === 0 && smartBonus ? 45 + rollDie(30) : 0;
        if (bonusGp > 0) this.state.carriedGp += bonusGp;
        finishOddity(xp, 'Deciphered ancient dungeon inscriptions and riddles');
        sfx.play('quest');
        this.spawnFloat(prop.x, prop.y, `+${xp} XP · CODEX!`, '#c89bff');
        this.addLog(
          `ANCIENT WISDOM! ${def.name} yields its secrets (+${xp} Delve XP${bonusGp > 0 ? `, +${bonusGp} GP hidden cache` : ''})${tip ? ` · ${tip}` : ''} — archived in Field Codex [B]!`,
          'magic'
        );
        break;
      }

      case 'pry_greedy': {
        const gp = 85 + rollDie(65);
        this.state.carriedGp += gp;
        finishOddity(20, `Pried loose ${gp} GP in valuables`);
        sfx.play('chest');
        this.vfx.spawnGoldSparkle(prop.x, prop.y);
        if (variant === 2 && !hasCrowbar) {
          const dmg = rollDie(4) + 1;
          sfx.play('trap');
          this.spawnFloat(leader.x, leader.y, `WARD -${dmg}!`, '#ff5c5c');
          this.addLog(
            `GREED’S PRICE! Claimed +${gp} GP from ${def.name}, but a hidden snare snaps for ${dmg} dmg and echoes down the hall!`,
            'danger'
          );
          this.damagePartyMember(leader, dmg, def.name, true);
          this.emitDungeonNoise(floor, prop.x, prop.y, 7, true);
        } else if (variant >= 1) {
          this.spawnFloat(prop.x, prop.y, `+${gp} GP (NOISY!)`, '#ffd859');
          this.addLog(
            `CRACK! Pried +${gp} GP in gems & fittings from ${def.name} (+20 XP) — the clatter echoes nearby (radius 6 noise)!`,
            'gold'
          );
          this.emitDungeonNoise(floor, prop.x, prop.y, 6, false);
        } else {
          this.spawnFloat(prop.x, prop.y, `+${gp} GP!`, '#ffd859');
          this.addLog(`Cleanly pried +${gp} GP in gems & precious fittings from ${def.name} (+20 Delve XP)!`, 'gold');
        }
        break;
      }

      case 'bless_tomb': {
        if (act.requires?.tool === 'holy_water') {
          if ((this.state.supplies.holyWaterVials ?? 0) <= 0) {
            this.addLog('No Holy Water vials left!', 'warn');
            this.emit();
            return;
          }
          this.state.supplies.holyWaterVials = Math.max(0, (this.state.supplies.holyWaterVials ?? 0) - 1);
        }
        const gp = 65 + rollDie(55);
        this.state.carriedGp += gp;
        const gift = createLootItem(new SeededRng((Date.now() ^ floor.seed) >>> 0), 'minor');
        this.state.pack.push(gift);
        finishOddity(40, 'Sanctified ancient tomb and recovered relics peacefully');
        sfx.play('levelup');
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, `+${gp} GP + RELIC!`, '#ffd859');
        this.addLog(
          `SANCTIFIED TOMB! Calm prayers lay the sentinel to rest (+40 Delve XP) — recovered +${gp} GP and ${gift.identified ? gift.name : gift.unidentifiedName ?? 'a mysterious relic'} cleanly!`,
          'gold'
        );
        break;
      }

      case 'open_tomb': {
        const gp = 75 + rollDie(65);
        this.state.carriedGp += gp;
        finishOddity(25, 'Forced open an ancient stone sarcophagus');
        sfx.play('door');
        this.vfx.triggerShake(5, 200);
        this.emitDungeonNoise(floor, prop.x, prop.y, hasCrowbar ? 5 : 7, variant === 2);
        if (variant === 2) {
          const spawned = this.spawnMonstersAround(
            floor,
            floor.depth >= 2 ? 'ghoul' : 'skeleton',
            1,
            prop.x,
            prop.y,
            'Awakened Tomb Sentinel'
          );
          for (const sm of spawned) {
            sm.alerted = true;
            sm.disposition = 'hostile';
          }
          this.spawnFloat(prop.x, prop.y, 'UNDISTURBED DEAD!', '#ff5c5c');
          this.addLog(
            `GRIND!! You claim +${gp} GP from the tomb — and an Awakened Tomb Sentinel lurches upright from the limestone slab!`,
            'danger'
          );
          this.checkForCombatTrigger();
        } else if (variant === 1) {
          this.spawnGasCloud(floor, prop.x, prop.y);
          this.spawnFloat(prop.x, prop.y, `+${gp} GP · GAS!`, '#7dff8e');
          this.addLog(
            `HISSS! Stale burial vapors billow out as you claim +${gp} GP (+25 Delve XP) — step clear of the tomb gas!`,
            'warn'
          );
        } else {
          const gift = createLootItem(new SeededRng((Date.now() ^ floor.seed) >>> 0), 'minor');
          this.state.pack.push(gift);
          this.spawnFloat(prop.x, prop.y, `+${gp} GP + LOOT!`, '#ffd859');
          this.addLog(
            `The sentinel lies at peace — recovered +${gp} GP and ${gift.identified ? gift.name : gift.unidentifiedName ?? 'a relic'} (+25 Delve XP)!`,
            'gold'
          );
        }
        break;
      }

      case 'fish_well': {
        const gp = (hasPole ? 45 : 25) + rollDie(45);
        this.state.carriedGp += gp;
        this.state.supplies.ironSpikes += 1;
        if (variant === 0 && hasPole) {
          this.state.pack.push(makeHealingPotion());
        }
        finishOddity(25, `Fished +${gp} GP and gear from the depths`);
        sfx.play('chest');
        this.spawnFloat(prop.x, prop.y, `+${gp} GP!`, '#ffd859');
        this.addLog(
          `SNAGGED! Fished up +${gp} GP, +1 Iron Spike${variant === 0 && hasPole ? ', and a sealed Potion of Healing' : ''} from ${def.name} (+25 Delve XP)!`,
          'gold'
        );
        break;
      }

      case 'draw_water': {
        finishOddity(20);
        if (variant === 2) {
          const save = this.rollSavingThrow(leader, 'deathPoison');
          if (!save.passed) {
            leader.poisoned = true;
            sfx.play('trap');
            this.spawnFloat(leader.x, leader.y, 'FOUL WATER!', '#6be04c');
            this.addLog(
              `BITTER SILT! The murky well water sickens ${leader.name} (failed Save ${save.roll} vs ${save.target}) — POISONED!`,
              'danger'
            );
          } else {
            this.addLog(`Murky mineral water — ${leader.name} spits it out safely (Saved ${save.roll} vs ${save.target}).`, 'warn');
          }
        } else {
          const heal = rollDie(3);
          for (const m of this.getLivingParty()) {
            m.hp = Math.min(m.maxHp, m.hp + heal);
          }
          this.state.supplies.rations += 1;
          sfx.play('heal');
          this.spawnFloat(prop.x, prop.y, `+${heal} HP · +1 RAT`, '#62e5ff');
          this.addLog(`Cool underground spring water refreshes the party (+${heal} HP each, +1 Ration, +20 Delve XP)!`, 'good');
        }
        break;
      }

      case 'gaze_mirror': {
        finishOddity(30, 'Gazed into a clairvoyant silvered mirror');
        if (variant === 2) {
          const dmg = rollDie(4);
          sfx.play('trap');
          this.spawnFloat(leader.x, leader.y, `CHILL -${dmg}!`, '#b784ff');
          this.addLog(
            `DREAD REFLECTION! Pale hands press from inside the glass — ${leader.name} recoils from psychic frost (-${dmg} HP), though the vision still charts nearby halls!`,
            'warn'
          );
          this.damagePartyMember(leader, dmg, def.name);
          this.revealUnexploredFloorArea(floor, 2);
        } else {
          const tiles = this.revealUnexploredFloorArea(floor, 4);
          const tip = this.revealOneFloorSecretOrTrap(floor);
          sfx.play('magic');
          this.vfx.spawnArcaneImpact(prop.x, prop.y, '98, 229, 255');
          this.spawnFloat(prop.x, prop.y, 'FLOOR MAPPED!', '#62e5ff');
          this.addLog(
            `CLAIRVOYANT GLASS! Reflections peel away the stone, charting ${tiles} unexplored tiles on Floor ${floor.depth} (+30 Delve XP)${tip ? ` · ${tip}` : ''}!`,
            'magic'
          );
        }
        break;
      }

      case 'inspect_hidden': {
        const gp = 35 + rollDie(40);
        this.state.carriedGp += gp;
        const tip = this.revealOneFloorSecretOrTrap(floor);
        finishOddity(25, 'Searched behind ancient dungeon hangings and frames');
        sfx.play('quest');
        this.spawnFloat(prop.x, prop.y, tip ? 'SECRET + GP!' : `+${gp} GP!`, '#ffd859');
        this.addLog(
          `KEEN EYE! Behind ${def.name} you uncover +${gp} GP (+25 Delve XP)${tip ? ` · ${tip}` : ''}!`,
          'gold'
        );
        break;
      }

      case 'alch_brew': {
        const skilled =
          hasClass('magic-user', 'elf', 'cleric') || this.hasPartyBackstoryPerk('camp_herbalist');
        finishOddity(30, 'Decanted alchemical reagents at an abandoned dungeon bench');
        if (variant === 2 && !skilled) {
          const dmg = rollDie(4);
          sfx.play('fire');
          this.spawnFloat(leader.x, leader.y, `POP -${dmg}!`, '#ff7b29');
          this.addLog(
            `FLASH-BANG! Unstable salts crack the glass (-${dmg} HP to ${leader.name}), though you still salvage +1 Oil Flask!`,
            'warn'
          );
          this.state.supplies.oilFlasks += 1;
          this.damagePartyMember(leader, dmg, def.name);
        } else {
          this.state.pack.push(makeHealingPotion());
          this.state.supplies.oilFlasks += 1;
          sfx.play('levelup');
          this.spawnFloat(prop.x, prop.y, '+POTION & OIL!', '#69e38a');
          this.addLog(
            `MASTERFUL DISTILLATION! Synthesized 1 Potion of Healing and +1 Oil Flask from ${def.name} (+30 Delve XP)!`,
            'gold'
          );
        }
        break;
      }

      case 'salvage_supplies': {
        const gp = 15 + rollDie(25);
        this.state.carriedGp += gp;
        this.state.supplies.torches += 1;
        this.state.supplies.ironSpikes += 1;
        if (variant === 0) this.state.supplies.oilFlasks += 1;
        else this.state.supplies.rations += 1;
        finishOddity(20);
        sfx.play('chest');
        this.spawnFloat(prop.x, prop.y, '+SUPPLIES!', '#ffd859');
        this.addLog(
          `SALVAGED! Recovered +1 Torch, +1 Iron Spike, ${variant === 0 ? '+1 Oil Flask' : '+1 Ration'}, and +${gp} GP (+20 Delve XP)!`,
          'gold'
        );
        break;
      }

      case 'read_delver_journal': {
        const floorKinds = Array.from(new Set(floor.monsters.map((m) => m.kind))).filter(
          (k) => (codex.bestiary[k]?.tier ?? 0) < 3
        );
        const targetKind = floorKinds[0];
        let bestiaryNote = '';
        if (targetKind) {
          this.recordBestiarySighting(targetKind, locLabel);
          const entry = codex.bestiary[targetKind]!;
          entry.tier = 3;
          entry.weaknessesKnown = true;
          codex.unreadCount += 1;
          bestiaryNote = `Mastered ${MONSTER_TEMPLATES[targetKind]?.name ?? targetKind} (Tier 3 Bestiary)!`;
        }
        const tip = this.revealOneFloorSecretOrTrap(floor);
        finishOddity(30, bestiaryNote || 'Studied field notes left by an earlier expedition');
        sfx.play('quest');
        this.spawnFloat(prop.x, prop.y, 'CODEX + CLUE!', '#62e5ff');
        this.addLog(
          `FIELD JOURNAL READ! (+30 Delve XP)${bestiaryNote ? ` ${bestiaryNote}` : ''}${tip ? ` ${tip}` : ''} — recorded in Field Codex [B]!`,
          'magic'
        );
        break;
      }

      case 'last_rites': {
        const xp = hasClass('cleric') ? 45 : 30;
        for (const h of this.getLivingHirelings()) {
          h.morale = Math.min(12, (h.morale ?? 7) + 1);
        }
        for (const h of living) {
          h.fearWardRounds = Math.max(h.fearWardRounds ?? 0, 10);
        }
        finishOddity(xp, 'Spoke last rites over a fallen delver’s camp');
        sfx.play('heal');
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, `REST IN PEACE +${xp} XP`, '#ffe98a');
        this.addLog(
          `LAST RITES SPOKEN: Your band honors the fallen adventurer (+${xp} Delve XP, Hireling Morale +1, steady nerves)!`,
          'good'
        );
        break;
      }

      case 'ignite_brazier': {
        const usedOil = act.requires?.tool === 'oil';
        if (usedOil) {
          if (this.state.supplies.oilFlasks <= 0) {
            this.addLog('No Oil Flasks left!', 'warn');
            this.emit();
            return;
          }
          this.state.supplies.oilFlasks -= 1;
        }
        this.state.supplies.torchTurnsLeft = 60;
        for (const h of living) h.blessedDelve = true;
        if (usedOil) {
          const heal = rollDie(4) + 1;
          for (const m of this.getLivingParty()) {
            m.hp = Math.min(m.maxHp, m.hp + heal);
            m.poisoned = false;
            m.diseased = false;
          }
        }
        finishOddity(usedOil ? 35 : 20, 'Kindled ancient temple incense inside a bronze brazier');
        sfx.play('fire');
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, 'SACRED INCENSE!', '#ffae38');
        this.addLog(
          usedOil
            ? `SACRED INCENSE BLAZES! Fragrant smoke heals the band, purges Poison & Disease, restores 60T torchlight, and blesses +1 ATK/Saves (+35 Delve XP)!`
            : `Warm incense rises from ${def.name} — active torchlight restored to 60T and heroes gain +1 ATK/Saves (+20 Delve XP)!`,
          'gold'
        );
        break;
      }

      case 'listen_grate': {
        const scoutBonus = hasClass('thief', 'elf', 'halfling');
        const aliveMonsters = floor.monsters.filter((m) => m.alive && !this.visibility.visible.has(`${m.x},${m.y}`));
        const sample = aliveMonsters.slice(0, scoutBonus ? 4 : 2);
        for (const m of sample) {
          floor.explored[m.y][m.x] = true;
          this.recordBestiarySighting(m.kind, locLabel);
        }
        const kindSummary = Array.from(new Set(sample.map((m) => MONSTER_TEMPLATES[m.kind]?.name ?? m.name)));
        finishOddity(25, `Scouted unseen chambers via echoing ventilation shafts`);
        sfx.play('quest');
        this.spawnFloat(prop.x, prop.y, 'SCOUTED!', '#62e5ff');
        this.addLog(
          sample.length > 0
            ? `ACOUSTIC SCOUTING (+25 XP): Distinct sounds echo up the flue — you identify ${kindSummary.join(', ')} (${aliveMonsters.length} unseen foe(s) remain on Floor ${floor.depth}) and log them in your Bestiary [B]!`
            : `ACOUSTIC SCOUTING (+25 XP): Only dry drafts echo up the shaft — no hostile patrols linger nearby on Floor ${floor.depth}!`,
          'magic'
        );
        break;
      }

      case 'align_orrery': {
        const skilled =
          hasClass('magic-user', 'dwarf', 'thief', 'elf') || living.some((h) => h.abilities.int >= 13);
        const tiles = this.revealUnexploredFloorArea(floor, skilled ? 5 : 3);
        const tip = skilled ? this.revealOneFloorSecretOrTrap(floor) : null;
        finishOddity(35, 'Aligned a brass wayfinder orrery to project floor geometry');
        sfx.play('levelup');
        this.vfx.spawnArcaneImpact(prop.x, prop.y, '98, 229, 255');
        this.spawnFloat(prop.x, prop.y, 'FLOOR CHARTED!', '#62e5ff');
        this.addLog(
          `CLOCKWORK ALIGNED! Pale blue light projects Floor ${floor.depth}’s layout, mapping ${tiles} unexplored tiles (+35 Delve XP)${tip ? ` · ${tip}` : ''}!`,
          'magic'
        );
        break;
      }

      case 'forage_mushrooms': {
        const skilled =
          hasClass('elf', 'dwarf', 'halfling') || this.hasPartyBackstoryPerk('camp_herbalist');
        finishOddity(25, 'Foraged subterranean cave-caps in a damp dungeon grotto');
        if (variant === 2 && !skilled) {
          const save = this.rollSavingThrow(leader, 'deathPoison');
          sfx.play('trap');
          if (!save.passed) {
            leader.poisoned = true;
            this.vfx.spawnPoisonBurst(leader.x, leader.y);
            this.spawnFloat(leader.x, leader.y, 'SPORE CLOUD!', '#6be04c');
            this.addLog(
              `TOXIC PUFFBALLS! Rough picking ruptures violet spore sacs — ${leader.name} fails Save (${save.roll} vs ${save.target}) and is POISONED!`,
              'danger'
            );
          } else {
            this.state.supplies.rations += 1;
            this.addLog(`Dodged a burst of violet spores (Saved ${save.roll} vs ${save.target}) and salvaged +1 Ration!`, 'warn');
          }
        } else {
          const amt = skilled ? 2 : 1;
          this.state.supplies.heartyRations = (this.state.supplies.heartyRations ?? 0) + amt;
          sfx.play('quest');
          this.spawnFloat(prop.x, prop.y, `+${amt} HEARTY RAT!`, '#69e38a');
          this.addLog(
            `CHOICE HARVEST! ${skilled ? 'Expert foraging' : 'Careful sorting'} yields +${amt} Hearty Trail Ration${amt === 1 ? '' : 's'} (+25 Delve XP)!`,
            'good'
          );
        }
        break;
      }

      case 'harvest_glow_spores': {
        const addLight = 30;
        this.state.supplies.torchTurnsLeft = Math.min(60, this.state.supplies.torchTurnsLeft + addLight);
        finishOddity(20, 'Harvested bioluminescent moss for underground lantern light');
        sfx.play('magic');
        this.spawnFloat(prop.x, prop.y, `+${addLight}T LIGHT!`, '#62e5ff');
        this.addLog(
          `LANTERN MOSS! Luminous blue-green caps boost your active light (+${addLight}T, now ${this.state.supplies.torchTurnsLeft}T · +20 Delve XP)!`,
          'magic'
        );
        break;
      }
    }

    this.advanceExplorationTurn(floor);
    this.recomputeVisibility();
    this.emit();
  }

  // ---------------------------------------------------------------------------
  // Town, Roster, Inventory & Spellbook Actions
  // ---------------------------------------------------------------------------

  public swapPartyOrder(indexA: number, indexB: number): void {
    if (this.state.combat.active) return;
    if (
      indexA < 0 ||
      indexB < 0 ||
      indexA >= this.state.party.length ||
      indexB >= this.state.party.length
    ) {
      return;
    }
    const temp = this.state.party[indexA];
    this.state.party[indexA] = this.state.party[indexB];
    this.state.party[indexB] = temp;
    this.addLog(
      `Marching order: ${this.state.party[indexA].name} swapped with ${this.state.party[indexB].name}.`,
      'normal'
    );
    this.emit();
  }

  public dismissMemberInTown(memberId: string): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const idx = this.state.party.findIndex((m) => m.id === memberId);
    if (idx === -1) return;
    const m = this.state.party[idx];
    if (m.kind === 'hero' && this.getLivingHeroes().length <= 1) {
      this.addLog('Keep at least one adventurer in your party (recruit a replacement first).', 'warn');
      this.emit();
      return;
    }
    this.state.party.splice(idx, 1);
    this.addLog(`${m.name} parts ways with the expedition at The Rusty Torch.`, 'normal');
    this.emit();
  }

  public recruitFromTavern(candidateId: string): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    if (this.getLivingHeroes().length >= 4) {
      this.addLog('Party already has 4 adventurers. Dismiss someone first to swap classes.', 'warn');
      this.emit();
      return;
    }
    const idx = town.tavernRecruits.findIndex((r) => r.id === candidateId);
    if (idx === -1) return;
    const candidate = town.tavernRecruits.splice(idx, 1)[0];

    const firstHirelingIdx = this.state.party.findIndex((m) => m.kind === 'hireling');
    if (firstHirelingIdx === -1) {
      this.state.party.push(candidate.member);
    } else {
      this.state.party.splice(firstHirelingIdx, 0, candidate.member);
    }
    const origDef = getBackstoryDef(candidate.member.backstoryId);
    const bondDef = getDelveBondDef(candidate.member.bondId);
    candidate.member.chronicle = [
      {
        day: this.state.world.day,
        text: `Recruited at ${town.name} as a ${origDef?.title ?? 'Frontier Adventurer'}${bondDef ? ` — sworn to ${bondDef.title}` : ''}.`,
      },
    ];
    this.ensureTownPartyPositions(false);

    this.addLog(
      `${candidate.member.name} (${getRoleLabel(candidate.member)} Lv${candidate.member.level}${origDef ? ` · ${origDef.title}` : ''}) joins the expedition!`,
      'good'
    );
    this.emit();
  }

  public hireHireling(role: HirelingRole): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    if (this.getLivingHirelings().length >= 2) {
      this.addLog('You may bring at most 2 hirelings.', 'warn');
      this.emit();
      return;
    }
    const baseCost = role === 'warhound' ? 35 : role === 'porter' ? 15 : 10;
    const cost = town.buildings.tavern.level >= 2 ? Math.floor(baseCost * 0.8) : baseCost;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to hire a ${role}.`, 'warn');
      this.emit();
      return;
    }
    const rng = new SeededRng(
      hashSeed(this.state.world.seed, `hire:${this.state.world.day}:${this.state.party.length}:${Date.now()}`)
    );
    const hireling = createHireling(role, rng);
    this.state.party.push(hireling);
    this.ensureTownPartyPositions(false);
    this.addLog(`Hired ${hireling.name} the ${getRoleLabel(hireling)} for ${cost} GP.`, 'good');
    this.emit();
  }

  public hasWorldEffect(effect: WorldEventEffect, townId?: string): boolean {
    const scopeTownId = townId ?? getCurrentTown(this.state)?.id;
    return (this.state.world.events ?? []).some(
      (e) => e.effect === effect && (!e.townId || !scopeTownId || e.townId === scopeTownId)
    );
  }

  public recordChronicle(
    category: ChronicleEntry['category'],
    headline: string,
    body: string
  ): void {
    if (!this.state.world.chronicle) this.state.world.chronicle = [];
    const day = this.state.world.day;
    if (this.state.world.chronicle.some((c) => c.day === day && c.headline === headline)) return;
    const cal = getCalendarDate(day);
    this.state.world.chronicle.unshift({
      id: makeId('chron'),
      day,
      dateLabel: cal.formattedDate,
      category,
      headline,
      body,
    });
    if (this.state.world.chronicle.length > 60) {
      this.state.world.chronicle.length = 60;
    }
  }

  public getPartyFameTitle(): { title: string; subtitle: string; score: number } {
    const bossesCleared = Object.values(this.state.world.dungeons).filter((d) => d.bossDefeated).length;
    const questsClaimed = Object.values(this.state.world.quests).filter((q) => q.status === 'claimed').length;
    const maxLv = Math.max(1, ...this.getLivingHeroes().map((h) => h.level));
    const repTotal = Object.values(this.state.world.reputation ?? {}).reduce((s, v) => s + Math.max(0, v ?? 0), 0);
    const score = bossesCleared * 25 + questsClaimed * 10 + maxLv * 8 + Math.floor(repTotal / 10);
    if (score >= 160) {
      return {
        title: 'Living Legends of Karameikos',
        subtitle: 'Bards from Specularum to Kota-Hutan sing of your banner.',
        score,
      };
    }
    if (score >= 100) {
      return {
        title: 'Champions of the Borderlands',
        subtitle: 'Duke Stefan’s heralds and guildmasters know your company by name.',
        score,
      };
    }
    if (score >= 55) {
      return {
        title: 'Wardens of the Frontier',
        subtitle: 'Seasoned monster-hunters respected across the border keeps.',
        score,
      };
    }
    if (score >= 22) {
      return {
        title: 'Borderland Delvers',
        subtitle: 'Torch-bearing adventurers beginning to make a name in the wilds.',
        score,
      };
    }
    return {
      title: 'Unknown Wayfarers',
      subtitle: 'Fresh sell-swords seeking fortune beneath the Borderland stones.',
      score,
    };
  }

  public getReputation(factionId: WorldFactionId): number {
    return this.state.world.reputation?.[factionId] ?? 0;
  }

  public adjustReputation(factionId: WorldFactionId, delta: number, reason?: string): void {
    if (delta === 0) return;
    if (!this.state.world.reputation) this.state.world.reputation = {};
    const prev = this.state.world.reputation[factionId] ?? 0;
    const prevTier = getFactionStanding(prev).tier;
    const next = Math.max(-50, Math.min(100, prev + delta));
    this.state.world.reputation[factionId] = next;
    const nextTier = getFactionStanding(next).tier;
    const f = WORLD_FACTIONS[factionId];
    if (prevTier !== nextTier && delta > 0) {
      sfx.play('quest');
      this.addLog(
        `REPUTATION RISE! ${f.icon} ${f.name} now regards your band as ${nextTier} (${next})!`,
        'gold'
      );
    } else if (reason) {
      this.addLog(
        `${f.icon} ${f.shortName} Standing ${delta > 0 ? `+${delta}` : delta} (${next}, ${nextTier})${reason ? ` — ${reason}` : ''}`,
        delta > 0 ? 'good' : 'warn'
      );
    }
  }

  public getShopPriceMultiplier(): number {
    const townId = getCurrentTown(this.state)?.id;
    let mult = 1.0;
    if (this.hasWorldEffect('price_hike', townId)) mult *= 1.25;
    if (this.hasWorldEffect('festival_discount', townId)) mult *= 0.85;
    const fest = getCalendarDate(this.state.world.day).activeFestival;
    if (fest?.priceMultiplier) mult *= fest.priceMultiplier;
    if (townId === 'oakhaven' && this.getWorldFlag('oakhaven_smith_haggle')) mult *= 0.95;
    mult *= getMerchantBuyMultiplier(this.getReputation('merchants'));
    mult *= getSylvanTownMultiplier(this.getReputation('sylvan_elves'), townId);
    return mult;
  }

  // ---------------------------------------------------------------------------
  // Roleplay Dialogue Engine & World Memory Flags
  // ---------------------------------------------------------------------------

  public toggleForgivingMode(): boolean {
    const next = !Boolean(this.state.world.forgivingMode);
    this.state.world.forgivingMode = next;
    this.addLog(
      next
        ? 'DIFFICULTY: Learning Mode (Death’s Door) ON — heroes at 0 HP fall unconscious and recover if the band returns safely to Town!'
        : 'DIFFICULTY: Classic 1981 B/X Ironman ON — 0 HP is permanent death!',
      'gold'
    );
    this.emit();
    return next;
  }

  public triggerOnboardingTip(tipId: OnboardingTipId): void {
    const key = `tip_seen_${tipId}`;
    if (this.getWorldFlag(key)) return;
    this.setWorldFlag(key, true);
    const tip = ONBOARDING_TIPS[tipId];
    if (tip) this.onTacticalTip?.(tip);
  }

  public getWorldFlag(key: string): boolean | number | string | undefined {
    return this.state.world.flags?.[key];
  }

  public setWorldFlag(key: string, value: boolean | number | string): void {
    if (!this.state.world.flags) this.state.world.flags = {};
    this.state.world.flags[key] = value;
  }

  public evaluateDialogueCondition(cond?: DialogueCondition): boolean {
    if (!cond) return true;
    const state = this.state;
    const town = getCurrentTown(state);
    const living = this.getLivingHeroes();
    const leader = this.getLeader();

    if (cond.flag && !this.getWorldFlag(cond.flag)) return false;
    if (cond.notFlag && this.getWorldFlag(cond.notFlag)) return false;

    if (cond.questStatus) {
      const q = state.world.quests[cond.questStatus.questId];
      if (!q || q.status !== cond.questStatus.status) return false;
      if (cond.questStatus.status === 'available' && !this.isQuestUnlockedForParty(q)) {
        return false;
      }
    }

    if (cond.hasClass) {
      if (!living.some((h) => h.heroClass === cond.hasClass)) return false;
    }

    if (cond.minLeaderCha !== undefined) {
      const bestCha = Math.max(
        leader?.abilities.cha ?? 0,
        ...living.map((h) => h.abilities.cha)
      );
      if (bestCha < cond.minLeaderCha) return false;
    }

    if (cond.minGold !== undefined) {
      const avail =
        state.world.currentLocation.kind === 'town'
          ? this.getAvailableTownGp()
          : state.carriedGp + state.treasuryGp;
      if (avail < cond.minGold) return false;
    }

    if (cond.minRations !== undefined && state.supplies.rations < cond.minRations) {
      return false;
    }

    if (cond.timeOfDay) {
      const tod = state.world.timeOfDay ?? 'day';
      if (!cond.timeOfDay.includes(tod)) return false;
    }

    if (cond.bossDefeated && !state.world.dungeons[cond.bossDefeated]?.bossDefeated) {
      return false;
    }
    if (cond.notBossDefeated && state.world.dungeons[cond.notBossDefeated]?.bossDefeated) {
      return false;
    }

    if (cond.buildingLevelMin && town) {
      const b = town.buildings[cond.buildingLevelMin.buildingId];
      if (!b || !b.unlocked || b.level < cond.buildingLevelMin.level) return false;
    }

    if (cond.buildingNotBuilt && town) {
      const b = town.buildings[cond.buildingNotBuilt];
      if (b && b.unlocked && b.level > 0) return false;
    }

    if (cond.hasKey) {
      if (!(state.keys ?? []).some((k) => k.id === cond.hasKey)) return false;
    }

    const countMatchingItem = (itemId: string): number => {
      const tplName = NAMED_ITEMS[itemId]?.name;
      let count = 0;
      for (const i of state.pack) {
        if (i.namedId === itemId || i.templateId === itemId || i.id === itemId || (tplName && i.name === tplName)) {
          count += 1;
        }
      }
      for (const h of living) {
        if (
          h.trinketTemplateId === itemId ||
          h.weaponId === itemId ||
          (tplName &&
            (h.weaponDisplayName === tplName ||
              h.backupWeaponDisplayName === tplName ||
              h.ringDisplayName === tplName ||
              h.armorDisplayName === tplName ||
              h.trinketDisplayName === tplName))
        ) {
          count += 1;
        }
      }
      return count;
    };

    if (cond.hasItem) {
      if (countMatchingItem(cond.hasItem) < 1) return false;
    }

    if (cond.minItemCount) {
      if (countMatchingItem(cond.minItemCount.itemId) < cond.minItemCount.count) return false;
    }

    if (cond.hasSupply) {
      const s = state.supplies;
      if (cond.hasSupply === 'torches' && s.torches <= 0) return false;
      if (cond.hasSupply === 'oilFlasks' && s.oilFlasks <= 0) return false;
      if (cond.hasSupply === 'ironSpikes' && s.ironSpikes <= 0) return false;
      if (cond.hasSupply === 'hasTenFootPole' && !s.hasTenFootPole) return false;
      if (cond.hasSupply === 'hasCrowbar' && !s.hasCrowbar) return false;
      if (cond.hasSupply === 'hasThievesTools' && !s.hasThievesTools) return false;
    }

    if (cond.hasOpenHeroSlot && this.getLivingHeroes().length >= 4) return false;
    if (cond.hasOpenHirelingSlot && this.getLivingHirelings().length >= 2) return false;

    if (cond.missingArcaneSpell) {
      const casters = this.getLivingHeroes().filter((h) => isArcaneCaster(h));
      if (casters.length === 0) return false;
      if (casters.every((c) => c.spellbook.includes(cond.missingArcaneSpell!))) return false;
    }

    return true;
  }

  public getNpcsForBuilding(townId: string, buildingId: BuildingId): NpcDefinition[] {
    const town = this.state.world.towns[townId];
    if (!town) return [];
    return ALL_NPCS.filter((npc) => {
      if (npc.townId !== townId) return false;
      if (!this.evaluateDialogueCondition(npc.appearCondition)) return false;
      const primaryBuilt = npc.buildingId
        ? Boolean(town.buildings[npc.buildingId]?.unlocked && (town.buildings[npc.buildingId]?.level ?? 0) > 0)
        : false;
      const effectiveBuilding = primaryBuilt
        ? npc.buildingId
        : (npc.fallbackBuildingId ?? npc.buildingId);
      return effectiveBuilding === buildingId;
    });
  }

  public getAttackPreview(
    actor: PartyMember,
    target: MonsterEntity
  ): { needRoll: number; pct: number; dmgText: string; tags: string[] } | null {
    const floor = getCurrentFloor(this.state);
    if (!floor || !actor.alive || !target.alive) return null;
    const weapon = getMemberWeapon(actor);
    const dist = Math.hypot(target.x - actor.x, target.y - actor.y);
    const isMelee = Math.abs(target.x - actor.x) <= 1 && Math.abs(target.y - actor.y) <= 1;
    if (!isMelee && (!weapon.range || dist > weapon.range)) return null;

    const tags: string[] = [];
    let atk = getMemberAttackBonus(actor, isMelee, this.isMemberHoldingOffhandTorch(actor));
    const starveDays = this.state.world.overworld?.starvationDays ?? 0;
    if (starveDays >= 2) atk -= 2;
    else if (starveDays === 1) atk -= 1;
    if (this.isPartyInDarkness()) {
      atk -= 4;
      tags.push('-4 Dark');
    }
    if (isMelee) {
      const flankAllies = this.getLivingParty().filter(
        (p) => p.id !== actor.id && Math.abs(p.x - target.x) <= 1 && Math.abs(p.y - target.y) <= 1
      ).length;
      if (flankAllies > 0) {
        atk += flankAllies;
        tags.push(`+${flankAllies} Flank`);
      }
      if (target.facing) {
        const dx = actor.x - target.x;
        const dy = actor.y - target.y;
        const isBehind =
          (target.facing === 'N' && dy > 0) ||
          (target.facing === 'S' && dy < 0) ||
          (target.facing === 'E' && dx < 0) ||
          (target.facing === 'W' && dx > 0);
        if (isBehind) {
          atk += 2;
          tags.push('+2 Behind');
        }
      }
    }
    if (actor.stealthed && isMelee) {
      atk += 4;
      tags.push('+4 Backstab');
    }
    if (target.asleep || (target.heldRounds ?? 0) > 0) {
      tags.push('AUTO-HIT!');
      return {
        needRoll: 1,
        pct: 100,
        dmgText: `${weapon.damageDice}d${weapon.damageSides}`,
        tags,
      };
    }

    const needRoll = Math.max(2, Math.min(20, target.ac - atk));
    const pct = Math.max(5, Math.min(95, (21 - needRoll) * 5));
    const dmgMod = (actor.weaponMagicBonus ?? 0) + (isMelee ? abilityMod(actor.abilities.str) : 0);
    const dmgText = `${weapon.damageDice}d${weapon.damageSides}${dmgMod > 0 ? `+${dmgMod}` : dmgMod < 0 ? `${dmgMod}` : ''}`;
    return { needRoll, pct, dmgText, tags };
  }

  public getPartyMaxLevel(): number {
    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) return 1;
    return Math.max(1, ...heroes.map((h) => h.level));
  }

  public isQuestLevelUnlocked(q: { id: string; status: string; recommendedLevel?: number; rewardGp?: number }): boolean {
    if (q.status !== 'available') return true;
    return this.getPartyMaxLevel() >= getQuestRecommendedLevel(q);
  }

  /**
   * Returns the single easiest currently-offerable quest ID for an NPC giver.
   * Multi-quest NPCs hold off on offering another quest while any of their quests is active or
   * awaiting turn-in, and always progress from easiest (lowest recommended level / authored order) first.
   */
  public getNpcOfferableQuestIds(npc: NpcDefinition): string[] {
    const ids = npc.questIds ?? [];
    if (ids.length === 0) return [];
    for (const qId of ids) {
      const st = this.state.world.quests[qId]?.status;
      if (st === 'active' || st === 'completed') return [];
    }
    const candidates: Array<{ q: QuestState; orderIdx: number }> = [];
    ids.forEach((qId, idx) => {
      const q = this.state.world.quests[qId];
      if (q && q.status === 'available' && this.isQuestLevelUnlocked(q)) {
        candidates.push({ q, orderIdx: idx });
      }
    });
    if (candidates.length === 0) return [];
    candidates.sort((a, b) => {
      const lvDiff = getQuestRecommendedLevel(a.q) - getQuestRecommendedLevel(b.q);
      if (lvDiff !== 0) return lvDiff;
      return a.orderIdx - b.orderIdx;
    });
    return [candidates[0].q.id];
  }

  public isQuestUnlockedForParty(q: { id: string; status: string; recommendedLevel?: number; rewardGp?: number }): boolean {
    if (q.status !== 'available') return true;
    if (!this.isQuestLevelUnlocked(q)) return false;
    const giver = ALL_NPCS.find((n) => n.questIds?.includes(q.id));
    if (giver && (giver.questIds?.length ?? 0) > 1) {
      return this.getNpcOfferableQuestIds(giver).includes(q.id);
    }
    return true;
  }

  public isTownVisited(townId: string): boolean {
    if (
      this.state.world.currentLocation.kind === 'town' &&
      this.state.world.currentLocation.townId === townId
    ) {
      return true;
    }
    return Boolean(this.state.world.visitedTownIds?.includes(townId));
  }

  public getPinnedQuest(): QuestState | null {
    const qId = this.state.world.pinnedQuestId;
    if (!qId) return null;
    const q = this.state.world.quests[qId];
    if (!q || q.status === 'claimed') return null;
    return q;
  }

  public setPinnedQuest(questId: string | null): void {
    this.state.world.pinnedQuestId = questId;
    this.emit();
  }

  public getNpcQuestIndicator(npc: NpcDefinition): NpcQuestIndicator {
    const claimableIds: string[] = [];
    for (const qId of npc.questIds ?? []) {
      const q = this.state.world.quests[qId];
      if (q && q.status === 'completed') {
        claimableIds.push(qId);
      }
    }
    const availableIds = this.getNpcOfferableQuestIds(npc);
    return {
      hasAvailable: availableIds.length > 0,
      hasClaimable: claimableIds.length > 0,
      availableIds,
      claimableIds,
    };
  }

  public getNpcQuestBadge(npc: NpcDefinition): 'claim' | 'available' | null {
    const ind = this.getNpcQuestIndicator(npc);
    if (ind.hasClaimable) return 'claim';
    if (ind.hasAvailable) return 'available';
    return null;
  }

  public getBuildingQuestIndicator(townId: string, buildingId: BuildingId): NpcQuestIndicator {
    const npcs = this.getNpcsForBuilding(townId, buildingId);
    const availableIds: string[] = [];
    const claimableIds: string[] = [];
    for (const npc of npcs) {
      const ind = this.getNpcQuestIndicator(npc);
      availableIds.push(...ind.availableIds);
      claimableIds.push(...ind.claimableIds);
    }
    return {
      hasAvailable: availableIds.length > 0,
      hasClaimable: claimableIds.length > 0,
      availableIds,
      claimableIds,
    };
  }

  public getQuestGiverLocation(questId: string): QuestGiverLocationInfo | null {
    const q = this.state.world.quests[questId];
    if (!q) return null;
    const npc = ALL_NPCS.find((n) => n.questIds?.includes(questId));
    const townId = npc?.townId ?? q.townId;
    const town = this.state.world.towns[townId];
    const townName = town?.name ?? townId;
    const isInCurrentTown =
      this.state.world.currentLocation.kind === 'town' &&
      this.state.world.currentLocation.townId === townId;

    if (!npc) {
      return {
        npcId: '',
        npcName: q.giverName,
        townId,
        townName,
        isStreetNpc: false,
        isInCurrentTown,
      };
    }

    const layout = town ? getTownMapLayout(town.id) : null;
    const streetNpcs =
      town && layout ? getActiveTownStreetNpcs(layout, town, this.state.world.flags) : [];
    const isStreetNpc = streetNpcs.some((sn) => sn.npcId === npc.id);

    let effectiveBuilding: BuildingId | undefined;
    if (!isStreetNpc && town) {
      const primaryBuilt = npc.buildingId
        ? Boolean(town.buildings[npc.buildingId]?.unlocked && (town.buildings[npc.buildingId]?.level ?? 0) > 0)
        : false;
      effectiveBuilding = primaryBuilt
        ? npc.buildingId
        : (npc.fallbackBuildingId ?? npc.buildingId);
    }
    const buildingLabel =
      effectiveBuilding && town?.buildings[effectiveBuilding]
        ? town.buildings[effectiveBuilding].name
        : undefined;

    return {
      npcId: npc.id,
      npcName: npc.name,
      townId,
      townName,
      buildingId: effectiveBuilding,
      buildingLabel,
      isStreetNpc,
      isInCurrentTown,
    };
  }

  public walkToQuestGiver(questId: string): boolean {
    const town = getCurrentTown(this.state);
    if (!town || this.activeDialogue) return false;
    const loc = this.getQuestGiverLocation(questId);
    if (!loc || !loc.isInCurrentTown || !loc.npcId) return false;

    const curBid = this.getCurrentBuildingId();
    if (curBid) {
      if (loc.buildingId === curBid) {
        const placed = this.getPlacedInteriorNpcs(curBid).find((pn) => pn.npc.id === loc.npcId);
        if (placed) {
          this.handleInteriorTileClick(curBid, placed.x, placed.y);
          return true;
        }
        this.startNpcDialogue(loc.npcId);
        return true;
      }
      this.exitTownBuilding();
    }

    const layout = getTownMapLayout(town.id);
    if (loc.isStreetNpc) {
      const sn = getActiveTownStreetNpcs(layout, town, this.state.world.flags).find(
        (n) => n.npcId === loc.npcId
      );
      if (sn) {
        this.handleTownTileClick(sn.x, sn.y);
        return true;
      }
    }

    if (loc.buildingId) {
      const plot = layout.buildings.find((p) => p.buildingId === loc.buildingId);
      if (plot) {
        this.handleTownTileClick(plot.x, plot.y);
        this.addLog(
          `Heading to ${loc.buildingLabel ?? plot.buildingId} to speak with ${loc.npcName}.`,
          'normal'
        );
        this.emit();
        return true;
      }
    }

    this.startNpcDialogue(loc.npcId);
    return true;
  }

  public getNearbyDungeonNpc(targetX?: number, targetY?: number): DungeonNpcEntity | null {
    if (this.state.combat.active || this.state.world.currentLocation.kind !== 'dungeon') return null;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader || !floor.npcs) return null;
    for (const npc of floor.npcs) {
      if (npc.removed) continue;
      if (targetX !== undefined && targetY !== undefined) {
        if (npc.x === targetX && npc.y === targetY && Math.abs(npc.x - leader.x) + Math.abs(npc.y - leader.y) <= 1) {
          return npc;
        }
      } else if (Math.abs(npc.x - leader.x) + Math.abs(npc.y - leader.y) <= 1) {
        return npc;
      }
    }
    return null;
  }

  public startNpcDialogue(
    npcId: string,
    opts?: { monsterId?: string; dungeonNpcId?: string; propId?: string }
  ): void {
    const def = NPCS[npcId];
    if (!def) return;
    let entryId = 'root';
    for (const rule of def.entryRules ?? []) {
      if (this.evaluateDialogueCondition(rule.condition)) {
        entryId = rule.nodeId;
        break;
      }
    }
    if (!def.nodes[entryId]) entryId = 'root';
    if (opts?.dungeonNpcId) {
      const floor = getCurrentFloor(this.state);
      const ent = floor?.npcs?.find((n) => n.id === opts.dungeonNpcId);
      if (ent) ent.talked = true;
    }

    this.activeDialogue = {
      npcId: def.id,
      nodeId: entryId,
      speakerName: def.name,
      speakerTitle: def.title,
      sprite: def.sprite,
      attitude: def.attitude,
      monsterId: opts?.monsterId,
      dungeonNpcId: opts?.dungeonNpcId,
      propId: opts?.propId,
    };
    this.emit();
  }

  public openPortalPrompt(portal: PortalEntity): void {
    this.activeDialogue = {
      npcId: '__portal__',
      nodeId: 'root',
      speakerName: portal.name,
      speakerTitle:
        portal.kind === 'elevator'
          ? 'Abyssal Vertical Shaft'
          : portal.kind === 'egg_portal'
            ? 'Cult Teleportation Egg'
            : portal.kind === 'altar_portal'
              ? 'Altar Teleport Socket'
              : 'Arcane Portal',
      sprite: portal.kind === 'elevator' ? 'giant_tentacle' : 'prop_shrine',
      attitude: 'Neutral',
      portalId: portal.id,
    };
    this.emit();
  }

  public getActiveDialogueView(): {
    state: ActiveDialogueState;
    text: string;
    choices: Array<{ index: number; choice: DialogueChoice }>;
  } | null {
    if (!this.activeDialogue) return null;

    // Multi-destination Portal / Tentacle Elevator picker rendered cleanly in the retro modal!
    if (this.activeDialogue.portalId) {
      const floor = getCurrentFloor(this.state);
      const portal = floor?.portals?.find((p) => p.id === this.activeDialogue?.portalId);
      if (!portal) return null;
      const choices: Array<{ index: number; choice: DialogueChoice }> = [];
      portal.destinations.forEach((dest, idx) => {
        if (dest.requiredFlag && !this.getWorldFlag(dest.requiredFlag)) return;
        const hasReqKey = !dest.requiredKeyId || (this.state.keys ?? []).some((k) => k.id === dest.requiredKeyId);
        choices.push({
          index: idx,
          choice: {
            label: dest.label,
            tag: hasReqKey ? `Floor ${dest.targetDepth}` : 'LOCKED',
            tone: hasReqKey ? 'magic' : 'danger',
          },
        });
      });
      choices.push({
        index: portal.destinations.length,
        choice: { label: 'Step back for now.' },
      });
      const promptText =
        portal.kind === 'elevator'
          ? 'A colossal, muscular tentacle coils inside the misty chasm shaft, shuddering at your approach. Choose which landing to ride to:'
          : 'Weird abyssal energy hums across the portal surface. Choose your destination:';
      return { state: this.activeDialogue, text: promptText, choices };
    }

    const def = NPCS[this.activeDialogue.npcId];
    const node = def?.nodes[this.activeDialogue.nodeId];
    if (!def || !node) return null;
    const choices: Array<{ index: number; choice: DialogueChoice }> = [];
    const coveredClaimIds = new Set<string>();
    const coveredAcceptIds = new Set<string>();
    node.choices.forEach((choice, idx) => {
      if (!this.evaluateDialogueCondition(choice.condition)) return;
      // Enforce one-at-a-time easiest-first quest pacing on hand-written accept_quest dialogue choices too!
      const acceptEff = (choice.effects ?? []).find((eff) => eff.type === 'accept_quest');
      if (acceptEff && acceptEff.type === 'accept_quest') {
        const targetQ = this.state.world.quests[acceptEff.questId];
        if (!targetQ || targetQ.status !== 'available' || !this.isQuestUnlockedForParty(targetQ)) {
          return;
        }
      }
      choices.push({ index: idx, choice });
      for (const eff of choice.effects ?? []) {
        if (eff.type === 'claim_quest') coveredClaimIds.add(eff.questId);
        if (eff.type === 'accept_quest') coveredAcceptIds.add(eff.questId);
      }
    });

    // Multi-quest NPC safety net: if this NPC has any completed or unlocked available quest
    // not directly offered on the current dialogue node, inject a direct Turn-In / Accept choice
    // so multi-quest NPCs can never softlock behind a 'done' or alternate node!
    const ind = this.getNpcQuestIndicator(def);
    const synthQuests: Array<{ kind: 'claim' | 'accept'; questId: string }> = [];
    for (const qId of ind.claimableIds) {
      if (!coveredClaimIds.has(qId)) synthQuests.push({ kind: 'claim', questId: qId });
    }
    for (const qId of ind.availableIds) {
      if (!coveredAcceptIds.has(qId)) synthQuests.push({ kind: 'accept', questId: qId });
    }
    if (synthQuests.length > 0) {
      const injected: Array<{ index: number; choice: DialogueChoice }> = [];
      synthQuests.forEach((sq, i) => {
        const q = this.state.world.quests[sq.questId];
        if (!q) return;
        injected.push({
          index: 10000 + i,
          choice:
            sq.kind === 'claim'
              ? {
                  label: `[?] Hand in completed quest: "${q.title}"`,
                  tag: `Turn In · ${q.rewardGp} GP`,
                  tone: 'gold',
                }
              : {
                  label: `[!] Accept quest: "${q.title}" — ${q.description}`,
                  tag: `Accept · Lv ${getQuestRecommendedLevel(q)}`,
                  tone: 'gold',
                },
        });
      });
      choices.unshift(...injected);
    }
    return { state: this.activeDialogue, text: node.text, choices };
  }

  public chooseDialogueOption(choiceIdx: number): void {
    if (!this.activeDialogue) return;

    if (this.activeDialogue.portalId) {
      const floor = getCurrentFloor(this.state);
      const portal = floor?.portals?.find((p) => p.id === this.activeDialogue?.portalId);
      this.activeDialogue = null;
      if (portal && choiceIdx >= 0 && choiceIdx < portal.destinations.length) {
        const dest = portal.destinations[choiceIdx];
        if (dest.requiredKeyId && !(this.state.keys ?? []).some((k) => k.id === dest.requiredKeyId)) {
          this.addLog(`That destination requires a cult talisman or key first!`, 'warn');
        } else {
          this.teleportPartyToFloor(dest.targetDepth, dest.targetX, dest.targetY, dest.targetPortalId, portal.name);
        }
      }
      this.emit();
      return;
    }

    const def = NPCS[this.activeDialogue.npcId];
    const node = def?.nodes[this.activeDialogue.nodeId];
    if (!def || !node) {
      this.activeDialogue = null;
      this.emit();
      return;
    }

    // Handle synthetic multi-quest Turn-In / Accept choice injected by getActiveDialogueView()
    if (choiceIdx >= 10000) {
      const coveredClaimIds = new Set<string>();
      const coveredAcceptIds = new Set<string>();
      for (const ch of node.choices) {
        if (!this.evaluateDialogueCondition(ch.condition)) continue;
        for (const eff of ch.effects ?? []) {
          if (eff.type === 'claim_quest') coveredClaimIds.add(eff.questId);
          if (eff.type === 'accept_quest') coveredAcceptIds.add(eff.questId);
        }
      }
      const ind = this.getNpcQuestIndicator(def);
      const synthQuests: Array<{ kind: 'claim' | 'accept'; questId: string }> = [];
      for (const qId of ind.claimableIds) {
        if (!coveredClaimIds.has(qId)) synthQuests.push({ kind: 'claim', questId: qId });
      }
      for (const qId of ind.availableIds) {
        if (!coveredAcceptIds.has(qId)) synthQuests.push({ kind: 'accept', questId: qId });
      }
      const picked = synthQuests[choiceIdx - 10000];
      if (!picked) return;
      if (picked.kind === 'claim') {
        this.claimQuestReward(picked.questId);
      } else {
        this.acceptQuest(picked.questId);
      }
      this.emit();
      return;
    }

    const choice = node.choices[choiceIdx];
    if (!choice || !this.evaluateDialogueCondition(choice.condition)) return;

    const dlgSnapshot = { ...this.activeDialogue };
    for (const eff of choice.effects ?? []) {
      this.applyDialogueEffect(eff, dlgSnapshot);
    }

    if (choice.nextNodeId && def.nodes[choice.nextNodeId] && this.activeDialogue) {
      this.activeDialogue.nodeId = choice.nextNodeId;
    } else {
      this.activeDialogue = null;
    }
    this.emit();
  }

  public closeDialogue(): void {
    if (!this.activeDialogue) return;
    this.activeDialogue = null;
    this.emit();
  }

  private applyDialogueEffect(eff: DialogueEffect, dlg: ActiveDialogueState): void {
    const floor = getCurrentFloor(this.state);
    const inTown = this.state.world.currentLocation.kind === 'town';

    switch (eff.type) {
      case 'set_flag':
        this.setWorldFlag(eff.key, eff.value);
        break;
      case 'teach_spell': {
        const spDef = SPELLS[eff.spellId];
        if (!spDef) break;
        const learners = this.getLivingHeroes().filter(
          (h) => isArcaneCaster(h) && !h.spellbook.includes(eff.spellId)
        );
        if (learners.length > 0) {
          for (const c of learners) {
            c.spellbook.push(eff.spellId);
          }
          sfx.play('levelup');
          this.addLog(
            `${learners.map((l) => l.name).join(' & ')} inscribed ${spDef.name} (Lv ${spDef.level}) into their Spellbook!`,
            'magic'
          );
        } else {
          this.addLog(`Your arcane casters already know ${spDef.name}.`, 'normal');
        }
        break;
      }
      case 'accept_quest':
        this.acceptQuest(eff.questId);
        break;
      case 'claim_quest':
        this.claimQuestReward(eff.questId);
        break;
      case 'give_gold':
        if (inTown) this.state.treasuryGp += eff.amount;
        else this.state.carriedGp += eff.amount;
        sfx.play('chest');
        break;
      case 'spend_gold':
        if (inTown) this.spendTownGold(eff.amount);
        else this.spendDungeonGold(eff.amount);
        break;
      case 'give_rations':
        this.state.supplies.rations += eff.amount;
        break;
      case 'spend_rations':
        this.state.supplies.rations = Math.max(0, this.state.supplies.rations - eff.amount);
        break;
      case 'give_torches':
        this.state.supplies.torches += eff.amount;
        break;
      case 'give_key':
        if (!this.state.keys) this.state.keys = [];
        if (!this.state.keys.some((k) => k.id === eff.id)) {
          this.state.keys.push({ id: eff.id, name: eff.name });
          sfx.play('chest');
        }
        break;
      case 'give_item': {
        const created = instantiateNamedItem(eff.itemId);
        if (created) {
          this.state.pack.push(created);
          sfx.play('chest');
          this.addLog(`Acquired ${created.name} (added to Expedition Pack)!`, 'gold');
        }
        break;
      }
      case 'open_bridges':
        if (floor) {
          let opened = 0;
          for (let y = 0; y < floor.height; y++) {
            for (let x = 0; x < floor.width; x++) {
              if (floor.tiles[y][x] === 'bridge_closed') {
                floor.tiles[y][x] = 'bridge_open';
                floor.explored[y][x] = true;
                this.spawnFloat(x, y, 'BRIDGE!', '#ffe98a');
                opened += 1;
              }
            }
          }
          if (opened > 0) {
            sfx.play('door');
            this.recomputeVisibility();
          }
        }
        break;
      case 'mark_prop_used':
        if (floor && dlg.propId && floor.props) {
          const pr = floor.props.find((p) => p.id === dlg.propId);
          if (pr) pr.used = true;
        }
        break;
      case 'recruit_hero': {
        const rng = new SeededRng(hashSeed(this.state.world.seed, `recruit:${eff.name}:${this.state.world.day}`));
        const hero = createHero(eff.heroClass, rng, eff.name, true);
        const targetLv = Math.max(1, eff.level ?? 1);
        while (hero.level < targetLv) {
          hero.xp = hero.nextLevelXp;
          applyLevelUp(hero);
        }
        const leader = this.getLeader();
        if (leader) {
          hero.x = leader.x;
          hero.y = leader.y;
        }
        if (this.getLivingHeroes().length < 4) {
          this.state.party.push(hero);
          sfx.play('levelup');
          this.addLog(`${hero.name} (${CLASS_META[eff.heroClass].label} Lv${hero.level}) joins your expedition on the spot!`, 'gold');
        } else {
          const hostTownId = getCurrentDungeon(this.state)?.connectedTownId ?? 'oakhaven';
          const town = this.state.world.towns[hostTownId];
          if (town) {
            if (!Array.isArray(town.houseRoster)) town.houseRoster = [];
            town.tavernRecruits.unshift({ id: makeId('rec'), member: hero });
          }
          this.addLog(`Your party is full (4/4) — ${hero.name} heads to town to wait for you at the Tavern!`, 'gold');
        }
        break;
      }
      case 'recruit_traitor': {
        const rng = new SeededRng(hashSeed(this.state.world.seed, `traitor:${eff.traitorId}`));
        const hero = createHero(eff.heroClass, rng, eff.name, true);
        const targetLv = Math.max(1, eff.level ?? 3);
        while (hero.level < targetLv) {
          hero.xp = hero.nextLevelXp;
          applyLevelUp(hero);
        }
        hero.traitorId = eff.traitorId;
        if (eff.traitorId === 'keep_evil_priest_7b') {
          hero.armorId = 'plate';
          hero.armorMagicBonus = 1;
          hero.armorDisplayName = 'Plate Mail +1';
          hero.hasShield = true;
          hero.shieldMagicBonus = 1;
          hero.shieldDisplayName = 'Shield +1';
          hero.weaponId = 'mace';
          hero.weaponMagicBonus = 1;
          hero.weaponDisplayName = 'Mace +1';
        }
        hero.hp = hero.maxHp;
        const leader = this.getLeader();
        if (leader) {
          hero.x = leader.x;
          hero.y = leader.y;
        }
        if (this.getLivingHeroes().length < 4) {
          this.state.party.push(hero);
          sfx.play('quest');
          this.addLog(
            `${hero.name} (${CLASS_META[eff.heroClass].label} Lv${hero.level}) eagerly joins your expedition!`,
            'gold'
          );
        } else {
          const hostTownId = this.state.world.currentLocation.kind === 'town'
            ? this.state.world.currentLocation.townId
            : (getCurrentDungeon(this.state)?.connectedTownId ?? 'borderlands_keep');
          const town = this.state.world.towns[hostTownId];
          if (town) {
            town.tavernRecruits.unshift({ id: makeId('rec'), member: hero });
          }
          this.addLog(`Your party is full (4/4) — ${hero.name} waits eagerly at the Tavern for an open slot!`, 'warn');
        }
        break;
      }
      case 'set_disguise':
        this.state.partyDisguise = eff.disguise;
        sfx.play('magic');
        if (eff.message) this.addLog(eff.message, 'magic');
        break;
      case 'spawn_boss':
        if (floor) {
          const leader = this.getLeader();
          if (leader) {
            const offsets: Array<[number, number]> = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1]];
            let bx = leader.x;
            let by = leader.y;
            for (const [ox, oy] of offsets) {
              const tx = leader.x + ox;
              const ty = leader.y + oy;
              const t = floor.tiles[ty]?.[tx];
              if (t && isWalkableTile(t) && !floor.monsters.some((m) => m.alive && m.x === tx && m.y === ty)) {
                bx = tx;
                by = ty;
                break;
              }
            }
            const boss = spawnNamedBoss(eff.bossId, bx, by);
            if (boss) {
              boss.alerted = true;
              boss.disposition = 'hostile';
              boss.reactionRolled = true;
              floor.monsters.push(boss);
              this.activeDialogue = null;
              sfx.play('trap');
              this.vfx.triggerShake(6, 240);
              this.spawnFloat(bx, by, 'AMBUSH!!', '#ff5c5c');
              if (eff.message) this.addLog(eff.message, 'danger');
              this.engageMonster(boss);
            }
          }
        }
        break;
      case 'recruit_hireling': {
        const rng = new SeededRng(hashSeed(this.state.world.seed, `hire:${eff.name}:${this.state.world.day}`));
        const hire = createHireling(eff.role, rng, eff.name);
        hire.wageGp = 0; // Freed captives serve loyally for free!
        const leader = this.getLeader();
        if (leader) {
          hire.x = leader.x;
          hire.y = leader.y;
        }
        if (this.getLivingHirelings().length < 2) {
          this.state.party.push(hire);
          sfx.play('quest');
          this.addLog(`${hire.name} joins your band as a loyal ${eff.role} (0 GP wage)!`, 'good');
        } else {
          this.state.carriedGp += 50;
          this.addLog(`${hire.name} thanks you deeply and hands over 50 GP in salvaged coins before fleeing to safety.`, 'gold');
        }
        break;
      }
      case 'teleport_party':
        this.activeDialogue = null;
        this.teleportPartyToFloor(eff.targetDepth, eff.targetX, eff.targetY, eff.targetPortalId);
        break;
      case 'descend_dungeon':
        this.activeDialogue = null;
        this.activeInteriorStationId = null;
        this.state.townInteriorPos = undefined;
        this.townAutoPath = [];
        this.townPendingAction = null;
        this.onTownPanelAction?.({ kind: 'overview' });
        this.descendToDungeon(eff.dungeonId, eff.depth ?? 1);
        break;
      case 'curse_party':
        for (const h of this.getLivingHeroes()) {
          h.pitCursed = true;
          this.spawnFloat(h.x, h.y, 'CURSED -1!', '#b784ff');
        }
        sfx.play('trap');
        this.addLog('DOOM OF PALIMDYBIS! Every hero suffers -1 Attack & -1 Saves until purged at a Chapel or by slaying the Yellow Overseer on Floor 2!', 'danger');
        break;
      case 'damage_party':
        for (const m of this.getLivingParty()) {
          this.damagePartyMember(m, eff.amount, eff.source);
        }
        break;
      case 'heal_party':
        for (const p of this.getLivingParty()) {
          p.hp = Math.min(p.maxHp, p.hp + eff.amount);
        }
        sfx.play('heal');
        break;
      case 'status_party': {
        const rounds = eff.rounds ?? 4;
        for (const h of this.getLivingParty()) {
          if (eff.status === 'silenced') {
            h.silencedRounds = Math.max(h.silencedRounds ?? 0, rounds);
            this.spawnFloat(h.x, h.y, 'SILENCED!', '#62e5ff');
          } else if (eff.status === 'stenched') {
            h.stenchedRounds = Math.max(h.stenchedRounds ?? 0, rounds);
            this.spawnFloat(h.x, h.y, 'SICK -2 ATK', '#8fff6b');
          } else if (eff.status === 'laughing') {
            h.laughingRounds = Math.max(h.laughingRounds ?? 0, rounds);
            this.spawnFloat(h.x, h.y, 'HAHAHA!', '#ffe07d');
          } else if (eff.status === 'blinded') {
            h.blindedRounds = Math.max(h.blindedRounds ?? 0, rounds);
            this.spawnFloat(h.x, h.y, 'BLINDED!', '#ff7b29');
          } else if (eff.status === 'poisoned') {
            if (!this.isMemberPoisonImmune(h)) {
              h.poisoned = true;
              this.spawnFloat(h.x, h.y, 'POISONED!', '#6be04c');
            }
          }
        }
        sfx.play('trap');
        if (eff.message) this.addLog(eff.message, 'warn');
        break;
      }
      case 'spawn_monsters':
        if (floor) {
          const leader = this.getLeader();
          if (leader) {
            const spawned = this.spawnMonstersAround(floor, eff.kind, eff.count, leader.x, leader.y, eff.name);
            if (spawned.length > 0) {
              this.activeDialogue = null;
              this.engageMonster(spawned[0]);
            }
          }
        }
        break;
      case 'summon_wandering':
        if (floor) {
          if (eff.message) this.addLog(eff.message, 'warn');
          this.spawnWanderingPatrol(floor);
        }
        break;
      case 'snuff_torches':
        this.snuffPartyTorches(eff.message ?? 'A sudden blast of stale air snuffs out your torch!');
        break;
      case 'mystical_stone_roll':
        this.resolveMysticalStoneGamble(floor);
        break;
      case 'roll_marevak_desk':
        this.resolveMarevakDeskLoot();
        break;
      case 'disbelieve_illusion': {
        sfx.play('magic');
        const leader = this.getLeader();
        if (leader) {
          this.vfx.spawnBurst(leader.x, leader.y, 18, ['#62e5ff', '#ffe07d', '#ffffff'], 90, 380);
          this.spawnFloat(leader.x, leader.y, 'ILLUSION SHATTERED!', '#62e5ff');
        }
        if (eff.restoreHp && eff.restoreHp > 0) {
          for (const m of this.getLivingParty()) {
            m.hp = Math.min(m.maxHp, m.hp + eff.restoreHp);
          }
        }
        this.addLog(
          eff.message ?? 'CRACK!! The moment your hand passes through the phantom, the entire illusion shimmers into harmless silver mist — any "wounds" it dealt vanish!',
          'magic'
        );
        break;
      }
      case 'check_pendant_curse': {
        const leader = this.getLeader();
        if (leader) {
          const save = this.rollSavingThrow(leader, 'spells');
          if (!save.passed) {
            const recoil = rollDie(6);
            sfx.play('trap');
            this.vfx.triggerShake(5, 220);
            this.spawnFloat(leader.x, leader.y, `MADNESS -${recoil}!`, '#ff5c5c');
            this.addLog(
              `CURSED SILVER PENDANT!! ${leader.name} fails Save vs Spells (${save.roll} vs ${save.target}) — a wave of suicidal despair strikes (-${recoil} HP) before companions wrench the pendant loose!`,
              'danger'
            );
            this.damagePartyMember(leader, recoil, 'Silverheart’s Cursed Pendant');
          } else {
            sfx.play('magic');
            this.addLog(
              `${leader.name} resists Silverheart’s dark whisper (${save.roll} vs ${save.target}) and slips the cursed pendant safely into a cloth wrap.`,
              'good'
            );
          }
        }
        break;
      }
      case 'complete_b3_eye_of_arik':
        this.resolveB3EyeOfArikFinale(eff.method);
        break;
      case 'dungeon_safe_rest': {
        for (const m of this.getLivingParty()) {
          m.hp = m.maxHp;
          m.poisoned = false;
          m.diseased = false;
          m.paralyzedRounds = 0;
          m.blindedRounds = 0;
          m.silencedRounds = 0;
          m.stenchedRounds = 0;
          m.laughingRounds = 0;
          if (m.kind === 'hero') {
            m.spellsRemaining = [...m.spellsMemorized];
          }
        }
        this.state.supplies.rations = Math.min(12, this.state.supplies.rations + 2);
        this.state.supplies.torches = Math.min(12, this.state.supplies.torches + 2);
        this.state.supplies.torchTurnsLeft = Math.max(this.state.supplies.torchTurnsLeft, 60);
        sfx.play('heal');
        this.triggerSleepTransition(
          eff.factionName,
          'Safe Haven Rest — Full HP & spells restored (+2 Rations & +2 Torches)'
        );
        this.addLog(
          `SAFE HAVEN REST (${eff.factionName}): You rest behind guarded marble walls — full HP & spells restored, plus +2 Rations & +2 Torches!`,
          'good'
        );
        break;
      }
      case 'gamble_wheel': {
        const wager = eff.wagerGp;
        if (this.state.carriedGp + this.state.treasuryGp < wager) {
          this.addLog(`Need at least ${wager} GP to spin the Cynidicean Wheel of Fortune!`, 'warn');
          break;
        }
        const playerRoll = rollDie(20);
        const houseRoll = rollDie(20);
        if (playerRoll > houseRoll) {
          this.state.carriedGp += wager;
          const prevWon = Number(this.getWorldFlag('b4_gamble_winnings') ?? 0);
          const totalWon = prevWon + wager;
          this.setWorldFlag('b4_gamble_winnings', totalWon);
          sfx.play('chest');
          this.addLog(
            `WHEEL OF FORTUNE WIN! (${playerRoll} vs ${houseRoll}) — The masked dreamers cheer and shower you with +${wager} GP! (Total won: ${totalWon} GP)`,
            'gold'
          );
          if (totalWon >= 250 && !this.getWorldFlag('b4_darius_tax_alert') && floor) {
            this.setWorldFlag('b4_darius_tax_alert', true);
            this.addLog(
              'SUDDEN RUCKUS!! Winning too big draws the fury of Evil Cleric DARIUS behind the southern secret door — he bellows about "Zargon’s taxes!"',
              'danger'
            );
            for (let y = 0; y < floor.height; y++) {
              for (let x = 0; x < floor.width; x++) {
                if (floor.tiles[y][x] === 'door_secret') {
                  floor.tiles[y][x] = 'door_secret_open';
                  floor.explored[y][x] = true;
                }
              }
            }
            this.recomputeVisibility();
          }
        } else {
          this.spendDungeonGold(wager);
          sfx.play('miss');
          this.addLog(
            `WHEEL OF FORTUNE LOSS! (${playerRoll} vs ${houseRoll}, ties lose) — The masked croupier rakes in your ${wager} GP with a dreamy giggle!`,
            'warn'
          );
        }
        break;
      }
      case 'demetrius_boon': {
        this.setWorldFlag('b4_demetrius_boon', true);
        for (const h of this.getLivingHeroes()) {
          h.blessedDelve = true;
        }
        sfx.play('magic');
        if (floor) {
          for (let y = 0; y < floor.height; y++) {
            for (let x = 0; x < floor.width; x++) {
              if (floor.tiles[y][x] === 'door_secret') {
                floor.tiles[y][x] = 'door_secret_open';
                floor.explored[y][x] = true;
                this.spawnFloat(x, y, 'SECRET!', '#62e5ff');
              }
            }
          }
          this.recomputeVisibility();
        }
        this.addLog(
          'SPIRIT OF DEMETRIUS! The slain elder’s radiant spirit guides your band (+1 ATK & Saves for this delve, reveals ALL Floor 4 secret doors including Darius’s chamber, and will restore FULL HP once Darius falls!)',
          'magic'
        );
        break;
      }
      case 'destroy_zargon_horn':
        this.resolveB4DestroyZargonHorn();
        break;
      case 'roll_b5_magic_fountain':
        this.resolveB5MagicFountain();
        break;
      case 'sabotage_supplies': {
        this.state.delveMonsterXp += eff.xpBonus;
        sfx.play('quest');
        const leader = this.getLeader();
        if (leader) {
          this.vfx.spawnBurst(leader.x, leader.y, 16, ['#ff7b29', '#ffe07d', '#ff3333'], 100, 420);
          this.spawnFloat(leader.x, leader.y, `+${eff.xpBonus} XP!`, '#ffd859');
        }
        this.addLog(
          `SABOTAGE!! ${eff.label} — your party earns +${eff.xpBonus} Bonus XP for crippling the Hobgoblin invasion stores!`,
          'gold'
        );
        break;
      }
      case 'consume_item': {
        const idx = this.state.pack.findIndex(
          (i) => i.namedId === eff.itemId || i.templateId === eff.itemId
        );
        if (idx >= 0) {
          this.state.pack.splice(idx, 1);
        }
        break;
      }
      case 'subdue_b5_dragon':
        this.resolveB5SubdueDragon(floor);
        break;
      case 'b7_capture_party_to_cells':
        this.resolveB7CaptureToCells(eff.message);
        break;
      case 'b7_join_talisman':
        this.resolveB7JoinTalisman();
        break;
      case 'b7_purify_opal':
        this.resolveB7PurifyOpal();
        break;
      case 'b7_socket_opal':
        this.resolveB7SocketOpal(floor);
        break;
      case 'b7_open_maze_portcullis':
        this.resolveB7OpenMazePortcullis(eff.maze);
        break;
      case 'b7_teleport_maze_step':
        this.resolveB7TeleportMazeStep(eff.maze, eff.step, eff.choice);
        break;
      case 'b7_force_witch_into_statue':
        this.resolveB7ForceWitchIntoStatue(eff.witch);
        break;
      case 'b7_retrieve_opal_eye':
        this.resolveB7RetrieveOpalEye(eff.method);
        break;
      case 'b7_spawn_arena_wave':
        if (floor) this.spawnB7ArenaWave(floor, eff.tier);
        break;
      case 'b8_sprites_blessing': {
        for (const h of this.getLivingHeroes()) {
          h.blessCombatRounds = Math.max(h.blessCombatRounds ?? 0, 8);
          h.blessedDelve = true;
          this.spawnFloat(h.x, h.y, 'FAE BLESSING!', '#8fff9a');
        }
        sfx.play('magic');
        this.addLog(
          'PLAYFUL SPRITES: Delighted by your game of tag, the sprites weave a fae charm around your party (+1 ATK & Saves on your next battles) and promise to praise you to the Elf Patrol!',
          'magic'
        );
        break;
      }
      case 'b8_chameleon_duel': {
        this.state.combat.subdueMode = true;
        this.setWorldFlag('b8_duel_accepted', true);
        sfx.play('quest');
        this.addLog(
          'HONOR DUEL ACCEPTED! Subdue Mode [U] is now ON — step east into the Chameleon Duel Ring and best the Chameleon Champion cleanly to win your freedom!',
          'gold'
        );
        break;
      }
      case 'b8_dunnak_contest': {
        this.resolveB8DunnakContest();
        break;
      }
      case 'b8_crone_reveal': {
        if (floor) this.resolveB8CroneReveal(floor);
        break;
      }
      case 'b8_magic_scare_goblins': {
        if (floor) this.resolveB8MagicScareGoblins(floor);
        break;
      }
      case 'b8_open_seven_chests': {
        if (floor) this.resolveB8SevenChests(floor, eff.chestIndex);
        break;
      }
      case 'b9_open_coffin': {
        if (floor) this.resolveB9OpenCoffin(floor, eff.coffin);
        break;
      }
      case 'b9_oliver_vial_sip': {
        this.resolveB9OliverVialSip();
        break;
      }
      case 'b9_lizard_pool_dive': {
        this.resolveB9LizardPoolDive(eff.method);
        break;
      }
      case 'b9_ring_sacred_bell': {
        if (floor) this.resolveB9RingSacredBell(floor);
        break;
      }
      case 'mark_quest_complete': {
        const q = this.state.world.quests[eff.questId];
        if (q && (q.status === 'available' || q.status === 'active')) {
          q.progress = q.targetCount;
          q.status = 'completed';
          sfx.play('levelup');
          this.addLog(`Quest objective completed: ${q.title}!`, 'gold');
        }
        break;
      }
      case 'exit_to_town':
        if (eff.message) this.addLog(eff.message, 'gold');
        this.returnToTown(false, 'square');
        break;
      case 'reveal_secrets':
        if (floor) {
          for (let y = 0; y < floor.height; y++) {
            for (let x = 0; x < floor.width; x++) {
              if (floor.tiles[y][x] === 'door_secret') {
                floor.tiles[y][x] = 'door_secret_open';
                floor.explored[y][x] = true;
                this.spawnFloat(x, y, 'SECRET!', '#62e5ff');
              }
            }
          }
          this.recomputeVisibility();
        }
        break;
      case 'open_floor_gates':
        if (floor) {
          for (let y = 0; y < floor.height; y++) {
            for (let x = 0; x < floor.width; x++) {
              if (floor.tiles[y][x] === 'gate_closed') {
                floor.tiles[y][x] = 'gate_open';
                floor.explored[y][x] = true;
                this.spawnFloat(x, y, 'GATE OPEN!', '#ffe98a');
              }
            }
          }
          this.recomputeVisibility();
        }
        break;
      case 'truce_faction':
        if (floor) {
          for (const m of floor.monsters) {
            if (m.alive && this.getMonsterFaction(m) === eff.faction) {
              m.disposition = 'truce';
              m.alerted = false;
              m.reactionRolled = true;
              this.spawnFloat(m.x, m.y, 'TRUCE!', '#67dcff');
            }
          }
          sfx.play('quest');
        }
        break;
      case 'incite_faction':
        if (floor) {
          const rivals = floor.monsters.filter(
            (m) => m.alive && this.getMonsterFaction(m) === eff.targetFaction
          );
          const targetCoord = rivals[0] ? { x: rivals[0].x, y: rivals[0].y } : undefined;
          for (const m of floor.monsters) {
            if (m.alive && this.getMonsterFaction(m) === eff.faction) {
              m.disposition = 'truce';
              m.alerted = false;
              m.reactionRolled = true;
              if (targetCoord) m.incitedTarget = { ...targetCoord };
              this.spawnFloat(m.x, m.y, 'RAID!', '#ffae38');
            }
          }
          sfx.play('quest');
        }
        break;
      case 'remove_dungeon_npc':
        if (floor && dlg.dungeonNpcId && floor.npcs) {
          const ent = floor.npcs.find((n) => n.id === dlg.dungeonNpcId);
          if (ent) ent.removed = true;
        }
        break;
      case 'start_combat_with_speaker':
        this.activeDialogue = null;
        if (floor && dlg.monsterId) {
          const mon = floor.monsters.find((m) => m.id === dlg.monsterId && m.alive);
          if (mon) {
            if (mon.disposition === 'truce' || mon.disposition === 'wary' || mon.disposition === 'surrendered') {
              this.breakTruceWithGroup(floor, mon, 'BATTLE!');
            }
            this.engageMonster(mon);
          }
        }
        break;
      case 'log':
        this.addLog(eff.text, eff.tone ?? 'normal');
        break;
    }
  }

  public getEffectivePrice(baseGp: number): number {
    return Math.max(1, Math.round(baseGp * this.getShopPriceMultiplier()));
  }

  /** Outfitter mundane pricing: Lv 2 gives -15%, Lv 3 gives -25% (stacks with regional specialty, Shortage/Festival & Factions). */
  public getOutfitterPrice(baseGp: number): number {
    const town = getCurrentTown(this.state);
    const outfLv = town?.buildings.outfitter?.level ?? 1;
    const outfMult = outfLv >= 3 ? 0.75 : outfLv === 2 ? 0.85 : 1.0;
    const ecoMult = town ? getTownEconomy(town.id).outfitterMult ?? 1.0 : 1.0;
    return Math.max(1, Math.round(baseGp * outfMult * ecoMult * this.getShopPriceMultiplier()));
  }

  /** Only discovered or previously entered dungeons (with living bosses) accumulate Threat & drive world events! */
  private isDungeonThreatActive(d: DungeonState): boolean {
    if (d.bossDefeated) return false;
    const ow = this.state.world.overworld;
    const discovered = ow ? ow.discoveredDungeons.includes(d.id) : true;
    const entered = Object.keys(d.floors ?? {}).length > 0;
    return discovered || entered;
  }

  /**
   * Push back regional Threat when a Dungeon Lord or Named Sub-Boss falls so Crisis Events
   * ("until a Dungeon Boss falls / is slain") genuinely clear as promised!
   */
  private applyBossThreatRelief(conqueredDungeon: DungeonState | null | undefined, isDungeonLord: boolean): void {
    const prevCrisis = (this.state.world.events ?? []).filter(
      (e) => e.effect === 'price_hike' || e.effect === 'blood_moon' || e.effect === 'road_danger'
    );

    if (isDungeonLord && conqueredDungeon) {
      conqueredDungeon.bossDefeated = true;
      conqueredDungeon.threat = 0;
    } else if (conqueredDungeon && !conqueredDungeon.bossDefeated) {
      conqueredDungeon.threat = Math.max(0, Math.round(((conqueredDungeon.threat ?? 0) - 20) * 10) / 10);
    }

    // Slaying a Dungeon Lord sends shockwaves across the Borderlands:
    // slashes Threat by -40% across all active dungeons and breaks active Supply Shortage / Blood Moon crises!
    // Slaying a Named Sub-Boss pushes regional Threat back by -15%.
    for (const d of Object.values(this.state.world.dungeons)) {
      if (!this.isDungeonThreatActive(d)) continue;
      if (conqueredDungeon && d.id === conqueredDungeon.id && isDungeonLord) continue;
      const cur = d.threat ?? 0;
      if (isDungeonLord) {
        d.threat = Math.min(54, Math.max(0, Math.round((cur - 40) * 10) / 10));
      } else {
        d.threat = Math.max(0, Math.round((cur - 15) * 10) / 10);
      }
    }

    this.refreshThreatWorldEvents();

    const nextCrisisIds = new Set(
      (this.state.world.events ?? [])
        .filter((e) => e.effect === 'price_hike' || e.effect === 'blood_moon' || e.effect === 'road_danger')
        .map((e) => e.id)
    );
    const cleared = prevCrisis.filter((e) => !nextCrisisIds.has(e.id));
    if (cleared.length > 0) {
      this.addLog(
        `CRISIS CLEARED! Word of your victory spreads — ${cleared.map((e) => e.title).join(' & ')} ended!`,
        'good'
      );
    }

    // World Faction standing gains for slaying Borderland dungeon bosses!
    const did = conqueredDungeon?.id ?? '';
    if (isDungeonLord) {
      this.adjustReputation('crown', 14);
      this.adjustReputation('rangers', 10);
      if (Math.random() < 0.45) {
        this.grantNextTreasureMap(conqueredDungeon?.name ?? 'slain Dungeon Lord');
      }
      if (conqueredDungeon) {
        const lead = this.getLivingHeroes()[0];
        const heroTag = lead ? `${lead.name}${lead.epithet ? ` ${lead.epithet}` : ''}’s company` : 'Bold adventurers';
        this.recordChronicle(
          'victory',
          `${conqueredDungeon.name} Pacified!`,
          `${heroTag} broke the dark hold over ${conqueredDungeon.name}, sending shockwaves of relief across the Borderlands.`
        );
      }
      if (did === 'rahasia_temple' || did === 'forbidden_city' || did === 'silver_princess') {
        this.adjustReputation('sylvan_elves', 14);
      }
      if (did === 'crypt' || did === 'reptile_god' || did === 'castle_amber' || did === 'lost_city') {
        this.adjustReputation('dawn_church', 14);
      }
      if (did === 'quasqueton' || did === 'castle_amber' || did === 'caldwell_estate') {
        this.adjustReputation('arcane_collegium', 10);
      }
    } else {
      this.adjustReputation('crown', 5);
      this.adjustReputation('rangers', 4);
    }
  }

  private refreshThreatWorldEvents(): void {
    const day = this.state.world.day;
    const events: ActiveWorldEvent[] = (this.state.world.events ?? []).filter(
      (e) => e.effect === 'festival_discount' && (!e.expiresDay || day <= e.expiresDay)
    );

    const activeDungeons = Object.values(this.state.world.dungeons).filter((d) =>
      this.isDungeonThreatActive(d)
    );
    let maxThreat = 0;
    let topDungeon: DungeonState | null = null;
    for (const d of activeDungeons) {
      const t = d.threat ?? 0;
      if (t > maxThreat) {
        maxThreat = t;
        topDungeon = d;
      }
    }
    const sourceNote = topDungeon ? ` (Driven by ${topDungeon.name} at ${Math.round(maxThreat)}%)` : '';

    if (maxThreat >= 36) {
      events.push({
        id: 'evt_road_danger',
        title: 'Roadside Raiders',
        description: `Unchecked dungeon threats make borderland roads perilous${sourceNote} — slay a Dungeon Boss to beat back the raids!`,
        severity: 'warn',
        effect: 'road_danger',
        startedDay: day,
      });
    }
    if (maxThreat >= 60) {
      events.push({
        id: 'evt_supply_shortage',
        title: 'Supply Shortage (+25% Gear)',
        description: `Raided caravans drive Outfitter prices up 25%${sourceNote} until a Dungeon Boss falls!`,
        severity: 'crisis',
        effect: 'price_hike',
        startedDay: day,
      });
    }
    if (maxThreat >= 84) {
      events.push({
        id: 'evt_blood_moon',
        title: 'Blood Moon Rising',
        description: `Dark omens empower the dead: Undead gain +1 Attack${sourceNote} until a Boss is slain!`,
        severity: 'crisis',
        effect: 'blood_moon',
        startedDay: day,
      });
    }

    this.state.world.events = events;
  }

  private advanceWorldDay(): void {
    const prevCal = getCalendarDate(this.state.world.day);
    this.state.world.day += 1;
    const day = this.state.world.day;
    const nextCal = getCalendarDate(day);

    if (nextCal.season !== prevCal.season) {
      const meta = SEASON_META[nextCal.season];
      this.addLog(
        `${meta.icon} ${nextCal.seasonLabel.toUpperCase()} ARRIVES (${nextCal.formattedDate}) — ${meta.flavor}`,
        'magic'
      );
    }
    if (nextCal.activeFestival && nextCal.activeFestival.id !== prevCal.activeFestival?.id) {
      this.addLog(`${nextCal.activeFestival.icon} ${nextCal.activeFestival.announcement}`, 'gold');
    }
    const celestial = getCelestialAlignment(day);
    if (celestial) {
      this.addLog(
        `CELESTIAL ALIGNMENT (${nextCal.formattedDate}): ${celestial.icon} ${celestial.label} — ${celestial.effectText}`,
        'magic'
      );
    }

    // Roll daily dynamic weather weighted by season!
    const prevWeather = this.state.world.weather;
    const nextWeather = rollWeatherForDay(this.state.world.seed, day, nextCal.season);
    this.state.world.weather = nextWeather;
    if (nextWeather !== prevWeather && nextWeather !== 'clear') {
      const wm = WEATHER_META[nextWeather];
      this.addLog(`${wm.icon} WEATHER: ${wm.label} — ${wm.flavor}`, nextWeather === 'blizzard' || nextWeather === 'eerie_mist' ? 'warn' : 'normal');
    }

    // Advance living overworld roamers (marching raiders, wandering tinker wagons, dynamic monster bounties & rival bands)
    const owLive = this.getOverworldState();
    const roamerLogs = tickOverworldRoamers(this.state.world, owLive);
    for (const msg of roamerLogs) {
      this.addLog(msg, msg.startsWith('RAID ALERT') ? 'danger' : 'gold');
    }

    this.tickTownConstruction();
    this.tickBankInterest();
    this.tickTownCivicIncome();
    this.tickStrongholdDomain();

    for (const d of Object.values(this.state.world.dungeons)) {
      if (!this.isDungeonThreatActive(d)) continue;
      const hostTown = this.state.world.towns[d.connectedTownId];
      const watchLv = hostTown?.buildings.watch?.level ?? 0;
      const wallsLv = hostTown?.buildings.walls?.level ?? 0;
      const baseThreatGain = watchLv >= 2 ? 4 : watchLv === 1 ? 6 : 12;
      const wallMult = wallsLv >= 3 ? 0.3 : wallsLv === 2 ? 0.5 : wallsLv === 1 ? 0.65 : 1;
      const threatGain = baseThreatGain * wallMult;
      d.threat = Math.min(100, Math.round(((d.threat ?? 0) + threatGain) * 10) / 10);

      // Every 4 days, un-pacified dungeons restock 1 wandering patrol group into Floor 1's finite pool ("The Dark Stirs")
      const lastReinf = d.lastReinforcedDay ?? 1;
      if (day - lastReinf >= 4) {
        d.lastReinforcedDay = day;
        const f1 = d.floors[1];
        if (f1) {
          if (!f1.wanderingPool) {
            const init = rollInitialWanderingPool(f1, d.theme, d.seed);
            f1.wanderingPool = init.pool;
            f1.wanderingPoolMax = init.max;
          }
          const cap = f1.wanderingPoolMax ?? 4;
          if (f1.wanderingPool.length < cap) {
            const group = rollSingleWanderingGroup(f1, d.theme, hashSeed(d.seed, `reinf:${day}`));
            f1.wanderingPool.push(group);
            f1.clearedThreatAwarded = false;
            this.addLog(
              `The Dark Stirs (Day ${day}): Fresh raiders (${group.label}) slipped back into ${d.name} Floor 1's halls!`,
              'warn'
            );
          }
        }
      }
    }

    const prevCount = (this.state.world.events ?? []).length;
    this.refreshThreatWorldEvents();
    const nextEvents = this.state.world.events ?? [];
    if (nextEvents.length > prevCount) {
      const newest = nextEvents[nextEvents.length - 1];
      this.addLog(`WORLD EVENT: ${newest.title} — ${newest.description}`, 'danger');
    }
  }

  private triggerSleepTransition(locationName: string, summary: string, kicker?: string): void {
    const cal = getCalendarDate(this.state.world.day);
    this.onSleepTransition?.({
      locationName,
      kicker,
      dateLabel: cal.formattedDate,
      seasonLabel: cal.seasonLabel,
      seasonIcon: cal.seasonIcon,
      festivalName: cal.activeFestival?.name,
      festivalIcon: cal.activeFestival?.icon,
      summary,
    });
  }

  public getTimeOfDay(): TimeOfDay {
    return this.state.world.timeOfDay ?? 'dawn';
  }

  public getWeather(): WeatherId {
    if (!this.state.world.weather) {
      const cal = getCalendarDate(this.state.world.day);
      this.state.world.weather = rollWeatherForDay(
        this.state.world.seed,
        this.state.world.day,
        cal.season
      );
    }
    return this.state.world.weather;
  }

  public passTimePhase(): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const order: TimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];
    const curr = this.getTimeOfDay();
    const idx = order.indexOf(curr);
    const next = order[(idx + 1) % order.length];
    this.state.world.timeOfDay = next;

    if (curr === 'night') {
      this.advanceWorldDay();
      const town = getCurrentTown(this.state);
      this.triggerSleepTransition(
        town?.name ?? 'The Borderlands',
        'Night passes quietly into dawn (rest at the Inn or Home to restore HP & spells).',
        `☾ PASSING THE NIGHT IN ${(town?.name ?? 'The Borderlands').toUpperCase()}…`
      );
      this.addLog(`Night passes into a crisp borderland dawn (Day ${this.state.world.day} · Dawn).`, 'gold');
    } else if (next === 'day') {
      this.addLog(`The sun rises high over the Borderlands (Day ${this.state.world.day} · Day).`, 'normal');
    } else if (next === 'dusk') {
      this.addLog(`Long shadows stretch across the square as lanterns flicker alight (Day ${this.state.world.day} · Dusk).`, 'normal');
    } else {
      this.addLog(`Night falls across the Borderlands — guards light torches and roads grow perilous (Day ${this.state.world.day} · Night).`, 'warn');
    }
    this.emit();
  }

  public travelToTown(targetTownId: string): void {
    const currTown = getCurrentTown(this.state);
    const destTown = this.state.world.towns[targetTownId];
    if (!currTown || !destTown || currTown.id === destTown.id) return;

    const departedAtNight = this.getTimeOfDay() === 'night';
    this.advanceWorldDay();
    this.state.world.timeOfDay = 'dusk';
    this.state.world.currentLocation = { kind: 'town', townId: destTown.id };
    const owWay = this.getOverworldState();
    if (TOWN_HEXES[destTown.id]) {
      owWay.partyHex = { q: TOWN_HEXES[destTown.id].q, r: TOWN_HEXES[destTown.id].r };
    }
    this.state.lastReturnSummary = null;
    this.ensureTownPartyPositions(true);

    // Road Ambush Pressure when Regional Threat is active OR when departing at Night (mitigated by Town Watch, Stables Lv 2+ Escorts, or Town Walls!)
    const maxWatch = Math.max(
      currTown.buildings.watch?.level ?? 0,
      destTown.buildings.watch?.level ?? 0
    );
    const maxStables = Math.max(
      currTown.buildings.stables?.level ?? 0,
      destTown.buildings.stables?.level ?? 0
    );
    const currWalls = currTown.buildings.walls?.level ?? 0;
    const baseAmbush =
      maxStables >= 2
        ? 0
        : this.hasWorldEffect('road_danger')
          ? maxWatch >= 2
            ? 0
            : maxWatch === 1
              ? 0.1
              : 0.35
          : 0;
    const nightAmbushPenalty =
      departedAtNight && maxWatch < 2 && maxStables < 2 && currWalls < 1 ? 0.15 : 0;
    const ambushChance = Math.min(0.65, baseAmbush + nightAmbushPenalty);
    if (ambushChance > 0 && Math.random() < ambushChance) {
      const raiderLabel = departedAtNight ? 'Nighttime raiders' : 'Raiders';
      if (this.state.treasuryGp >= 20) {
        this.state.treasuryGp -= 20;
        this.addLog(
          `${raiderLabel} harried the road to ${destTown.name}! Paid 20 GP in lost provisions to shake them off.`,
          'warn'
        );
      } else {
        for (const h of this.getLivingHeroes()) {
          if (h.hp > 1) h.hp -= 1;
        }
        this.addLog(
          `${raiderLabel} ambushed the borderland road! Fought through with minor wounds (-1 HP each).`,
          'warn'
        );
      }
    }

    if (destTown.tavernRecruits.length < 4) {
      destTown.tavernRecruits = rollTavernRecruits(
        hashSeed(this.state.world.seed, `tavern:${destTown.id}:d${this.state.world.day}`),
        6,
        destTown.buildings.tavern.level
      );
    }

    this.addLog(
      `Marched along the borderland road to ${destTown.name} (Day ${this.state.world.day} · Dusk).`,
      'gold'
    );
    this.emit();
  }

  // ---------------------------------------------------------------------------
  // BECMI Hexcrawl Overworld: Marching, Boats, Caravans, POIs & Skirmishes
  // ---------------------------------------------------------------------------

  public getOverworldState(): OverworldState {
    if (!this.state.world.overworld) {
      this.state.world.overworld = buildInitialOverworldState(this.state.world);
    }
    if (!this.state.world.overworld.roamers || this.state.world.overworld.roamers.length === 0) {
      tickOverworldRoamers(this.state.world, this.state.world.overworld);
    }
    return this.state.world.overworld;
  }

  public getOverworldRationStatus(): OverworldRationStatus {
    const ow = this.getOverworldState();
    const terrain = getHexTerrain(ow.partyHex.q, ow.partyHex.r);
    const calNow = getCalendarDate(this.state.world.day);
    const curWeatherMeta = WEATHER_META[this.getWeather()];
    const warmUntil = Number(this.getWorldFlag('camp_warm_until_day') ?? 0);
    const extraWeatherRation =
      this.state.world.day <= warmUntil
        ? 0
        : curWeatherMeta.extraRationMode === 'all' ||
            (curWeatherMeta.extraRationMode === 'desert' && terrain === 'desert') ||
            (terrain === 'desert' && calNow.season === 'summer')
          ? 1
          : 0;
    const livingCount = Math.max(1, this.getLivingHeroes().length);
    const dailyBurn = livingCount + extraWeatherRation;
    const standard = Math.max(0, this.state.supplies.rations);
    const hearty = Math.max(0, this.state.supplies.heartyRations ?? 0);
    const cartRations =
      this.state.cart?.attached ? Math.max(0, this.state.cart.supplies.rations) : 0;
    const total = standard + hearty + cartRations;
    const daysLeft = dailyBurn > 0 ? total / dailyBurn : 0;
    const starvationDays = ow.starvationDays ?? 0;
    const canForageHere = terrain !== 'desert' && terrain !== 'deep_sea';
    const onTownHex = Boolean(findTownAtHex(ow.partyHex.q, ow.partyHex.r));

    const level: OverworldRationStatus['level'] =
      starvationDays >= 1
        ? 'starving'
        : total < dailyBurn
          ? 'empty'
          : total < dailyBurn * 2
            ? 'low'
            : 'ok';

    return {
      standard,
      hearty,
      cartRations,
      total,
      dailyBurn,
      extraWeatherRation,
      daysLeft,
      starvationDays,
      canForageHere,
      onTownHex,
      level,
    };
  }

  public getOverworldAutoPath(): Array<{ q: number; r: number }> {
    return this.overworldAutoPath;
  }

  public cancelOverworldAutoPath(): void {
    this.overworldAutoPath = [];
    if (this.overworldWalkTimer !== null) {
      window.clearTimeout(this.overworldWalkTimer);
      this.overworldWalkTimer = null;
    }
  }

  private revealAroundHex(q: number, r: number, radius: number): string[] {
    const ow = this.getOverworldState();
    const explored = new Set(ow.exploredHexes);
    const discovered = new Set(ow.discoveredDungeons);
    const newlyFoundDungeons: string[] = [];

    for (const h of getHexesInRadius(q, r, radius)) {
      explored.add(hexKey(h.q, h.r));
      const dId = findDungeonAtHex(h.q, h.r);
      if (dId && !discovered.has(dId)) {
        discovered.add(dId);
        newlyFoundDungeons.push(dId);
      }
    }
    ow.exploredHexes = [...explored];
    ow.discoveredDungeons = [...discovered];
    return newlyFoundDungeons;
  }

  public enterOverworld(fromTownId?: string): void {
    this.cancelOverworldAutoPath();
    this.townAutoPath = [];
    this.dungeonAutoPath = [];
    const ow = this.getOverworldState();
    const currTownId =
      fromTownId ??
      (this.state.world.currentLocation.kind === 'town'
        ? this.state.world.currentLocation.townId
        : undefined);
    if (currTownId && TOWN_HEXES[currTownId]) {
      ow.partyHex = { q: TOWN_HEXES[currTownId].q, r: TOWN_HEXES[currTownId].r };
    }
    this.state.world.currentLocation = {
      kind: 'overworld',
      q: ow.partyHex.q,
      r: ow.partyHex.r,
    };
    this.revealAroundHex(ow.partyHex.q, ow.partyHex.r, 1);
    this.triggerOnboardingTip('first_overworld');
    this.emit();
  }

  public enterTownFromOverworld(explicitTownId?: string): void {
    this.cancelOverworldAutoPath();
    const ow = this.getOverworldState();
    const tid = explicitTownId ?? findTownAtHex(ow.partyHex.q, ow.partyHex.r);
    if (!tid || !this.state.world.towns[tid]) return;
    ow.partyHex = { q: TOWN_HEXES[tid].q, r: TOWN_HEXES[tid].r };
    ow.pendingEncounter = null;
    ow.starvationDays = 0;
    this.state.world.currentLocation = { kind: 'town', townId: tid };
    this.ensureTownPartyPositions(true, this.findTownGateArrivalTile(tid));

    // Complete active Caravan Escort Contract if we arrived at the destination town!
    if (ow.activeCaravan && ow.activeCaravan.toTownId === tid) {
      const c = ow.activeCaravan;
      ow.activeCaravan = null;
      this.state.treasuryGp += c.rewardGp;
      for (const h of this.getLivingHeroes()) {
        h.xp += Math.max(1, Math.round(c.rewardXpEach * getPrimeReqXpMultiplier(h)));
      }
      sfx.play('levelup');
      this.addLog(
        `CARAVAN DELIVERED! Safely escorted ${c.cargoName} to ${this.state.world.towns[tid].name} — paid +${c.rewardGp} GP & +${c.rewardXpEach} XP each!`,
        'gold'
      );
      this.adjustReputation('merchants', 15, 'Caravan safely escorted');
      this.adjustReputation('crown', 5);
    } else {
      this.addLog(`Entered ${this.state.world.towns[tid].name}.`, 'good');
    }

    // If returning from an overland dungeon delve, stabilize unconscious heroes & tally carried Gold/XP haul in Town!
    const revived: string[] = [];
    for (const m of this.state.party) {
      if (!m.alive && m.unconscious) {
        m.alive = true;
        m.unconscious = false;
        m.hp = 1;
        revived.push(m.name);
      }
    }
    if (revived.length > 0) {
      this.addLog(
        `RECOVERED FROM DEATH’S DOOR! ${this.state.world.towns[tid].name} healers stabilize ${revived.join(', ')} at 1 HP — rest at the Inn!`,
        'good'
      );
    }
    // Auto-reattach cart if parked at this Town; fold attached Cart Haul GP into Town Expedition Tally!
    const cartHere = this.state.cart;
    if (cartHere && !cartHere.attached && cartHere.parkedTownId === tid) {
      cartHere.attached = true;
      cartHere.parkedTownId = null;
      cartHere.parkedHex = null;
      this.addLog(
        `Re-hitched your ${CART_TIER_META[cartHere.tier].shortName} from the ${this.state.world.towns[tid].name} Stables.`,
        'good'
      );
    }
    const cartHaulGp = cartHere && cartHere.attached ? Math.max(0, cartHere.haulGp) : 0;
    const cartPurseGp = cartHere && cartHere.attached ? Math.max(0, cartHere.goldGp) : 0;
    if (cartHere && cartHere.attached) {
      cartHere.unguardedTurns = 0;
      if (cartPurseGp > 0) {
        this.state.treasuryGp += cartPurseGp;
        cartHere.goldGp = 0;
        this.addLog(
          `Unloaded ${cartPurseGp} GP from your ${CART_TIER_META[cartHere.tier].shortName} into the party purse.`,
          'gold'
        );
      }
    }
    if (this.state.carriedGp > 0 || cartHaulGp > 0 || this.state.delveMonsterXp > 0) {
      const livingHeroes = this.getLivingHeroes();
      const goldBanked = this.state.carriedGp + cartHaulGp;
      if (cartHere && cartHere.attached && cartHaulGp > 0) {
        cartHere.haulGp = 0;
      }
      const monsterXpBanked = this.state.delveMonsterXp;
      for (const m of this.state.party) {
        if (!m.alive) continue;
        const prevDelves = m.delvesSurvived ?? 0;
        m.delvesSurvived = prevDelves + 1;
        if (m.kind === 'hireling' && m.hirelingRole !== 'warhound' && prevDelves < 3 && m.delvesSurvived >= 3) {
          this.addLog(
            `VETERAN RETAINER!! ${m.name} has survived 3 delves beside your band — visit the Tavern to promote them into a full Level 1 Hero!`,
            'gold'
          );
        }
      }
      const momentum = getDelveMomentum(this.state.delveStreak ?? 0);
      const totalXpPool = Math.round((goldBanked + monsterXpBanked) * momentum.xpMult);
      this.state.treasuryGp += goldBanked;
      let baseXpEach = 0;
      if (livingHeroes.length > 0 && totalXpPool > 0) {
        baseXpEach = Math.max(1, Math.floor(totalXpPool / livingHeroes.length));
        for (const h of livingHeroes) {
          const fastMult = this.hasHeroBackstoryPerk(h, 'fast_learner') ? 1.05 : 1;
          h.xp += Math.max(1, Math.round(baseXpEach * getPrimeReqXpMultiplier(h) * fastMult));
        }
      }
      this.state.lastReturnSummary =
        totalXpPool > 0
          ? {
              goldBanked,
              monsterXpBanked,
              momentumLabel: momentum.tier > 1 ? momentum.label : undefined,
              xpPerHero: baseXpEach,
              survivorCount: livingHeroes.length,
            }
          : null;
      const parts: string[] = [];
      if (goldBanked > 0) parts.push(`+${goldBanked} GP`);
      if (monsterXpBanked > 0) parts.push(`+${monsterXpBanked} Kill XP`);
      sfx.play('quest');
      this.addLog(
        `EXPEDITION HAUL BANKED at ${this.state.world.towns[tid].name}! ${parts.join(' & ')}${momentum.tier > 1 ? ` [${momentum.label} STREAK!]` : ''} → +${baseXpEach} XP per survivor!`,
        'gold'
      );
      this.state.carriedGp = 0;
      this.state.delveMonsterXp = 0;
      this.state.delveStreak = 0;
      this.checkPartyBonds();
      if (this.getLivingHeroes().some((h) => canLevelUp(h))) {
        this.triggerOnboardingTip('first_level_ready');
      }
      if (this.state.pack.some((i) => !i.identified)) {
        this.triggerOnboardingTip('first_unidentified');
      }
    }

    const town = this.state.world.towns[tid];
    if (town.tavernRecruits.length < 4) {
      town.tavernRecruits = rollTavernRecruits(
        hashSeed(this.state.world.seed, `tavern:${town.id}:d${this.state.world.day}`),
        6,
        town.buildings.tavern.level
      );
    }
    this.emit();
    this.snapshotSafeTownBackup();
  }

  /** Exit an overland dungeon onto its exact Overworld Hex (haul & XP stay carried until you march safely into Town!). */
  public exitDungeonToOverworld(dungeonId: string): void {
    const hex = DUNGEON_HEXES[dungeonId];
    if (!hex) {
      this.returnToTown(false);
      return;
    }
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
      this.monsterTurnTimer = null;
    }
    const dungeon = this.state.world.dungeons[dungeonId];
    this.activeDialogue = null;
    this.dungeonAutoPath = [];
    this.resetCombatState();
    this.state.partyDisguise = null;
    for (const m of this.state.party) {
      m.fleeing = false;
      m.guarding = false;
      m.paralyzedRounds = 0;
      m.blindedRounds = 0;
      m.silencedRounds = 0;
      m.stenchedRounds = 0;
      m.laughingRounds = 0;
      m.snaredRounds = 0;
      m.diminishedRounds = 0;
      m.shieldBuffRounds = 0;
      m.protEvilRounds = 0;
      m.mirrorImages = 0;
      m.invisible = false;
      m.stealthed = false;
      m.blessCombatRounds = 0;
      m.fearWardRounds = 0;
      m.blessedDelve = false;
    }
    this.state.supplies.floatingDiscActive = false;

    const ow = this.getOverworldState();
    ow.partyHex = { q: hex.q, r: hex.r };
    ow.pendingEncounter = null;
    if (!ow.discoveredDungeons.includes(dungeonId)) {
      ow.discoveredDungeons.push(dungeonId);
    }
    this.revealAroundHex(hex.q, hex.r, 1);
    this.state.world.currentLocation = { kind: 'overworld', q: hex.q, r: hex.r };

    const haulNote =
      this.state.carriedGp > 0 || this.state.delveMonsterXp > 0
        ? ` March back to a settlement to bank your haul (${this.state.carriedGp} GP) and tally XP!`
        : '';
    sfx.play('door');
    this.addLog(
      `Emerged from ${dungeon?.name ?? 'the dungeon'} onto the Borderlands Overworld (${hex.q}, ${hex.r}).${haulNote}`,
      'gold'
    );
    this.emit();
  }

  public descendFromOverworld(): void {
    this.cancelOverworldAutoPath();
    const ow = this.getOverworldState();
    const dId = findDungeonAtHex(ow.partyHex.q, ow.partyHex.r);
    if (!dId) return;
    if (!ow.discoveredDungeons.includes(dId)) {
      ow.discoveredDungeons.push(dId);
    }
    this.descendToDungeon(dId, 0);
  }

  public setOverworldAutoPath(goalQ: number, goalR: number): void {
    if (this.state.world.currentLocation.kind !== 'overworld') return;
    const ow = this.getOverworldState();
    if (ow.pendingEncounter) {
      this.addLog('Resolve the current wilderness encounter before continuing your march!', 'warn');
      this.emit();
      return;
    }
    if (goalQ === ow.partyHex.q && goalR === ow.partyHex.r) {
      const tid = findTownAtHex(goalQ, goalR);
      if (tid) {
        this.enterTownFromOverworld(tid);
        return;
      }
      const did = findDungeonAtHex(goalQ, goalR);
      if (did && ow.discoveredDungeons.includes(did)) {
        this.descendFromOverworld();
        return;
      }
      const poi = findPoiAtHex(goalQ, goalR);
      if (poi && !ow.visitedPois.includes(poi.id)) {
        this.interactOverworldPoi();
        return;
      }
      const roamer = (ow.roamers ?? []).find((rm) => !rm.resolved && rm.q === goalQ && rm.r === goalR);
      if (roamer) {
        this.interactOverworldRoamer(roamer.id);
        return;
      }
      return;
    }

    const t = getHexTerrain(goalQ, goalR);
    if (TERRAIN_META[t].requiresBoat && !ow.hasBoat && !findTownAtHex(goalQ, goalR)) {
      this.addLog(
        `Water travel (${TERRAIN_META[t].label}) requires a River Skiff! Buy one (180 GP) at Oakhaven, Guido’s Fort, or Specularum.`,
        'warn'
      );
      this.emit();
      return;
    }

    const path = findOverworldPath(
      ow.partyHex.q,
      ow.partyHex.r,
      goalQ,
      goalR,
      Boolean(ow.hasBoat),
      Boolean(ow.hasSloop)
    );
    if (!path || path.length === 0) {
      this.addLog('No passable overland route to that hex.', 'warn');
      this.emit();
      return;
    }
    this.cancelOverworldAutoPath();
    this.overworldAutoPath = path;
    this.emit();
    this.pumpOverworldAutoPath();
  }

  private pumpOverworldAutoPath(): void {
    if (this.state.world.currentLocation.kind !== 'overworld') {
      this.cancelOverworldAutoPath();
      return;
    }
    if (this.overworldAutoPath.length === 0) {
      this.cancelOverworldAutoPath();
      return;
    }
    const next = this.overworldAutoPath.shift()!;
    const keepGoing = this.stepOverworldHex(next.q, next.r, true);
    if (!keepGoing || this.overworldAutoPath.length === 0) {
      this.cancelOverworldAutoPath();
      this.emit();
      return;
    }
    this.overworldWalkTimer = window.setTimeout(() => {
      this.overworldWalkTimer = null;
      this.pumpOverworldAutoPath();
    }, 240);
  }

  public moveOverworldDirection(dx: number, dy: number): void {
    if (this.state.world.currentLocation.kind !== 'overworld') return;
    const ow = this.getOverworldState();
    if (ow.pendingEncounter) return;
    this.cancelOverworldAutoPath();
    const { q, r } = ow.partyHex;
    const neighbors = getHexNeighbors(q, r);
    const odd = (r & 1) === 1;
    let best: { q: number; r: number } | null = null;
    let bestDot = -Infinity;
    for (const nb of neighbors) {
      const nbOdd = (nb.r & 1) === 1;
      const gx = (nb.q + (nbOdd ? 0.5 : 0)) - (q + (odd ? 0.5 : 0));
      const gy = (nb.r - r) * 0.866;
      const len = Math.hypot(gx, gy) || 1;
      const dot = (gx / len) * dx + (gy / len) * dy;
      if (dot > bestDot) {
        bestDot = dot;
        best = nb;
      }
    }
    if (best) {
      this.stepOverworldHex(best.q, best.r, false);
    }
  }

  public stepOverworldHex(targetQ: number, targetR: number, fromAutoPath = false): boolean {
    if (this.state.world.currentLocation.kind !== 'overworld') return false;
    const ow = this.getOverworldState();
    if (ow.pendingEncounter) return false;
    if (this.getLivingHeroes().length === 0) {
      this.addLog('No living heroes remain to march!', 'danger');
      this.emit();
      return false;
    }

    const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, targetQ, targetR);
    if (dist !== 1) return false;

    const intendedTerrain = getHexTerrain(targetQ, targetR);
    if (!isHexPassable(targetQ, targetR, Boolean(ow.hasBoat), Boolean(ow.hasSloop))) {
      if (intendedTerrain === 'deep_sea') {
        this.addLog(
          'Deep waters of the Sea of Dread! Commission a Coastal Sloop (450 GP at Specularum Harbor) to sail to the uncharted outer islands!',
          'warn'
        );
      } else if (TERRAIN_META[intendedTerrain].requiresBoat && !ow.hasBoat) {
        this.addLog(
          'Need a River Skiff (180 GP at Oakhaven, Guido’s Fort, or Specularum) to sail river & coastal hexes!',
          'warn'
        );
      } else {
        this.addLog('Impassable terrain bars the way.', 'warn');
      }
      this.emit();
      return false;
    }

    const livingHeroes = this.getLivingHeroes();
    const hasElfOrHalfling = livingHeroes.some((h) => h.heroClass === 'elf' || h.heroClass === 'halfling');
    const hasDwarf = livingHeroes.some((h) => h.heroClass === 'dwarf');
    const hasThief = livingHeroes.some((h) => h.heroClass === 'thief');

    // BECMI Getting Lost Check (off-road only!)
    let destQ = targetQ;
    let destR = targetR;
    let gotLost = false;
    let lostChance = TERRAIN_META[intendedTerrain].lostChance;
    if (intendedTerrain === 'forest' && hasElfOrHalfling) lostChance *= 0.4;
    if ((intendedTerrain === 'hills' || intendedTerrain === 'mountain') && hasDwarf) lostChance = 0;
    const calNow = getCalendarDate(this.state.world.day);
    const weatherMeta = WEATHER_META[this.getWeather()];
    if (lostChance > 0 && (calNow.season === 'winter' || calNow.season === 'autumn')) {
      lostChance = Math.min(0.45, lostChance + 0.05);
    }
    if (lostChance > 0 && weatherMeta.lostChanceBonus > 0) {
      lostChance = Math.min(0.55, lostChance + weatherMeta.lostChanceBonus);
    }
    const rangerReduction = getRangerLostReduction(this.getReputation('rangers'));
    if (lostChance > 0 && rangerReduction > 0) {
      lostChance = Math.max(0, lostChance - rangerReduction);
    }
    if (lostChance > 0 && !findTownAtHex(targetQ, targetR) && Math.random() < lostChance) {
      const altNeighbors = getHexNeighbors(ow.partyHex.q, ow.partyHex.r).filter(
        (n) =>
          (n.q !== targetQ || n.r !== targetR) &&
          isHexPassable(n.q, n.r, Boolean(ow.hasBoat), Boolean(ow.hasSloop))
      );
      if (altNeighbors.length > 0) {
        const veer = altNeighbors[Math.floor(Math.random() * altNeighbors.length)];
        destQ = veer.q;
        destR = veer.r;
        gotLost = true;
      }
    }

    const prevHex = { q: ow.partyHex.q, r: ow.partyHex.r };
    const finalTerrain = getHexTerrain(destQ, destR);
    const meta = TERRAIN_META[finalTerrain];
    ow.partyHex = { q: destQ, r: destR };
    this.state.world.currentLocation = { kind: 'overworld', q: destQ, r: destR };

    // Expedition Cart water parking & auto-hitching on land return
    const cart = this.state.cart;
    const isWaterHex = finalTerrain === 'river' || finalTerrain === 'coast' || finalTerrain === 'deep_sea';
    if (cart && cart.attached && isWaterHex) {
      cart.attached = false;
      cart.parkedHex = prevHex;
      cart.parkedTownId = findTownAtHex(prevHex.q, prevHex.r) ?? null;
      this.addLog(
        `Parked your ${CART_TIER_META[cart.tier].shortName} safely on shore at (${prevHex.q},${prevHex.r}) before taking to the water.`,
        'warn'
      );
    } else if (
      cart &&
      !cart.attached &&
      !isWaterHex &&
      cart.parkedHex &&
      cart.parkedHex.q === destQ &&
      cart.parkedHex.r === destR
    ) {
      cart.attached = true;
      cart.parkedHex = null;
      cart.parkedTownId = null;
      this.addLog(
        `Re-hitched your parked ${CART_TIER_META[cart.tier].shortName} at (${destQ},${destR})!`,
        'good'
      );
    }

    const baseSight =
      finalTerrain === 'hills' || finalTerrain === 'mountain' || hasThief || hasElfOrHalfling ? 2 : 1;
    const sightRadius = Math.max(1, baseSight + weatherMeta.scoutRadiusMod);
    const newlyFound = this.revealAroundHex(destQ, destR, sightRadius);

    let dayCost = meta.baseDays * weatherMeta.travelDaysMult;
    if (this.state.supplies.hasPackMule && finalTerrain !== 'river' && finalTerrain !== 'coast') {
      dayCost *= 0.88;
    }
    if (cart && cart.attached) {
      if (finalTerrain === 'forest' || finalTerrain === 'hills') {
        dayCost *= 1.12;
      } else if (finalTerrain === 'swamp' || finalTerrain === 'mountain') {
        dayCost *= 1.3;
      }
    }
    if (calNow.season === 'winter' && finalTerrain !== 'road' && finalTerrain !== 'river' && finalTerrain !== 'coast') {
      dayCost *= 1.25;
    }
    if ((ow.starvationDays ?? 0) >= 1) {
      dayCost *= 1.45; // Famished exhaustion slows overland marching by 45%!
    }
    ow.dayProgress = (ow.dayProgress ?? 0) + dayCost;
    const prevRationLevel = this.getOverworldRationStatus().level;
    let starved = false;
    while (ow.dayProgress >= 1.0) {
      ow.dayProgress -= 1.0;
      this.advanceWorldDay();
      const curWeatherMeta = WEATHER_META[this.getWeather()];
      const warmUntil = Number(this.getWorldFlag('camp_warm_until_day') ?? 0);
      const extraWeatherRation =
        this.state.world.day <= warmUntil
          ? 0
          : curWeatherMeta.extraRationMode === 'all' ||
              (curWeatherMeta.extraRationMode === 'desert' && finalTerrain === 'desert') ||
              (finalTerrain === 'desert' && calNow.season === 'summer')
            ? 1
            : 0;
      const rationNeed = livingHeroes.length + extraWeatherRation;
      // Auto-draw reserve rations from an attached Expedition Cart before starving!
      if (this.state.supplies.rations < rationNeed && cart?.attached && cart.supplies.rations > 0) {
        const pull = Math.min(cart.supplies.rations, rationNeed - this.state.supplies.rations);
        cart.supplies.rations -= pull;
        this.state.supplies.rations += pull;
        this.addLog(`Drew ${pull} reserve Ration(s) from your ${CART_TIER_META[cart.tier].shortName}.`, 'normal');
      }
      const heartyHave = this.state.supplies.heartyRations ?? 0;
      if (this.state.supplies.rations >= rationNeed) {
        this.state.supplies.rations -= rationNeed;
        ow.starvationDays = 0;
      } else if (heartyHave >= rationNeed) {
        this.state.supplies.heartyRations = heartyHave - rationNeed;
        ow.starvationDays = 0;
      } else if (this.state.supplies.rations + heartyHave >= rationNeed) {
        const fromStd = this.state.supplies.rations;
        this.state.supplies.rations = 0;
        this.state.supplies.heartyRations = heartyHave - (rationNeed - fromStd);
        ow.starvationDays = 0;
      } else {
        this.state.supplies.rations = 0;
        starved = true;
        const sDays = (ow.starvationDays ?? 0) + 1;
        ow.starvationDays = sDays;
        sfx.play('alarm');
        this.vfx.triggerShake(sDays >= 2 ? 7 : 5, 240);
        this.vfx.addScreenFlash('255, 58, 58', sDays >= 2 ? 0.3 : 0.22, 360);

        if (sDays === 1) {
          for (const m of this.getLivingParty()) {
            const dmg = rollDie(3);
            m.hp = Math.max(1, m.hp - dmg);
          }
          this.addLog(
            'FAMISHED (Day 1 without Food)! Party loses 1d3 HP each, marching slows 45%, and combat suffers -1 ATK — Forage [F] or reach Town!',
            'danger'
          );
        } else if (sDays === 2) {
          for (const m of this.getLivingParty()) {
            const dmg = rollDie(4);
            m.hp = Math.max(1, m.hp - dmg);
          }
          // Starving hirelings roll Morale or desert the expedition!
          const deserters: string[] = [];
          const rallyBonus = this.hasPartyBackstoryPerk('hireling_rally') ? 1 : 0;
          for (const h of this.getLivingHirelings()) {
            if (h.hirelingRole === 'warhound') continue;
            if (rollDice(2, 6) > (h.morale ?? 8) + rallyBonus) {
              h.alive = false;
              deserters.push(h.name);
            }
          }
          if (deserters.length > 0) {
            this.state.party = this.state.party.filter((m) => m.alive || m.kind === 'hero');
          }
          this.addLog(
            `STARVING (Day 2 without Food)! Party loses 1d4 HP each (-2 ATK, Slow)${deserters.length > 0 ? ` — ${deserters.join(', ')} deserted for lack of food!` : ''} Forage [F] immediately!`,
            'danger'
          );
        } else {
          for (const m of [...this.getLivingParty()]) {
            const dmg = rollDie(6);
            this.damagePartyMember(m, dmg, 'Wilderness Starvation');
          }
          this.addLog(
            `CRITICAL STARVATION (Day ${sDays} without Food)! Party suffers 1d6 LETHAL starvation damage (-2 ATK, Slow)! Forage [F] or reach a settlement immediately!`,
            'danger'
          );
          if (this.isPartyWiped()) {
            this.cancelOverworldAutoPath();
            this.emit();
            return false;
          }
        }
      }
    }

    sfx.play('step');

    if (gotLost) {
      this.addLog(
        `LOST IN THE ${meta.label.toUpperCase()}! Shifting fog & wild trails turned your band off-course into (${destQ},${destR}).`,
        'warn'
      );
      this.emit();
      return false;
    }

    if (newlyFound.length > 0) {
      for (const did of newlyFound) {
        const dName = this.state.world.dungeons[did]?.name ?? did;
        sfx.play('quest');
        this.addLog(`DISCOVERED RUIN ON THE HORIZON: ${dName}!`, 'gold');
      }
      if (fromAutoPath) {
        this.emit();
        return false;
      }
    }

    if (starved) {
      this.emit();
      return false;
    }

    const afterRations = this.getOverworldRationStatus();
    if (!afterRations.onTownHex) {
      if (afterRations.level === 'empty' && prevRationLevel !== 'empty' && prevRationLevel !== 'starving') {
        sfx.play('alarm');
        this.vfx.addScreenFlash('255, 132, 48', 0.16, 260);
        this.addLog(
          `OUT OF RATIONS (${afterRations.total}/${afterRations.dailyBurn} needed for tomorrow)! Starvation starts next day — press [F] to Forage or head for Town!`,
          'danger'
        );
        if (fromAutoPath) {
          this.emit();
          return false;
        }
      } else if (afterRations.level === 'low' && prevRationLevel === 'ok') {
        this.addLog(
          `RATIONS RUNNING LOW! Only ${afterRations.total} ration(s) (~${afterRations.daysLeft.toFixed(1)}d at ${afterRations.dailyBurn}/day) left — press [F] to Forage or resupply in Town!`,
          'warn'
        );
      }
    }

    const townHere = findTownAtHex(destQ, destR);
    if (townHere) {
      const tName = this.state.world.towns[townHere]?.name ?? townHere;
      if (ow.activeCaravan && ow.activeCaravan.toTownId === townHere) {
        this.enterTownFromOverworld(townHere);
        return false;
      }
      this.addLog(`Arrived outside the gates of ${tName} — press [E] or click Enter Town.`, 'good');
      this.emit();
      return fromAutoPath ? this.overworldAutoPath.length > 0 : false;
    }

    const poiHere = findPoiAtHex(destQ, destR);
    if (poiHere && !ow.visitedPois.includes(poiHere.id)) {
      sfx.play('quest');
      this.addLog(`LANDMARK SPOTTED: ${poiHere.name} — ${poiHere.description}`, 'gold');
      this.emit();
      return false;
    }

    if (ow.activeCaravan && ow.activeCaravan.ambushesRemaining > 0 && Math.random() < 0.34) {
      ow.activeCaravan.ambushesRemaining -= 1;
      const avgLv =
        livingHeroes.reduce((s, h) => s + h.level, 0) / Math.max(1, livingHeroes.length);
      ow.pendingEncounter = rollWildernessEncounter(
        finalTerrain,
        avgLv,
        hashSeed(this.state.world.seed, `caravan:${this.state.world.day}:${destQ}:${destR}:${Date.now()}`),
        true
      );
      sfx.play('alarm');
      this.addLog(`CARAVAN AMBUSH! ${ow.pendingEncounter.title}`, 'danger');
      this.emit();
      return false;
    }

    let encChance = meta.encounterChance;
    const hasSafeStables = Object.values(this.state.world.towns).some(
      (t) => (t.buildings.stables?.level ?? 0) >= 2
    );
    if (finalTerrain === 'road' && hasSafeStables) encChance *= 0.55;
    if (hasThief) encChance *= 0.85;
    if (Math.random() < encChance) {
      const avgLv =
        livingHeroes.reduce((s, h) => s + h.level, 0) / Math.max(1, livingHeroes.length);
      ow.pendingEncounter = rollWildernessEncounter(
        finalTerrain,
        avgLv,
        hashSeed(this.state.world.seed, `ow:${this.state.world.day}:${destQ}:${destR}:${Date.now()}`),
        false
      );
      sfx.play(ow.pendingEncounter.friendly ? 'quest' : 'alarm');
      this.addLog(
        `WILDERNESS ENCOUNTER (${meta.label}): ${ow.pendingEncounter.title}`,
        ow.pendingEncounter.friendly ? 'gold' : 'warn'
      );
      this.emit();
      return false;
    }

    this.emit();
    return true;
  }

  public resolveOverworldEncounter(
    choice: 'fight' | 'evade' | 'bribe' | 'friendly_accept' | 'dismiss'
  ): void {
    const ow = this.getOverworldState();
    const enc = ow.pendingEncounter;
    if (!enc) return;

    if (choice === 'dismiss') {
      ow.pendingEncounter = null;
      this.addLog(`Parted ways peacefully with ${enc.title}.`, 'normal');
      this.emit();
      return;
    }

    if (choice === 'friendly_accept' && enc.friendly) {
      ow.pendingEncounter = null;
      if (enc.friendlyKind === 'pilgrims') {
        for (const m of this.getLivingParty()) {
          m.hp = Math.min(m.maxHp, m.hp + rollDie(6) + 2);
          m.poisoned = false;
        }
        sfx.play('heal');
        this.addLog('Pilgrims of the Dawn tend your band (+1d6+2 HP & poison cured)!', 'good');
      } else if (enc.friendlyKind === 'elven_wardens') {
        this.state.supplies.rations += 3;
        const found = this.revealAroundHex(ow.partyHex.q, ow.partyHex.r, 3);
        sfx.play('quest');
        this.addLog(
          `Elven Wardens gift +3 Rations and chart a 3-hex radius!${found.length > 0 ? ` Marked ${found.length} hidden ruin(s)!` : ''}`,
          'gold'
        );
      } else if (enc.friendlyKind === 'smuggler_skiff') {
        if (!this.spendDungeonGold(10)) {
          this.addLog('Need 10 GP to trade with the Smuggler’s Skiff.', 'warn');
        } else {
          this.state.supplies.oilFlasks += 2;
          this.state.supplies.rations += 3;
          sfx.play('chest');
          this.addLog('Traded 10 GP with the River Smugglers for +2 Oil Flasks & +3 Rations!', 'good');
        }
      } else {
        if (!this.spendDungeonGold(8)) {
          this.addLog('Need 8 GP to buy trail supplies from the Peddler.', 'warn');
        } else {
          this.state.supplies.torches += 2;
          this.state.supplies.rations += 3;
          sfx.play('chest');
          this.addLog('Bought +2 Torches & +3 Rations from the Wandering Peddler (8 GP)!', 'good');
        }
      }
      this.emit();
      return;
    }

    if (choice === 'bribe' && enc.bribeGp) {
      if (!this.spendDungeonGold(enc.bribeGp)) {
        this.addLog(`Need ${enc.bribeGp} GP to pay off ${enc.title}!`, 'warn');
        this.emit();
        return;
      }
      ow.pendingEncounter = null;
      if (enc.poiId && !ow.visitedPois.includes(enc.poiId)) {
        ow.visitedPois.push(enc.poiId);
      }
      sfx.play('chest');
      this.addLog(`Paid ${enc.bribeGp} GP tribute — ${enc.title} let your band pass unharmed.`, 'warn');
      this.emit();
      return;
    }

    if (choice === 'evade') {
      const living = this.getLivingHeroes();
      const hasThief = living.some((h) => h.heroClass === 'thief');
      const hasElfHalfling = living.some((h) => h.heroClass === 'elf' || h.heroClass === 'halfling');
      const evadeChance = Math.min(
        0.92,
        (enc.isCaravanAmbush ? 0.25 : 0.5) + (hasThief ? 0.22 : 0) + (hasElfHalfling ? 0.12 : 0)
      );
      if (Math.random() < evadeChance) {
        ow.pendingEncounter = null;
        sfx.play('step');
        this.addLog(
          `EVADED! Your scouts slip cleanly past ${enc.title} (${Math.round(evadeChance * 100)}% odds)!`,
          'good'
        );
        this.emit();
        return;
      }
      this.addLog(`EVASION FAILED! ${enc.title} spots your band and charges — draw steel!`, 'danger');
    }

    // Launch real tactical wilderness skirmish battlemap!
    ow.pendingEncounter = null;
    const floor = buildWildernessSkirmishFloor(
      enc,
      hashSeed(this.state.world.seed, `skirmish:${this.state.world.day}:${ow.partyHex.q}:${ow.partyHex.r}:${Date.now()}`)
    );
    ow.activeSkirmish = {
      returnQ: ow.partyHex.q,
      returnR: ow.partyHex.r,
      title: enc.title,
      terrain: enc.terrain,
      rewardGp: enc.rewardGp ?? 45,
      poiId: enc.poiId,
      isCaravanAmbush: enc.isCaravanAmbush,
      floor,
    };
    this.state.world.currentLocation = { kind: 'dungeon', dungeonId: '__wilderness__', depth: 1 };
    this.deployPartyNear(floor, floor.stairsUp.x, floor.stairsUp.y);
    this.recomputeVisibility();
    const firstFoe = floor.monsters.find((m) => m.alive);
    if (firstFoe) {
      this.engageMonster(firstFoe);
    }
    this.addLog(`TACTICAL SKIRMISH: ${enc.title} (${TERRAIN_META[enc.terrain].label})!`, 'danger');
    this.emit();
  }

  public returnToOverworldFromSkirmish(): void {
    const ow = this.getOverworldState();
    const sk = ow.activeSkirmish;
    if (!sk) return;

    this.resetCombatState();
    const foesLeft = sk.floor.monsters.filter((m) => m.alive && m.disposition !== 'surrendered').length;
    if (foesLeft === 0) {
      const heroes = this.getLivingHeroes();
      const xpPool = this.state.delveMonsterXp + this.state.carriedGp;
      if (this.state.carriedGp > 0) {
        this.state.treasuryGp += this.state.carriedGp;
        this.state.carriedGp = 0;
      }
      this.state.delveMonsterXp = 0;
      if (xpPool > 0 && heroes.length > 0) {
        const xpEach = Math.max(1, Math.floor(xpPool / heroes.length));
        for (const h of heroes) {
          h.xp += Math.max(1, Math.round(xpEach * getPrimeReqXpMultiplier(h)));
        }
        this.addLog(`Skirmish Spoils Tallied: +${xpEach} XP per hero & loot secured!`, 'gold');
      }
      if (sk.poiId && !ow.visitedPois.includes(sk.poiId)) {
        ow.visitedPois.push(sk.poiId);
        const poi = OVERWORLD_POIS.find((p) => p.id === sk.poiId);
        if (poi?.relatedDungeonId && this.state.world.dungeons[poi.relatedDungeonId]) {
          const d = this.state.world.dungeons[poi.relatedDungeonId];
          d.threat = Math.max(0, (d.threat ?? 0) - 15);
          this.addLog(`${poi.name} cleared! ${d.name} Threat dropped by -15%!`, 'gold');
        }
        if (poi?.kind === 'sea_smuggler_atoll') {
          this.state.treasuryGp += 280;
          this.state.supplies.oilFlasks += 3;
          this.state.supplies.rations += 2;
          this.state.pack.push({
            id: makeId('scroll'),
            category: 'scroll',
            templateId: 'scroll_fireball',
            name: 'Corsair Scroll of Fireball',
            identified: true,
            weightCn: 5,
            valueGp: 330,
            spellId: 'fireball',
          });
          sfx.play('levelup');
          this.adjustReputation('merchants', 12, 'Cleared Sea of Dread pirates');
          this.addLog(
            'SMUGGLER’S ATOLL CLEARED!! Plundered +280 GP, +3 Oil Flasks, +2 Rations & Corsair Scroll of Fireball!',
            'gold'
          );
        } else if (poi?.kind === 'sea_coral_vault') {
          this.state.treasuryGp += 420;
          const relicId = this.state.pack.some((i) => i.namedId === 'ring_prot_1') ? 'frostbrand_2' : 'ring_prot_1';
          const relic = instantiateNamedItem(relicId);
          if (relic) {
            relic.identified = true;
            this.state.pack.push(relic);
          }
          sfx.play('levelup');
          this.adjustReputation('sylvan_elves', 12, 'Reclaimed Sea-Elf Coral Vault');
          this.addLog(
            `SUNKEN CORAL VAULT CLAIMED!! Recovered +420 GP${relic ? ` & ${relic.name}` : ''}!`,
            'gold'
          );
        }
      }
      if (sk.roamerId) {
        const rm = (ow.roamers ?? []).find((r) => r.id === sk.roamerId);
        if (rm && !rm.resolved) {
          rm.resolved = true;
          const rawPay = rm.rewardGp ?? sk.rewardGp ?? 150;
          const guidoBonus =
            rm.targetTownId === 'guidos_fort' ||
            hexDistance(rm.q, rm.r, TOWN_HEXES.guidos_fort.q, TOWN_HEXES.guidos_fort.r) <= 5
              ? getTownEconomy('guidos_fort').bountyMult ?? 1.0
              : 1.0;
          const pay = Math.round(rawPay * getCrownRewardMultiplier(this.getReputation('crown')) * guidoBonus);
          this.state.treasuryGp += pay;
          sfx.play('levelup');
          if (rm.kind === 'raider_warband' && rm.targetTownId) {
            const d = Object.values(this.state.world.dungeons).find(
              (dg) => dg.connectedTownId === rm.targetTownId && !dg.bossDefeated
            );
            if (d) d.threat = Math.max(0, Math.round(((d.threat ?? 0) - 15) * 10) / 10);
            this.refreshThreatWorldEvents();
            this.addLog(
              `WAR-BAND INTERCEPTED! ${rm.name} crushed — collected +${pay} GP Militia bounty & pushed regional Threat back!`,
              'gold'
            );
            this.adjustReputation('merchants', 10, 'Trade road secured');
            this.adjustReputation('crown', 8);
            this.recordChronicle(
              'world',
              `Raider War-Band Crushed: ${rm.name}`,
              `The ${rm.name} was intercepted on the open road before reaching settlement walls, earning a +${pay} GP militia bounty.`
            );
          } else {
            this.addLog(`BOUNTY CLAIMED! ${rm.name} slain — Watch pays +${pay} GP trophy reward!`, 'gold');
            this.adjustReputation('rangers', 10, 'Monster bounty hunted');
            this.adjustReputation('crown', 6);
          }
          if (Math.random() < 0.35) {
            this.grantNextTreasureMap(rm.name);
          }
        }
      }
    } else {
      this.addLog('Broke off from the wilderness skirmish back onto the Borderlands trail.', 'warn');
    }

    ow.partyHex = { q: sk.returnQ, r: sk.returnR };
    ow.activeSkirmish = null;
    this.state.world.currentLocation = { kind: 'overworld', q: sk.returnQ, r: sk.returnR };
    this.emit();
  }

  public interactOverworldRoamer(roamerId?: string): void {
    const ow = this.getOverworldState();
    const rm = roamerId
      ? (ow.roamers ?? []).find((r) => r.id === roamerId && !r.resolved)
      : (ow.roamers ?? []).find((r) => !r.resolved && r.q === ow.partyHex.q && r.r === ow.partyHex.r);
    if (!rm) return;
    if (rm.q !== ow.partyHex.q || rm.r !== ow.partyHex.r) {
      this.setOverworldAutoPath(rm.q, rm.r);
      return;
    }

    if (rm.kind === 'tinker_wagon') {
      const spId = rm.offerSpellId ?? 'web';
      const spDef = SPELLS[spId];
      const cost = rm.offerCostGp ?? 85;
      const avail = this.state.treasuryGp + (this.state.bankedGp ?? 0);
      if (spDef && avail >= cost && this.spendTownGold(cost)) {
        const scrollItem: InventoryItem = {
          id: makeId('scroll'),
          category: 'scroll',
          templateId: `scroll_${spId}`,
          name: `Scroll of ${spDef.name}`,
          identified: true,
          weightCn: 5,
          valueGp: 90 * spDef.level,
          spellId: spId,
        };
        this.state.pack.push(scrollItem);
        this.state.supplies.rations += 3;
        rm.resolved = true;
        sfx.play('chest');
        this.addLog(
          `Wandering Tinker trade (${cost} GP): Bought Scroll of ${spDef.name} (added to Pack — cast or copy to Spellbook!) + 3 bonus Rations!`,
          'magic'
        );
        this.onLootAcquired?.({
          kind: 'chest',
          title: 'Wandering Tinker Bargain!',
          subtitle: rm.name,
          supplies: ['3 Bonus Trail Rations'],
          items: [scrollItem],
        });
      } else {
        this.state.supplies.rations += 2;
        rm.resolved = true;
        sfx.play('chest');
        this.addLog(
          `The Wandering Tinker couldn’t make a scroll sale (needed ${cost} GP for ${spDef?.name ?? 'Scroll'}), but shared 2 Trail Rations and road news before rolling on!`,
          'gold'
        );
      }
      this.emit();
      return;
    }

    if (rm.kind === 'rival_party') {
      rm.resolved = true;
      this.state.supplies.torches += 2;
      this.state.supplies.rations += 2;
      // Reveal an undiscovered outdoor dungeon hex on the Overworld Atlas!
      const hiddenId = Object.keys(DUNGEON_HEXES).find((did) => !ow.discoveredDungeons.includes(did));
      let revealMsg = '';
      if (hiddenId && DUNGEON_HEXES[hiddenId]) {
        ow.discoveredDungeons.push(hiddenId);
        const dh = DUNGEON_HEXES[hiddenId];
        if (!ow.exploredHexes.includes(hexKey(dh.q, dh.r))) {
          ow.exploredHexes.push(hexKey(dh.q, dh.r));
        }
        const dName = this.state.world.dungeons[hiddenId]?.name ?? hiddenId;
        revealMsg = ` They marked ${dName} (${dh.q},${dh.r}) on your Atlas!`;
      }
      sfx.play('levelup');
      this.addLog(
        `Shared a trail fire with ${rm.name}: swapped dungeon lore (+2 Torches, +2 Rations)!${revealMsg}`,
        'gold'
      );
      this.emit();
      return;
    }

    // Raider War-Band or Dynamic Monster Bounty -> launch tactical wilderness skirmish!
    const terrain = getHexTerrain(rm.q, rm.r);
    const seed = hashSeed(this.state.world.seed, `roamer_skirmish:${rm.id}:${this.state.world.day}`);
    const floor = buildWildernessSkirmishFloor(
      {
        id: makeId('enc'),
        title: rm.name,
        description: rm.description,
        terrain,
        friendly: false,
        monsters: [{ kind: rm.monsterKind ?? 'troll', count: rm.monsterCount ?? 1, name: rm.name }],
        rewardGp: rm.rewardGp ?? 180,
      },
      seed
    );
    ow.activeSkirmish = {
      returnQ: rm.q,
      returnR: rm.r,
      title: rm.name,
      terrain,
      rewardGp: rm.rewardGp ?? 180,
      roamerId: rm.id,
      roamerKind: rm.kind,
      floor,
    };
    this.state.world.currentLocation = { kind: 'dungeon', dungeonId: '__wilderness__', depth: 1 };
    this.deployPartyNear(floor, floor.stairsUp.x, floor.stairsUp.y);
    this.recomputeVisibility();
    this.checkForCombatTrigger();
    this.addLog(`ENGAGED ${rm.name.toUpperCase()}! Defeat the foes and step onto the Trail Exit [E] to claim your bounty!`, 'danger');
    this.emit();
  }

  public interactOverworldPoi(): void {
    const ow = this.getOverworldState();
    const poi = findPoiAtHex(ow.partyHex.q, ow.partyHex.r);
    if (!poi) return;
    if (ow.visitedPois.includes(poi.id)) {
      this.addLog(`${poi.name} has already been explored.`, 'normal');
      this.emit();
      return;
    }

    if (
      poi.kind === 'bandit_toll' ||
      poi.kind === 'orc_raider_camp' ||
      poi.kind === 'sea_smuggler_atoll' ||
      poi.kind === 'sea_coral_vault'
    ) {
      ow.pendingEncounter = {
        id: makeId('enc'),
        title: poi.name,
        description: poi.description,
        terrain: getHexTerrain(poi.q, poi.r),
        friendly: false,
        monsters:
          poi.kind === 'bandit_toll'
            ? [{ kind: 'bandit', count: 3, name: 'Red-Sash Cutthroat' }, { kind: 'goblin_archer', count: 2, name: 'Bridge Bowman' }]
            : poi.kind === 'orc_raider_camp'
              ? [{ kind: 'orc', count: 3, name: 'Iron-Tusk Raider' }, { kind: 'ogre', count: 1, name: 'Camp Brute' }]
              : poi.kind === 'sea_smuggler_atoll'
                ? [{ kind: 'bandit', count: 4, name: 'Dread-Sea Corsair' }, { kind: 'berserker', count: 1, name: 'Atoll Quartermaster' }]
                : [{ kind: 'lizard_man', count: 4, name: 'Coral Reef Warden' }, { kind: 'water_weird', count: 1, name: 'Tide-Shaper' }],
        bribeGp: poi.kind === 'bandit_toll' ? 25 : undefined,
        rewardGp:
          poi.kind === 'sea_coral_vault'
            ? 420
            : poi.kind === 'sea_smuggler_atoll'
              ? 280
              : poi.kind === 'bandit_toll'
                ? 95
                : 150,
        poiId: poi.id,
      };
      this.emit();
      return;
    }

    ow.visitedPois.push(poi.id);
    this.recordCodexLore({
      id: `poi_${poi.id}`,
      category: 'landmark',
      title: poi.name,
      body: poi.description,
      locationLabel: `${TERRAIN_META[getHexTerrain(poi.q, poi.r)].label} (${poi.q},${poi.r})`,
    });
    if (poi.kind === 'wayfarer_shrine') {
      const paidOffering = this.spendDungeonGold(10);
      let totalHealed = 0;
      let purgedCount = 0;
      for (const m of this.getLivingParty()) {
        totalHealed += Math.max(0, m.maxHp - m.hp);
        m.hp = m.maxHp;
        if (m.poisoned) {
          m.poisoned = false;
          purgedCount += 1;
        }
      }
      sfx.play('heal');
      this.addLog(`${poi.name}: Gentle shrine light fully heals wounds & purges poison!`, 'good');
      const effects: string[] = [
        totalHealed > 0 ? `Restored +${totalHealed} total HP (Party at Full Health)` : 'All party members blessed at Full Health',
        purgedCount > 0 ? `Purged Poison from ${purgedCount} adventurer(s)` : 'Wards against poison & fatigue',
      ];
      if (paidOffering) effects.push('Left a 10 GP wayfarer’s offering');
      this.onDiscoveryModal?.({
        icon: '⛩️',
        eyebrow: 'WILDERNESS LANDMARK INVESTIGATED',
        title: poi.name,
        body: `${poi.description} Warm golden light washes over your band from the moss-draped altar, knitting wounds and lifting every trace of venom.`,
        effects,
        tone: 'good',
      });
    } else if (poi.kind === 'abandoned_wagon' || poi.kind === 'river_ferry' || poi.kind === 'sunken_wreck') {
      const gp = poi.kind === 'sunken_wreck' ? 140 : poi.kind === 'river_ferry' ? 65 : 55;
      this.state.treasuryGp += gp;
      this.state.supplies.rations += 3;
      this.state.supplies.oilFlasks += 1;
      if (poi.kind === 'sunken_wreck') {
        this.state.pack.push({
          id: makeId('item'),
          category: 'potion',
          templateId: 'potion_healing',
          name: 'Potion of Healing',
          identified: true,
          weightCn: 10,
          valueGp: 50,
          potionEffect: 'heal',
        });
      }
      sfx.play('chest');
      this.addLog(
        `${poi.name}: Salvaged +${gp} GP, +3 Rations & +1 Oil Flask${poi.kind === 'sunken_wreck' ? ' + Potion of Healing' : ''}!`,
        'gold'
      );
      const effects = [`+${gp} GP salvaged`, '+3 Iron Rations', '+1 Oil Flask'];
      if (poi.kind === 'sunken_wreck') effects.push('+1 Potion of Healing (added to Pack)');
      this.onDiscoveryModal?.({
        icon: poi.kind === 'sunken_wreck' ? '⚓' : '📦',
        eyebrow: 'WILDERNESS SALVAGE DISCOVERED',
        title: poi.name,
        body: `${poi.description} Picking carefully through the weathered planks and crates turns up intact coin pouches and usable expedition supplies.`,
        effects,
        tone: 'gold',
      });
    } else if (poi.kind === 'hermit_hut' || poi.kind === 'ruined_watchtower') {
      const found = this.revealAroundHex(poi.q, poi.r, 3);
      if (poi.relatedDungeonId && !ow.discoveredDungeons.includes(poi.relatedDungeonId)) {
        ow.discoveredDungeons.push(poi.relatedDungeonId);
        const pos = DUNGEON_HEXES[poi.relatedDungeonId];
        if (pos) this.revealAroundHex(pos.q, pos.r, 0);
        found.push(poi.relatedDungeonId);
      }
      sfx.play('quest');
      const foundNames = [...new Set(found)].map((id) => this.state.world.dungeons[id]?.name ?? id);
      this.addLog(
        `${poi.name}: Charted a sweeping 3-hex horizon!${foundNames.length > 0 ? ` Marked ${foundNames.join(', ')} on your atlas!` : ''}`,
        'gold'
      );
      const effects = ['Charted a sweeping 3-hex radius on your Overworld Atlas'];
      if (foundNames.length > 0) {
        effects.push(`Revealed Ruins: ${foundNames.join(', ')}`);
      }
      this.onDiscoveryModal?.({
        icon: poi.kind === 'ruined_watchtower' ? '🗼' : '🧭',
        eyebrow: 'OVERWORLD SCOUTING REPORT',
        title: poi.name,
        body: `${poi.description} From this vantage point—and with rough charcoal sketches of the surrounding ridges—your company charts the nearby Borderlands.`,
        effects,
        tone: 'gold',
      });
    } else if (poi.kind === 'standing_stones') {
      let restoredSlots = 0;
      for (const m of this.getLivingHeroes()) {
        const missing = Math.max(0, m.spellsMemorized.length - m.spellsRemaining.length);
        restoredSlots += missing;
        m.spellsRemaining = [...m.spellsMemorized];
      }
      sfx.play('magic');
      this.addLog(`${poi.name}: Ancient ley energy restores all expended spell slots!`, 'magic');
      this.onDiscoveryModal?.({
        icon: '🗿',
        eyebrow: 'ANCIENT LEY-LINE NEXUS',
        title: poi.name,
        body: `${poi.description} Silver-blue ley energy hums through the weathered monoliths, refilling your spellcasters’ minds with crisp arcane and divine power.`,
        effects: [
          restoredSlots > 0
            ? `Restored ${restoredSlots} expended spell slot(s) across the party`
            : 'All memorized spell slots are fully charged',
        ],
        tone: 'magic',
      });
    } else if (poi.kind === 'sea_wyrm_wreck') {
      this.state.treasuryGp += 320;
      const scale = instantiateNamedItem('trophy_dragon_scale');
      if (scale) this.state.pack.push(scale);
      this.state.pack.push({
        id: makeId('scroll'),
        category: 'scroll',
        templateId: 'scroll_lightning-bolt',
        name: 'Sea-Wyrm Scroll of Lightning Bolt',
        identified: true,
        weightCn: 5,
        valueGp: 330,
        spellId: 'lightning-bolt',
      });
      sfx.play('levelup');
      this.addLog(
        'WRECK OF THE "SEA-WYRM" SALVAGED!! Hauls up +320 GP, a Wyrmscale Plate Trophy (forge Dragonscale gear!) & Scroll of Lightning Bolt!',
        'gold'
      );
      this.onDiscoveryModal?.({
        icon: '🏴‍☠️',
        eyebrow: 'SEA OF DREAD SHIPWRECK SALVAGED',
        title: poi.name,
        body: `${poi.description} Grappling hooks haul a waterlogged captain’s coffer and gleaming wyrmscale relics out of the shattered hull!`,
        effects: [
          '+320 GP recovered',
          'Wyrmscale Plate Trophy (forge Dragonscale gear at the Smithy!)',
          'Sea-Wyrm Scroll of Lightning Bolt',
        ],
        tone: 'gold',
      });
    } else if (poi.kind === 'sea_storm_beacon') {
      for (let q = 0; q < 22; q++) {
        for (let r = 13; r <= 15; r++) {
          const k = hexKey(q, r);
          if (!ow.exploredHexes.includes(k)) ow.exploredHexes.push(k);
        }
      }
      this.state.treasuryGp += 150;
      sfx.play('levelup');
      this.addLog(
        'STORM-BEACON LIGHTHOUSE RELIT!! Blazing beacon charts ALL southern coast & Sea of Dread islands — Harbor pays +150 GP!',
        'gold'
      );
      this.adjustReputation('merchants', 15, 'Relit Storm-Beacon Lighthouse');
      this.adjustReputation('crown', 10);
      this.onDiscoveryModal?.({
        icon: '🚨',
        eyebrow: 'SEA OF DREAD BEACON RELIT',
        title: poi.name,
        body: `${poi.description} Your company kindles the great oil brazier atop the stone tower, sweeping golden light across every shoal and hidden isle of the southern sea!`,
        effects: [
          'Charted the entire southern coast & Sea of Dread',
          '+150 GP Harbor Guild reward',
          '+15 Merchant Guild & +10 Crown Reputation',
        ],
        tone: 'gold',
      });
    } else if (poi.kind === 'desert_oasis' || poi.kind === 'elven_glade' || poi.kind === 'hot_springs') {
      for (const m of this.getLivingParty()) {
        m.hp = m.maxHp;
        m.poisoned = false;
      }
      this.state.supplies.rations += 4;
      let revealedName = '';
      if (poi.relatedDungeonId && !ow.discoveredDungeons.includes(poi.relatedDungeonId)) {
        ow.discoveredDungeons.push(poi.relatedDungeonId);
        const pos = DUNGEON_HEXES[poi.relatedDungeonId];
        if (pos) this.revealAroundHex(pos.q, pos.r, 0);
        revealedName = this.state.world.dungeons[poi.relatedDungeonId]?.name ?? poi.relatedDungeonId;
      }
      let gatheredRelicName = '';
      if (poi.questRelicItemId) {
        const alreadyHave = this.state.pack.some((i) => i.templateId === poi.questRelicItemId);
        if (!alreadyHave) {
          const relic = instantiateNamedItem(poi.questRelicItemId);
          if (relic) {
            relic.identified = true;
            this.state.pack.push(relic);
            gatheredRelicName = relic.name;
            this.syncAllActiveQuests();
          }
        }
      }
      sfx.play('heal');
      this.addLog(
        `${poi.name}: Restored full HP & gathered +4 fresh Rations${gatheredRelicName ? ` + ${gatheredRelicName}` : ''}!`,
        gatheredRelicName ? 'gold' : 'good'
      );
      const effects = ['Party restored to Full HP & Poison purged', '+4 Fresh Rations gathered'];
      if (gatheredRelicName) effects.push(`Gathered Quest Item: ${gatheredRelicName}`);
      if (revealedName) effects.push(`Discovered nearby Ruin: ${revealedName}`);
      this.onDiscoveryModal?.({
        icon: poi.kind === 'desert_oasis' ? '🌴' : poi.kind === 'hot_springs' ? '♨️' : '🌿',
        eyebrow: 'WILDERNESS SANCTUARY',
        title: poi.name,
        body: `${poi.description} Your band pauses to drink deeply, bind every wound, and pack fresh provisions for the trail ahead.`,
        effects,
        tone: 'good',
      });
    }
    this.emit();
  }

  public promoteHirelingToHero(memberId: string, heroClass: HeroClass): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    if (this.getLivingHeroes().length >= 4) {
      this.addLog('Your band already has 4 living Heroes — dismiss or lose a hero slot before promoting a retainer!', 'warn');
      this.emit();
      return;
    }
    const idx = this.state.party.findIndex((m) => m.id === memberId && m.alive && m.kind === 'hireling');
    if (idx === -1) return;
    const retainer = this.state.party[idx];
    if ((retainer.delvesSurvived ?? 0) < 3) {
      this.addLog(`${retainer.name} needs 3 survived delves (${retainer.delvesSurvived ?? 0}/3) before earning Hero status!`, 'warn');
      this.emit();
      return;
    }
    const rng = new SeededRng(hashSeed(this.state.world.seed, `promote:${retainer.id}:${heroClass}:${this.state.world.day}`));
    const promoted = createHero(heroClass, rng, retainer.name, true);
    promoted.id = retainer.id;
    promoted.x = retainer.x;
    promoted.y = retainer.y;
    promoted.epithet = retainer.epithet ?? 'the Steadfast';
    promoted.scars = retainer.scars ? [...retainer.scars] : [];
    promoted.delvesSurvived = retainer.delvesSurvived;
    promoted.morale = Math.min(12, Math.max(10, retainer.morale + 1));
    const promotedOrig = getPromotedRetainerBackstory();
    if (promotedOrig) {
      promoted.backstoryId = promotedOrig.id;
    }
    promoted.bio = `Rose from faithful retainer to Level 1 ${CLASS_META[heroClass].label} after surviving ${retainer.delvesSurvived ?? 3} deadly delves beside the band.`;
    const promotedBond = pickDefaultBondForClass(heroClass, rng.int(0, 9999));
    promoted.bondId = promotedBond.id;
    promoted.bondProgress = 0;
    promoted.bondFulfilled = false;
    promoted.chronicle = [
      {
        day: this.state.world.day,
        text: `Promoted from Retainer to Level 1 ${CLASS_META[heroClass].label} after ${retainer.delvesSurvived ?? 3} delves — sworn to ${promotedBond.title}.`,
      },
    ];
    this.state.party[idx] = promoted;
    sfx.play('levelup');
    this.addLog(
      `RETAINER PROMOTED!! Loyal veteran ${promoted.name} ${promoted.epithet} takes up arms as a Level 1 ${CLASS_META[heroClass].label} (HP ${promoted.maxHp}, Morale ${promoted.morale})!`,
      'gold'
    );
    this.recordChronicle(
      'hero',
      `Retainer ${promoted.name} Elevated to Hero`,
      `After surviving ${promoted.delvesSurvived ?? 3} deadly delves, ${promoted.name} ${promoted.epithet} swore the adventurer’s oath as a ${CLASS_META[heroClass].label}.`
    );
    this.emit();
  }

  public overworldCamp(
    meal: 'standard' | 'stew' | 'ale_feast' = 'standard',
    watchMemberId?: string
  ): void {
    const ow = this.getOverworldState();
    const living = this.getLivingHeroes();
    const need = living.length;
    if (need === 0) return;

    const heartyHave = this.state.supplies.heartyRations ?? 0;
    const aleHave = this.state.supplies.campfireAleCharges ?? 0;
    let standardUsedHearty = false;

    if (meal === 'ale_feast') {
      if (aleHave < 1 || heartyHave + this.state.supplies.rations < need) {
        this.addLog(`Need 1 Campfire Ale & ${need} Rations for a Spiced Ale Feast!`, 'warn');
        this.emit();
        return;
      }
      this.state.supplies.campfireAleCharges = aleHave - 1;
      if (this.state.supplies.rations >= need) {
        this.state.supplies.rations -= need;
      } else {
        const fromStd = this.state.supplies.rations;
        this.state.supplies.rations = 0;
        this.state.supplies.heartyRations = heartyHave - (need - fromStd);
      }
    } else if (meal === 'stew') {
      if (heartyHave >= need) {
        this.state.supplies.heartyRations = heartyHave - need;
      } else if (this.state.supplies.rations >= need * 2) {
        this.state.supplies.rations -= need * 2;
      } else {
        this.addLog(`Need ${need} Hearty Rations (or ${need * 2} Standard Rations) to cook Hearty Camp Stew!`, 'warn');
        this.emit();
        return;
      }
    } else {
      if (this.state.supplies.rations + heartyHave < need) {
        this.addLog(`Need ${need} Rations to camp in the wilds — Forage first!`, 'warn');
        this.emit();
        return;
      }
      if (this.state.supplies.rations >= need) {
        this.state.supplies.rations -= need;
      } else if (heartyHave >= need) {
        this.state.supplies.heartyRations = heartyHave - need;
        standardUsedHearty = true;
      } else {
        const fromStd = this.state.supplies.rations;
        this.state.supplies.rations = 0;
        this.state.supplies.heartyRations = heartyHave - (need - fromStd);
      }
    }

    this.advanceWorldDay();
    ow.starvationDays = 0;
    const watchHero = living.find((h) => h.id === watchMemberId) ?? living[0];
    const watchCls = watchHero?.heroClass;

    const hasWagonShelter = Boolean(
      this.state.cart?.attached && CART_TIER_META[this.state.cart.tier].shelterBonus
    );
    const hasHerbalist = this.hasPartyBackstoryPerk('camp_herbalist');
    let totalHealed = 0;
    for (const m of this.getLivingParty()) {
      let heal =
        meal === 'stew'
          ? rollDie(6) + 2
          : meal === 'ale_feast' || standardUsedHearty
            ? rollDie(6) + 1
            : rollDie(4);
      if (hasWagonShelter) heal += 1;
      if (hasHerbalist) heal += 1;
      if (watchCls === 'cleric') {
        heal += 2;
        m.poisoned = false;
        m.diseased = false;
      } else if (watchCls === 'fighter' || watchCls === 'dwarf') {
        heal += 1;
      }
      if (meal === 'stew' || standardUsedHearty) m.poisoned = false;
      if (meal === 'ale_feast') {
        if (m.kind === 'hireling') m.morale = Math.min(12, m.morale + 2);
        if (m.kind === 'hero') m.blessedDelve = true;
      }
      const before = m.hp;
      m.hp = Math.min(m.maxHp, m.hp + heal);
      totalHealed += Math.max(0, m.hp - before);
      m.spellsRemaining = [...m.spellsMemorized];
    }

    if (meal === 'stew') {
      this.setWorldFlag('camp_warm_until_day', this.state.world.day + 2);
    }

    let watchNote = '';
    if (watchHero) {
      if (watchCls === 'cleric') {
        watchNote = ` ${watchHero.name}’s Dawn Vigil grants +2 extra HP & purges ailments!`;
      } else if (watchCls === 'magic-user') {
        const lv1Spells = watchHero.spellbook.filter((sp) => (SPELLS[sp]?.level ?? 2) === 1);
        const cap = getScrollCaseCapacity(watchHero);
        if (lv1Spells.length > 0 && watchHero.scrolls.length < cap) {
          const picked = lv1Spells[Math.floor(Math.random() * lv1Spells.length)];
          watchHero.scrolls.push(picked);
          watchNote = ` ${watchHero.name} scribed a free Scroll of ${SPELLS[picked].name} by firelight!`;
        } else {
          watchNote = ` ${watchHero.name} studied arcane sigils by the fire.`;
        }
      } else if (watchCls === 'thief' || watchCls === 'elf' || watchCls === 'halfling') {
        watchNote = ` ${watchHero.name}’s keen watch cuts ambush risk sharply!`;
      } else {
        watchNote = ` ${watchHero.name} patrolled the perimeter (+1 extra HP recovery).`;
      }
    }

    sfx.play('heal');
    const stillWounded = this.getLivingParty().some((m) => m.hp < m.maxHp);
    const mealDesc =
      meal === 'stew'
        ? 'Hearty Camp Stew (1d6+2 HP, Poison cured & 2-day Weather Protection!)'
        : meal === 'ale_feast'
          ? 'Spiced Campfire Ale Feast (1d6+1 HP, +2 Morale & +1 ATK/Saves for next battle!)'
          : standardUsedHearty
            ? 'Hearty Trail Rations (1d6+1 HP, Poison cured & spells restored)'
            : 'Standard Trail Rations (1d4 HP & spells restored)';
    const hpNote =
      totalHealed > 0
        ? ` [+${totalHealed} total HP${stillWounded ? ' — rest at a Town Inn for full HP' : ' · Full HP'}]`
        : stillWounded
          ? ' [Rest at a Town Inn for full HP]'
          : '';
    this.addLog(`WILDERNESS CAMP (+1 Day) — ${mealDesc}.${watchNote}${hpNote}`, meal === 'standard' && !standardUsedHearty ? 'good' : 'gold');

    const banter = generateCampfireBanter(this.state.party, {
      weather: this.getWeather(),
      lastFallenName: this.state.fallen[0]?.name,
      isCamp: true,
    });
    if (banter) this.addLog(banter, 'normal');

    const scoutOnWatch = watchCls === 'thief' || watchCls === 'elf' || watchCls === 'halfling';
    const hasHound = this.getLivingHirelings().some((h) => h.hirelingRole === 'warhound');
    const hasCaravanGuard = this.hasPartyBackstoryPerk('watch_vigilance');
    const t = getHexTerrain(ow.partyHex.q, ow.partyHex.r);
    let campAmbushChance = scoutOnWatch ? 0.06 : 0.16;
    if (hasCaravanGuard) campAmbushChance = Math.max(0.02, campAmbushChance - 0.1);
    if (hasHound) campAmbushChance *= 0.5;
    if (hasWagonShelter) {
      campAmbushChance *= 0.5;
      this.addLog(
        'IRONBOUND WAGON SHELTER: Canvas roof shields the band from the elements (+1 extra HP & 50% lower ambush risk)!',
        'good'
      );
    }
    if (!findTownAtHex(ow.partyHex.q, ow.partyHex.r) && Math.random() < campAmbushChance) {
      const avgLv = living.reduce((s, h) => s + h.level, 0) / Math.max(1, living.length);
      ow.pendingEncounter = rollWildernessEncounter(
        t,
        avgLv,
        hashSeed(this.state.world.seed, `camp:${this.state.world.day}:${Date.now()}`),
        false
      );
      if (ow.pendingEncounter.friendly) ow.pendingEncounter = null;
      else {
        sfx.play('alarm');
        this.addLog(`NIGHT WATCH ALARM! ${ow.pendingEncounter.title} creeps toward your fire!`, 'danger');
      }
    }
    this.emit();
  }

  public overworldForage(): void {
    const ow = this.getOverworldState();
    const t = getHexTerrain(ow.partyHex.q, ow.partyHex.r);
    if (t === 'desert' || t === 'deep_sea') {
      this.addLog(`Nothing to forage in the barren ${TERRAIN_META[t].label}!`, 'warn');
      this.emit();
      return;
    }
    ow.dayProgress = (ow.dayProgress ?? 0) + 0.5;
    if (ow.dayProgress >= 1.0) {
      ow.dayProgress -= 1.0;
      this.advanceWorldDay();
    }
    const bonus = this.getLivingHeroes().some((h) => h.heroClass === 'elf' || h.heroClass === 'halfling') ? 2 : 0;
    const rangerBonus = getRangerForageBonus(this.getReputation('rangers'));
    const poacherBonus = this.hasPartyBackstoryPerk('forage_bonus') ? 1 : 0;
    const found = rollDie(4) + 1 + bonus + rangerBonus + poacherBonus;
    this.state.supplies.rations += found;
    if ((ow.starvationDays ?? 0) > 0 && found > 0) {
      ow.starvationDays = 0;
    }
    sfx.play('quest');
    this.addLog(
      `Foraged & hunted in the ${TERRAIN_META[t].label} (0.5d): gathered +${found} Rations${bonus > 0 ? ' (Elf/Halfling woodcraft!)' : ''}${poacherBonus > 0 ? ' (+1 Poacher)' : ''}${rangerBonus > 0 ? ` (+${rangerBonus} Rangers’ Lodge)` : ''}!`,
      'good'
    );
    this.emit();
  }

  public buyOverworldBoat(): void {
    const ow = this.getOverworldState();
    if (ow.hasBoat) {
      this.addLog('Your band already owns a sturdy River Skiff & Coastal Sloop!', 'normal');
      this.emit();
      return;
    }
    const cost = this.getEffectivePrice(180);
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to purchase a River Skiff & Coastal Sloop!`, 'warn');
      this.emit();
      return;
    }
    ow.hasBoat = true;
    sfx.play('levelup');
    this.addLog(
      `Purchased a River Skiff (${cost} GP) — sail River Shrill & Bay of Specularum coastal hexes at 2× speed (0.5d/hex)!`,
      'gold'
    );
    this.emit();
  }

  public buyCoastalSloop(): void {
    const ow = this.getOverworldState();
    if (ow.hasSloop) {
      this.addLog('Your band already commands a seaworthy Coastal Sloop!', 'normal');
      this.emit();
      return;
    }
    const cost = this.getEffectivePrice(450);
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to commission a Coastal Sloop at Specularum Harbor!`, 'warn');
      this.emit();
      return;
    }
    ow.hasSloop = true;
    ow.hasBoat = true;
    this.revealAroundHex(10, 15, 3);
    sfx.play('levelup');
    this.addLog(
      `COASTAL SLOOP LAUNCHED (${cost} GP)!! You may now sail into the uncharted Sea of Dread (r=15) to explore 4 hidden sea islands!`,
      'gold'
    );
    this.adjustReputation('merchants', 8, 'Commissioned Specularum Sloop');
    this.recordChronicle(
      'world',
      'Coastal Sloop Launches from Specularum Harbor',
      'A newly rigged sloop weighed anchor into the Sea of Dread, opening the uncharted southern islands to exploration.'
    );
    this.emit();
  }

  public getCaravanContractsForTown(fromTownId: string) {
    return getAvailableCaravanContracts(fromTownId, this.state.world);
  }

  public acceptCaravanContract(toTownId: string): void {
    const ow = this.getOverworldState();
    const fromTownId =
      this.state.world.currentLocation.kind === 'town'
        ? this.state.world.currentLocation.townId
        : findTownAtHex(ow.partyHex.q, ow.partyHex.r);
    if (!fromTownId) return;
    if (ow.activeCaravan) {
      this.addLog('Complete your current Caravan Escort contract first!', 'warn');
      this.emit();
      return;
    }
    const contract = getAvailableCaravanContracts(fromTownId, this.state.world).find(
      (c) => c.toTownId === toTownId
    );
    if (!contract) return;
    ow.activeCaravan = {
      id: makeId('caravan'),
      fromTownId,
      toTownId,
      cargoName: contract.cargoName,
      rewardGp: contract.rewardGp,
      rewardXpEach: contract.rewardXpEach,
      ambushesRemaining: contract.distHexes >= 8 ? 2 : 1,
      startedDay: this.state.world.day,
    };
    sfx.play('quest');
    this.addLog(
      `CARAVAN CONTRACT ACCEPTED: Escort ${contract.cargoName} to ${contract.toTownName} for +${contract.rewardGp} GP & +${contract.rewardXpEach} XP each!`,
      'gold'
    );
    this.enterOverworld(fromTownId);
  }

  // ---------------------------------------------------------------------------
  // Walkable Town & Building Interior Movement, Pathfinding & Interactions
  // ---------------------------------------------------------------------------

  public getCurrentBuildingId(): BuildingId | null {
    const loc = this.state.world.currentLocation;
    if (loc.kind !== 'town') return null;
    return loc.buildingId ?? null;
  }

  public getPlacedInteriorNpcs(buildingId?: BuildingId): PlacedInteriorNpc[] {
    const town = getCurrentTown(this.state);
    const bid = buildingId ?? this.getCurrentBuildingId();
    if (!town || !bid) return [];
    const layout = getBuildingInterior(bid, town.id);
    const npcs = this.getNpcsForBuilding(town.id, bid);
    return placeInteriorNpcs(layout, npcs);
  }

  public enterTownBuilding(buildingId: BuildingId, initialStationId: InteriorStationId | null = null): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const bState = town.buildings[buildingId];
    if (!bState) return;

    this.townAutoPath = [];
    this.townPendingAction = null;

    // Unbuilt plots stay outside in town so the player can commission construction!
    if (bState.level === 0) {
      if (this.getCurrentBuildingId()) {
        this.state.world.currentLocation = { kind: 'town', townId: town.id };
        this.activeInteriorStationId = null;
        this.state.townInteriorPos = undefined;
      }
      this.emit();
      this.onTownPanelAction?.({ kind: 'building', buildingId, stationId: null });
      return;
    }

    // Remember exterior doorstep so exiting drops you right outside this building's door!
    const townLayout = getTownMapLayout(town.id);
    const plot = townLayout.buildings.find((p) => p.buildingId === buildingId);
    if (plot) {
      this.state.townPos = { townId: town.id, x: plot.doorX, y: plot.doorY };
    }

    // N1 Canon: Until High Cleric Abramo is defeated, the Temple of Merikka (#21) is a hostile
    // cult stronghold enterable straight through its tall bronze front doors!
    if (
      town.id === 'orlane' &&
      buildingId === 'temple' &&
      !this.state.world.dungeons.orlane_cult_hq?.bossDefeated
    ) {
      if (this.getCurrentBuildingId()) {
        this.state.world.currentLocation = { kind: 'town', townId: town.id };
        this.activeInteriorStationId = null;
        this.state.townInteriorPos = undefined;
        this.ensureTownPartyPositions(false);
      }
      this.startNpcDialogue('n1_temple_front_door');
      return;
    }

    this.state.world.currentLocation = { kind: 'town', townId: town.id, buildingId };
    this.activeInteriorStationId = initialStationId;
    this.ensureTownPartyPositions(true);
    sfx.play('door');
    this.emit();
    this.onTownPanelAction?.({ kind: 'building', buildingId, stationId: initialStationId });
  }

  public exitTownBuilding(): void {
    const town = getCurrentTown(this.state);
    const prevBid = this.getCurrentBuildingId();
    if (!town || !prevBid) return;

    this.townAutoPath = [];
    this.townPendingAction = null;
    this.activeInteriorStationId = null;
    this.state.townInteriorPos = undefined;
    this.state.world.currentLocation = { kind: 'town', townId: town.id };

    // Place party cleanly outside the building's front door!
    const townLayout = getTownMapLayout(town.id);
    const plot = townLayout.buildings.find((p) => p.buildingId === prevBid);
    if (plot) {
      this.state.townPos = { townId: town.id, x: plot.doorX, y: plot.doorY };
    }
    this.ensureTownPartyPositions(false);
    sfx.play('door');
    this.emit();
    this.onTownPanelAction?.({ kind: 'overview' });
  }

  public selectInteriorStation(stationId: InteriorStationId | null): void {
    const town = getCurrentTown(this.state);
    const bid = this.getCurrentBuildingId();
    if (!town || !bid) return;
    const layout = getBuildingInterior(bid, town.id);
    const st = stationId ? layout.stations.find((s) => s.id === stationId) : undefined;
    if (st?.dungeonPortal) {
      this.activeInteriorStationId = null;
      this.state.townInteriorPos = undefined;
      this.townAutoPath = [];
      this.townPendingAction = null;
      this.onTownPanelAction?.({ kind: 'overview' });
      this.descendToDungeon(st.dungeonPortal.dungeonId, st.dungeonPortal.depth ?? 1);
      return;
    }
    this.activeInteriorStationId = stationId;
    if (stationId) {
      const leader = this.getLeader();
      if (leader && st && (leader.x !== st.standX || leader.y !== st.standY)) {
        const placed = this.getPlacedInteriorNpcs(bid);
        const path = findInteriorPath(layout, placed, leader.x, leader.y, st.standX, st.standY, false);
        if (path && path.length > 0) {
          this.townAutoPath = path;
          this.townPendingAction = null;
        }
      }
    }
    this.emit();
    this.onTownPanelAction?.({ kind: 'building', buildingId: bid, stationId });
  }

  private findTownGateArrivalTile(townId: string): { x: number; y: number } | undefined {
    const town = this.state.world.towns[townId];
    if (!town) return undefined;
    const layout = getTownMapLayout(townId);
    const gateSet = new Set(layout.gateTiles.map((g) => `${g.x},${g.y}`));
    const portalSet = new Set((layout.portals ?? []).map((p) => `${p.x},${p.y}`));
    const midGate = layout.gateTiles[Math.floor(layout.gateTiles.length / 2)] ?? layout.gateTiles[0];
    if (!midGate) return undefined;
    // Pick a clean walkable street tile just inside the town gate (not on a gate or portal tile!)
    for (let dist = 1; dist <= 4; dist++) {
      const candidates = [
        { x: midGate.x, y: midGate.y + dist },
        { x: midGate.x - 1, y: midGate.y + dist },
        { x: midGate.x + 1, y: midGate.y + dist },
        { x: midGate.x, y: midGate.y - dist },
      ];
      for (const c of candidates) {
        const k = `${c.x},${c.y}`;
        if (gateSet.has(k) || portalSet.has(k)) continue;
        if (isTownTileWalkable(layout, town, this.state.world.flags, c.x, c.y)) {
          return c;
        }
      }
    }
    return undefined;
  }

  private findInteriorPortalForDungeon(
    townId: string,
    dungeonId: string
  ): { buildingId: BuildingId; standX: number; standY: number; doorX: number; doorY: number } | null {
    const town = this.state.world.towns[townId];
    if (!town) return null;
    const layout = getTownMapLayout(townId);
    for (const plot of layout.buildings) {
      const bState = town.buildings[plot.buildingId];
      if (!bState || bState.level <= 0) continue;
      const interior = getBuildingInterior(plot.buildingId, townId);
      const st = interior.stations.find((s) => s.dungeonPortal?.dungeonId === dungeonId);
      if (st) {
        return {
          buildingId: plot.buildingId,
          standX: st.standX,
          standY: st.standY,
          doorX: plot.doorX,
          doorY: plot.doorY,
        };
      }
    }
    return null;
  }

  private findTownPortalArrivalTile(
    townId: string,
    dungeonId: string,
    depth?: number
  ): { x: number; y: number } | undefined {
    const town = this.state.world.towns[townId];
    if (!town) return undefined;
    const layout = getTownMapLayout(townId);
    const portals = layout.portals ?? [];
    const match =
      portals.find((p) => p.dungeonId === dungeonId && (depth === undefined || (p.depth ?? 1) === depth)) ??
      portals.find((p) => p.dungeonId === dungeonId);
    if (!match) {
      // Orlane N1 Cult HQ is entered through the Golden Grain Cellar Trapdoor OR the Temple of Merikka front door:
      // emerge cleanly right outside whichever building the party entered from!
      if (townId === 'orlane' && dungeonId === 'orlane_cult_hq') {
        if (
          this.state.townPos?.townId === 'orlane' &&
          isTownTileWalkable(layout, town, this.state.world.flags, this.state.townPos.x, this.state.townPos.y)
        ) {
          return { x: this.state.townPos.x, y: this.state.townPos.y };
        }
        const goldenGrain = layout.buildings.find((b) => b.buildingId === 'cottage_4');
        if (goldenGrain) return { x: goldenGrain.doorX, y: goldenGrain.doorY };
      }
      return undefined;
    }

    const gateSet = new Set(layout.gateTiles.map((g) => `${g.x},${g.y}`));
    const portalSet = new Set(portals.map((p) => `${p.x},${p.y}`));
    const offsets: Array<[number, number]> = [
      [0, 1],
      [0, -1],
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ];
    for (const [ox, oy] of offsets) {
      const nx = match.x + ox;
      const ny = match.y + oy;
      const k = `${nx},${ny}`;
      if (gateSet.has(k) || portalSet.has(k)) continue;
      if (isTownTileWalkable(layout, town, this.state.world.flags, nx, ny)) {
        return { x: nx, y: ny };
      }
    }
    if (isTownTileWalkable(layout, town, this.state.world.flags, match.x, match.y)) {
      return { x: match.x, y: match.y };
    }
    return undefined;
  }

  public ensureTownPartyPositions(
    forceSpawn = false,
    overrideSpawn?: { x: number; y: number }
  ): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const walking = this.getTownWalkingParty();
    if (walking.length === 0) return;

    const bid = this.getCurrentBuildingId();
    const sceneKey = `${town.id}:${bid ?? 'street'}:${walking.map((m) => m.id).join(',')}`;

    if (bid) {
      const bState = town.buildings[bid];
      if (!bState || bState.level === 0) {
        this.state.world.currentLocation = { kind: 'town', townId: town.id };
        this.activeInteriorStationId = null;
      } else {
        const layout = getBuildingInterior(bid, town.id);
        const placedNpcs = this.getPlacedInteriorNpcs(bid);
        const leader = walking[0];
        const leaderAlreadyValid =
          !forceSpawn &&
          this.lastTownPlacedKey === sceneKey &&
          isInteriorTileWalkable(layout, placedNpcs, leader.x, leader.y) &&
          walking.every((m) => Math.abs(m.x - leader.x) + Math.abs(m.y - leader.y) <= 8);
        if (leaderAlreadyValid) return;

        this.townAutoPath = [];
        this.townPendingAction = null;
        this.lastTownPlacedKey = sceneKey;

        const saved = this.state.townInteriorPos;
        const canKeepSaved =
          !forceSpawn &&
          saved &&
          saved.townId === town.id &&
          saved.buildingId === bid &&
          isInteriorTileWalkable(layout, placedNpcs, saved.x, saved.y);

        const anchorX = canKeepSaved ? saved.x : layout.spawnX;
        const anchorY = canKeepSaved ? saved.y : layout.spawnY;

        const taken = new Set<string>([`${anchorX},${anchorY}`]);
        walking[0].x = anchorX;
        walking[0].y = anchorY;
        this.state.townInteriorPos = { townId: town.id, buildingId: bid, x: anchorX, y: anchorY };

        const offsets = [
          [-1, 0],
          [1, 0],
          [-2, 0],
          [2, 0],
          [0, 1],
          [-1, 1],
          [1, 1],
        ];
        for (let i = 1; i < walking.length; i++) {
          let placed = false;
          for (const [ox, oy] of offsets) {
            const nx = anchorX + ox;
            const ny = anchorY + oy;
            const k = `${nx},${ny}`;
            if (taken.has(k)) continue;
            if (isInteriorTileWalkable(layout, placedNpcs, nx, ny) && !isInteriorExitTile(layout, nx, ny)) {
              walking[i].x = nx;
              walking[i].y = ny;
              taken.add(k);
              placed = true;
              break;
            }
          }
          if (!placed) {
            walking[i].x = anchorX;
            walking[i].y = anchorY;
          }
        }
        return;
      }
    }

    const layout = getTownMapLayout(town.id);
    const leader = walking[0];
    const streetKey = `${town.id}:street:${walking.map((m) => m.id).join(',')}`;
    const leaderAlreadyValid =
      !forceSpawn &&
      this.lastTownPlacedKey === streetKey &&
      isTownTileWalkable(layout, town, this.state.world.flags, leader.x, leader.y) &&
      walking.every((m) => Math.abs(m.x - leader.x) + Math.abs(m.y - leader.y) <= 8);
    if (leaderAlreadyValid) return;

    this.townAutoPath = [];
    this.townPendingAction = null;
    this.lastTownPlacedKey = streetKey;

    const saved = this.state.townPos;
    const canKeepSaved =
      !forceSpawn &&
      saved &&
      saved.townId === town.id &&
      isTownTileWalkable(layout, town, this.state.world.flags, saved.x, saved.y);

    const anchorX = overrideSpawn ? overrideSpawn.x : canKeepSaved ? saved.x : layout.spawnX;
    const anchorY = overrideSpawn ? overrideSpawn.y : canKeepSaved ? saved.y : layout.spawnY;

    const taken = new Set<string>([`${anchorX},${anchorY}`]);
    walking[0].x = anchorX;
    walking[0].y = anchorY;
    this.state.townPos = { townId: town.id, x: anchorX, y: anchorY };

    const offsets = [
      [0, 1],
      [0, 2],
      [-1, 1],
      [1, 1],
      [-1, 0],
      [1, 0],
      [-1, 2],
      [1, 2],
    ];
    for (let i = 1; i < walking.length; i++) {
      let placed = false;
      for (const [ox, oy] of offsets) {
        const nx = anchorX + ox;
        const ny = anchorY + oy;
        const k = `${nx},${ny}`;
        if (taken.has(k)) continue;
        if (isTownTileWalkable(layout, town, this.state.world.flags, nx, ny)) {
          walking[i].x = nx;
          walking[i].y = ny;
          taken.add(k);
          placed = true;
          break;
        }
      }
      if (!placed) {
        walking[i].x = anchorX;
        walking[i].y = anchorY;
      }
    }
  }

  private stepTownLeaderTo(nx: number, ny: number): void {
    const town = getCurrentTown(this.state);
    const walking = this.getTownWalkingParty();
    if (!town || walking.length === 0) return;

    let prevX = walking[0].x;
    let prevY = walking[0].y;
    walking[0].x = nx;
    walking[0].y = ny;

    const bid = this.getCurrentBuildingId();
    if (bid) {
      this.state.townInteriorPos = { townId: town.id, buildingId: bid, x: nx, y: ny };
    } else {
      this.state.townPos = { townId: town.id, x: nx, y: ny };
    }

    for (let i = 1; i < walking.length; i++) {
      const mx = walking[i].x;
      const my = walking[i].y;
      if (mx === prevX && my === prevY) continue;
      walking[i].x = prevX;
      walking[i].y = prevY;
      prevX = mx;
      prevY = my;
    }
    sfx.play('step');
  }

  private interactScenicBuilding(scenicId: string): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const layout = getTownMapLayout(town.id);
    const sc = (layout.scenicBuildings ?? []).find((s) => s.id === scenicId);
    if (!sc) return;
    if (sc.dialogueNpcId && NPCS[sc.dialogueNpcId]) {
      this.startNpcDialogue(sc.dialogueNpcId);
      return;
    }
    const desc =
      sc.description ??
      (sc.abandoned
        ? 'Weathered boards are nailed across the shutters; weeds choke the yard.'
        : 'A quiet village homestead with latched shutters.');
    sfx.play('door');
    this.addLog(`${sc.shortLabel}: ${desc}`, sc.abandoned ? 'warn' : 'normal');
    this.onDiscoveryModal?.({
      icon: sc.abandoned ? '🏚️' : '🏡',
      eyebrow: sc.abandoned ? 'ABANDONED SITE' : `${town.name.toUpperCase()} · VILLAGE SITE`,
      title: sc.shortLabel,
      body: desc,
      effects: sc.abandoned
        ? ['Nothing of immediate use remains outside, though the silence feels unnatural.']
        : ['The residents peer cautiously from behind shuttered windows before returning to their chores.'],
      tone: sc.abandoned ? 'warn' : 'gold',
    });
  }

  private executeTownAction(action: TownPanelAction): void {
    if (action.kind === 'npc') {
      this.startNpcDialogue(action.npcId);
      return;
    }
    if (action.kind === 'scenic') {
      this.interactScenicBuilding(action.scenicId);
      return;
    }
    if (action.kind === 'exit_building') {
      this.exitTownBuilding();
      return;
    }
    if (action.kind === 'station') {
      this.selectInteriorStation(action.stationId);
      return;
    }
    if (action.kind === 'building') {
      this.enterTownBuilding(action.buildingId, action.stationId ?? null);
      return;
    }
    if (action.kind === 'dungeon') {
      this.activeInteriorStationId = null;
      this.onTownPanelAction?.({ kind: 'overview' });
      this.descendToDungeon(action.dungeonId, action.depth ?? 1);
      return;
    }
    this.onTownPanelAction?.(action);
  }

  public moveTownInput(dx: number, dy: number): void {
    const town = getCurrentTown(this.state);
    if (!town || this.activeDialogue) return;
    const leader = this.getLeader();
    if (!leader) return;

    this.townAutoPath = [];
    this.townPendingAction = null;

    const bid = this.getCurrentBuildingId();
    if (bid) {
      this.moveInteriorInput(bid, dx, dy);
      return;
    }

    const layout = getTownMapLayout(town.id);
    const nx = leader.x + dx;
    const ny = leader.y + dy;
    if (nx < 0 || ny < 0 || nx >= layout.width || ny >= layout.height) return;

    // 1. Bumping into an active Street NPC starts dialogue!
    const streetNpc = getActiveTownStreetNpcs(layout, town, this.state.world.flags).find(
      (n) => n.x === nx && n.y === ny
    );
    if (streetNpc) {
      this.startNpcDialogue(streetNpc.npcId);
      return;
    }

    // 2. Bumping into an interactive prop (e.g., Quest Notice Board or Signpost)
    const prop = layout.props.find((p) => p.x === nx && p.y === ny && p.action);
    if (prop?.action === 'quests') {
      this.executeTownAction({ kind: 'quests' });
      return;
    }
    if (prop?.action === 'map') {
      this.executeTownAction({ kind: 'map' });
      return;
    }

    // 3. Stepping directly into a Building's Front Doorway from its Doorstep enters that building (or inspects unbuilt plot)!
    //    Bumping side/back/solid walls simply blocks movement cleanly instead of pulling you inside.
    const doorwayPlot = findBuildingDoorwayAt(layout, nx, ny);
    if (doorwayPlot && leader.x === doorwayPlot.doorX && leader.y === doorwayPlot.doorY) {
      this.enterTownBuilding(doorwayPlot.buildingId);
      return;
    }

    // 3b. Stepping into a Named Scenic Building's doorway inspects it (or starts its site dialogue!)
    const scenicDoorway = findScenicBuildingDoorwayAt(layout, nx, ny);
    if (scenicDoorway && leader.x === scenicDoorway.doorX && leader.y === scenicDoorway.doorY) {
      this.interactScenicBuilding(scenicDoorway.id);
      return;
    }

    // 4. Walk onto tile if passable (walking past a doorstep on the street no longer yanks you inside!)
    if (!isTownTileWalkable(layout, town, this.state.world.flags, nx, ny)) return;
    this.stepTownLeaderTo(nx, ny);

    // 5. Stepping onto a Town Gate opens the World Map
    if (isTownGateTile(layout, nx, ny)) {
      this.emit();
      this.executeTownAction({ kind: 'map' });
      return;
    }

    // 6. Stepping onto an unlocked Urban Dungeon Portal enters that adventure zone!
    const portal = (layout.portals ?? []).find(
      (p) => p.x === nx && p.y === ny && (!p.requireFlag || Boolean(this.state.world.flags?.[p.requireFlag]))
    );
    if (portal) {
      this.executeTownAction({
        kind: 'dungeon',
        dungeonId: portal.dungeonId,
        depth: portal.depth ?? 1,
      });
      return;
    }

    this.emit();
  }

  private moveInteriorInput(bid: BuildingId, dx: number, dy: number): void {
    const town = getCurrentTown(this.state);
    const leader = this.getLeader();
    if (!town || !leader) return;
    const layout = getBuildingInterior(bid, town.id);
    const placedNpcs = this.getPlacedInteriorNpcs(bid);

    const nx = leader.x + dx;
    const ny = leader.y + dy;
    if (nx < 0 || ny < 0 || nx >= layout.width || ny >= layout.height) return;

    // 1. Bumping directly into a seated/standing interior NPC talks to them!
    const bumpedNpc = placedNpcs.find((pn) => pn.x === nx && pn.y === ny);
    if (bumpedNpc) {
      this.startNpcDialogue(bumpedNpc.npc.id);
      return;
    }

    // 2. Bumping into an interior station (Bar, Recruits Table, Counter, Altar, Stash, Beds...)
    const bumpedStation = findInteriorStationAt(layout, nx, ny);
    if (bumpedStation) {
      this.selectInteriorStation(bumpedStation.id);
      return;
    }

    // 3. Walk onto tile if passable
    if (!isInteriorTileWalkable(layout, placedNpcs, nx, ny)) return;
    this.stepTownLeaderTo(nx, ny);

    // 4. Stepping onto the Exit Mat steps back out to the Town Streets!
    if (isInteriorExitTile(layout, nx, ny)) {
      this.exitTownBuilding();
      return;
    }

    // 5. Stepping onto a station's standing spot focuses that activity cleanly in the right-hand pane!
    const stoodStation = layout.stations.find((s) => s.standX === nx && s.standY === ny);
    if (stoodStation) {
      this.selectInteriorStation(stoodStation.id);
      return;
    }

    this.emit();
  }

  public handleTownTileClick(tx: number, ty: number): void {
    const town = getCurrentTown(this.state);
    if (!town || this.activeDialogue) return;
    const leader = this.getLeader();
    if (!leader) return;

    this.townAutoPath = [];
    this.townPendingAction = null;

    const bid = this.getCurrentBuildingId();
    if (bid) {
      this.handleInteriorTileClick(bid, tx, ty);
      return;
    }

    const layout = getTownMapLayout(town.id);
    if (tx < 0 || ty < 0 || tx >= layout.width || ty >= layout.height) return;

    // 1. Clicked a Street NPC -> walk adjacent & talk!
    const npc = getActiveTownStreetNpcs(layout, town, this.state.world.flags).find(
      (n) => n.x === tx && n.y === ty
    );
    if (npc) {
      if (Math.abs(leader.x - tx) + Math.abs(leader.y - ty) <= 1) {
        this.startNpcDialogue(npc.npcId);
        return;
      }
      const path = findTownPath(layout, town, this.state.world.flags, leader.x, leader.y, tx, ty, true);
      if (path) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'npc', npcId: npc.npcId };
      } else {
        this.startNpcDialogue(npc.npcId);
      }
      return;
    }

    // 2. Clicked a Building footprint -> walk all the way to its exact doorstep (doorX, doorY) & step in!
    //    (Clicking the street tile at doorX, doorY just walks you onto the doorstep without forcing entry.)
    const plot = findBuildingPlotAt(layout, tx, ty);
    if (plot) {
      if (leader.x === plot.doorX && leader.y === plot.doorY) {
        this.enterTownBuilding(plot.buildingId);
        return;
      }
      const path = findTownPath(
        layout,
        town,
        this.state.world.flags,
        leader.x,
        leader.y,
        plot.doorX,
        plot.doorY,
        false
      );
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'building', buildingId: plot.buildingId };
      } else if (Math.abs(leader.x - plot.doorX) + Math.abs(leader.y - plot.doorY) <= 1) {
        this.enterTownBuilding(plot.buildingId);
      }
      return;
    }

    // 2b. Clicked a Named Scenic Building -> walk to its doorstep & inspect / talk!
    const scenic = findScenicBuildingAt(layout, tx, ty);
    if (scenic) {
      if (leader.x === scenic.doorX && leader.y === scenic.doorY) {
        this.interactScenicBuilding(scenic.id);
        return;
      }
      const path = findTownPath(
        layout,
        town,
        this.state.world.flags,
        leader.x,
        leader.y,
        scenic.doorX,
        scenic.doorY,
        false
      );
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'scenic', scenicId: scenic.id };
      } else if (Math.abs(leader.x - scenic.doorX) + Math.abs(leader.y - scenic.doorY) <= 1) {
        this.interactScenicBuilding(scenic.id);
      }
      return;
    }

    // 3. Clicked an interactive prop (Notice Board / Signpost)
    const prop = layout.props.find((p) => p.x === tx && p.y === ty && p.action);
    if (prop?.action) {
      const action: TownPanelAction = prop.action === 'quests' ? { kind: 'quests' } : { kind: 'map' };
      if (Math.abs(leader.x - tx) + Math.abs(leader.y - ty) <= 1) {
        this.executeTownAction(action);
        return;
      }
      const path = findTownPath(layout, town, this.state.world.flags, leader.x, leader.y, tx, ty, true);
      if (path) {
        this.townAutoPath = path;
        this.townPendingAction = action;
      } else {
        this.executeTownAction(action);
      }
      return;
    }

    // 4. Clicked Town Gate -> walk to gate & open World Map!
    if (isTownGateTile(layout, tx, ty)) {
      if (Math.abs(leader.x - tx) + Math.abs(leader.y - ty) <= 1) {
        this.executeTownAction({ kind: 'map' });
        return;
      }
      const path = findTownPath(layout, town, this.state.world.flags, leader.x, leader.y, tx, ty, false);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'map' };
      } else {
        this.executeTownAction({ kind: 'map' });
      }
      return;
    }

    // 5. Clicked an unlocked Urban Dungeon Portal -> walk onto it & descend!
    const portal = (layout.portals ?? []).find(
      (p) => p.x === tx && p.y === ty && (!p.requireFlag || Boolean(this.state.world.flags?.[p.requireFlag]))
    );
    if (portal) {
      const action: TownPanelAction = {
        kind: 'dungeon',
        dungeonId: portal.dungeonId,
        depth: portal.depth ?? 1,
      };
      if (leader.x === tx && leader.y === ty) {
        this.executeTownAction(action);
        return;
      }
      const path = findTownPath(layout, town, this.state.world.flags, leader.x, leader.y, tx, ty, false);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = action;
      } else {
        this.executeTownAction(action);
      }
      return;
    }

    // 6. Clicked any open walkable tile -> smoothly walk there!
    if (isTownTileWalkable(layout, town, this.state.world.flags, tx, ty)) {
      const path = findTownPath(layout, town, this.state.world.flags, leader.x, leader.y, tx, ty, false);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = null;
      }
    }
  }

  private handleInteriorTileClick(bid: BuildingId, tx: number, ty: number): void {
    const town = getCurrentTown(this.state);
    const leader = this.getLeader();
    if (!town || !leader) return;
    const layout = getBuildingInterior(bid, town.id);
    const placedNpcs = this.getPlacedInteriorNpcs(bid);
    if (tx < 0 || ty < 0 || tx >= layout.width || ty >= layout.height) return;

    // 1. Clicked a seated/behind-counter NPC -> walk to them (or front of counter) & talk!
    const clickedNpc = placedNpcs.find((pn) => pn.x === tx && pn.y === ty);
    if (clickedNpc) {
      const targetX = clickedNpc.x;
      const targetY = clickedNpc.acrossCounterY ?? clickedNpc.y;
      const stopAdj = clickedNpc.acrossCounterY === undefined;
      if (
        (stopAdj && Math.abs(leader.x - targetX) + Math.abs(leader.y - targetY) <= 1) ||
        (!stopAdj && leader.x === targetX && leader.y === targetY)
      ) {
        this.startNpcDialogue(clickedNpc.npc.id);
        return;
      }
      const path = findInteriorPath(layout, placedNpcs, leader.x, leader.y, targetX, targetY, stopAdj);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'npc', npcId: clickedNpc.npc.id };
      } else {
        this.startNpcDialogue(clickedNpc.npc.id);
      }
      return;
    }

    // 2. Clicked Exit Mat -> walk out the door!
    if (isInteriorExitTile(layout, tx, ty)) {
      if (Math.abs(leader.x - tx) + Math.abs(leader.y - ty) <= 1) {
        this.exitTownBuilding();
        return;
      }
      const path = findInteriorPath(layout, placedNpcs, leader.x, leader.y, tx, ty, false);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'exit_building' };
      } else {
        this.exitTownBuilding();
      }
      return;
    }

    // 3. Clicked an interior Activity Station (Bar, Recruits Table, Altar, Stash Chest, etc.)
    const station = findInteriorStationAt(layout, tx, ty);
    if (station) {
      if (leader.x === station.standX && leader.y === station.standY) {
        this.selectInteriorStation(station.id);
        return;
      }
      const path = findInteriorPath(layout, placedNpcs, leader.x, leader.y, station.standX, station.standY, false);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = { kind: 'station', buildingId: bid, stationId: station.id };
      } else {
        this.selectInteriorStation(station.id);
      }
      return;
    }

    // 4. Clicked any walkable interior floor tile -> walk there!
    if (isInteriorTileWalkable(layout, placedNpcs, tx, ty)) {
      const path = findInteriorPath(layout, placedNpcs, leader.x, leader.y, tx, ty, false);
      if (path && path.length > 0) {
        this.townAutoPath = path;
        this.townPendingAction = null;
      }
    }
  }

  public tickTownAutoWalk(now: number): void {
    if (this.state.world.currentLocation.kind !== 'town' || this.activeDialogue) {
      this.townAutoPath = [];
      this.townPendingAction = null;
      return;
    }
    if (this.townAutoPath.length === 0) return;
    if (now - this.lastTownStepAt < 110) return;
    this.lastTownStepAt = now;

    const next = this.townAutoPath.shift()!;
    this.stepTownLeaderTo(next.x, next.y);

    if (this.townAutoPath.length === 0) {
      const pending = this.townPendingAction;
      this.townPendingAction = null;
      this.emit();
      if (pending) {
        this.executeTownAction(pending);
      }
      return;
    }

    this.emit();
  }

  /** Instant Fast-Walk QoL: enters the building interior (or hops to unbuilt plot doorstep)! */
  public fastWalkToBuilding(buildingId: BuildingId): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const bState = town.buildings[buildingId];
    if (bState && bState.level > 0) {
      this.enterTownBuilding(buildingId, null);
      return;
    }

    // Unbuilt plot: exit any current interior and stand right at the staked plot outside!
    if (this.getCurrentBuildingId()) {
      this.state.world.currentLocation = { kind: 'town', townId: town.id };
      this.activeInteriorStationId = null;
      this.state.townInteriorPos = undefined;
    }
    const layout = getTownMapLayout(town.id);
    const plot = layout.buildings.find((b) => b.buildingId === buildingId);
    this.townAutoPath = [];
    this.townPendingAction = null;

    if (plot) {
      this.state.townPos = { townId: town.id, x: plot.doorX, y: plot.doorY };
      this.ensureTownPartyPositions(false);
      sfx.play('step');
    }
    this.emit();
    this.onTownPanelAction?.({ kind: 'building', buildingId, stationId: null });
  }

  public getNearbyTownInteraction(): {
    label: string;
    action: TownPanelAction;
  } | null {
    const town = getCurrentTown(this.state);
    const leader = this.getLeader();
    if (!town || !leader) return null;

    const bid = this.getCurrentBuildingId();
    if (bid) {
      const layout = getBuildingInterior(bid, town.id);
      const placedNpcs = this.getPlacedInteriorNpcs(bid);

      // Adjacent interior NPC (or directly across a 1-tile counter!)
      for (const pn of placedNpcs) {
        const directAdj = Math.abs(pn.x - leader.x) + Math.abs(pn.y - leader.y) <= 1;
        const counterAdj = pn.acrossCounterY !== undefined && pn.x === leader.x && pn.acrossCounterY === leader.y;
        if (directAdj || counterAdj) {
          return {
            label: `Talk to ${pn.npc.name}`,
            action: { kind: 'npc', npcId: pn.npc.id },
          };
        }
      }

      // Standing at or adjacent to an Interior Activity Station
      for (const st of layout.stations) {
        if (
          (leader.x === st.standX && leader.y === st.standY) ||
          Math.abs(st.x - leader.x) + Math.abs(st.y - leader.y) <= 1
        ) {
          return {
            label: st.label,
            action: { kind: 'station', buildingId: bid, stationId: st.id },
          };
        }
      }

      // Adjacent to Exit Mat
      for (const ex of layout.exitTiles) {
        if (Math.abs(ex.x - leader.x) + Math.abs(ex.y - leader.y) <= 1) {
          return {
            label: `Exit to ${town.name} Streets`,
            action: { kind: 'exit_building' },
          };
        }
      }
      return null;
    }

    const layout = getTownMapLayout(town.id);

    // Adjacent Street NPC
    const npcs = getActiveTownStreetNpcs(layout, town, this.state.world.flags);
    for (const n of npcs) {
      if (Math.abs(n.x - leader.x) + Math.abs(n.y - leader.y) <= 1) {
        const def = NPCS[n.npcId];
        return {
          label: `Talk to ${def?.name ?? n.npcId}`,
          action: { kind: 'npc', npcId: n.npcId },
        };
      }
    }

    // Standing on / adjacent to an unlocked Urban Dungeon Portal
    for (const p of layout.portals ?? []) {
      if (p.requireFlag && !this.state.world.flags?.[p.requireFlag]) continue;
      if (Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1) {
        return {
          label: `Enter ${p.label}`,
          action: { kind: 'dungeon', dungeonId: p.dungeonId, depth: p.depth ?? 1 },
        };
      }
    }

    // Standing directly at a Building Doorstep (press W/Up into the doorway or [E] to enter!)
    const atDoor = findBuildingDoorAt(layout, leader.x, leader.y);
    if (atDoor) {
      const bs = town.buildings[atDoor.buildingId];
      const verb = bs && bs.level === 0 ? 'Inspect Plot' : 'Enter';
      return {
        label: `${verb}: ${bs?.name ?? atDoor.shortLabel} (Press W/↑ or E)`,
        action: { kind: 'building', buildingId: atDoor.buildingId },
      };
    }

    // Standing directly at a Scenic Village Site's Doorstep
    const atScenicDoor = findScenicBuildingDoorAt(layout, leader.x, leader.y);
    if (atScenicDoor) {
      const verb = atScenicDoor.dialogueNpcId ? 'Investigate' : 'Inspect';
      return {
        label: `${verb}: ${atScenicDoor.shortLabel} (Press W/↑ or E)`,
        action: { kind: 'scenic', scenicId: atScenicDoor.id },
      };
    }

    // Adjacent to Notice Board / Signpost
    for (const p of layout.props) {
      if (!p.action) continue;
      if (Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1) {
        return {
          label: p.action === 'quests' ? 'Read Quest Board' : 'Open World Map',
          action: p.action === 'quests' ? { kind: 'quests' } : { kind: 'map' },
        };
      }
    }

    // Adjacent to Town Gate
    for (const g of layout.gateTiles) {
      if (Math.abs(g.x - leader.x) + Math.abs(g.y - leader.y) <= 1) {
        return {
          label: 'Leave Town (World Map)',
          action: { kind: 'map' },
        };
      }
    }

    return null;
  }

  public interactAdjacentInTown(): void {
    const near = this.getNearbyTownInteraction();
    if (!near) return;
    this.executeTownAction(near.action);
  }

  public getBuildingProjectDays(b: BuildingState): number {
    if (b.level === 0) return b.buildDays ?? 2;
    return b.upgradeDays?.[b.level - 1] ?? 2;
  }

  private tickTownConstruction(): void {
    const day = this.state.world.day;
    for (const town of Object.values(this.state.world.towns)) {
      for (const b of Object.values(town.buildings)) {
        if (!b.construction) continue;
        if (day >= b.construction.completeDay) {
          const wasNew = b.level === 0;
          b.level = b.construction.targetLevel;
          b.unlocked = true;
          delete b.construction;
          sfx.play('levelup');
          this.addLog(
            wasNew
              ? `Construction Complete: ${b.name} is now open in ${town.name}!`
              : `Upgrade Complete: ${b.name} in ${town.name} reached Level ${b.level}!`,
            'gold'
          );
          if (b.id === 'tavern') {
            town.tavernRecruits = rollTavernRecruits(
              hashSeed(this.state.world.seed, `tavern:${town.id}:lv${b.level}:d${day}`),
              6,
              b.level
            );
            this.addLog(`Word spreads — seasoned veterans now gather at ${b.name}!`, 'good');
          }
        }
      }
    }
  }

  public hasDispatchedWatchToday(): boolean {
    const town = getCurrentTown(this.state);
    if (!town) return false;
    return town.lastWatchPatrolDay === this.state.world.day;
  }

  public getWatchPatrolTerms(): { cost: number; drop: number } {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.watch?.level ?? 0;
    return lv >= 2 ? { cost: 75, drop: 20 } : { cost: 100, drop: 15 };
  }

  public dispatchWatchPatrol(dungeonId: string): void {
    const town = getCurrentTown(this.state);
    const watchLv = town?.buildings.watch?.level ?? 0;
    if (!town || watchLv < 1) {
      this.addLog('Construct the Town Watch first to dispatch militia patrols!', 'warn');
      this.emit();
      return;
    }
    if (this.hasDispatchedWatchToday()) {
      this.addLog(`${town.name}'s Watch has already patrolled today (Day ${this.state.world.day}).`, 'warn');
      this.emit();
      return;
    }
    const dungeon = this.state.world.dungeons[dungeonId];
    if (!dungeon || !town.connectedDungeonIds.includes(dungeonId) || dungeon.bossDefeated) {
      return;
    }
    if ((dungeon.threat ?? 0) <= 0) {
      this.addLog(`${dungeon.name} is already at 0% Threat.`, 'normal');
      this.emit();
      return;
    }
    const { cost, drop } = this.getWatchPatrolTerms();
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to fund a Watch Militia Patrol.`, 'warn');
      this.emit();
      return;
    }

    const before = dungeon.threat ?? 0;
    dungeon.threat = Math.max(0, Math.round((before - drop) * 10) / 10);
    town.lastWatchPatrolDay = this.state.world.day;
    this.refreshThreatWorldEvents();
    sfx.play('quest');
    this.addLog(
      `${town.name} Watch Patrol raids the approaches to ${dungeon.name} (${cost} GP) — Threat cut to ${dungeon.threat}%!`,
      'good'
    );
    this.emit();
  }

  /** Wood vs. Stone craft rule: Lv 0->1 builds & Lv 1->2 timber upgrades use Carpenter; Lv 2->3 stone conversions & stone fortifications (Watch/Bank/Estate Lv 2) use Stone Mason! */
  public getRequiredArtisanForUpgrade(buildingId: BuildingId, currentLevel: number): ArtisanId | null {
    if (buildingId === 'graveyard') return null;
    if (buildingId === 'mason') return currentLevel === 0 ? 'carpenter' : null;
    if (buildingId === 'carpenter') return currentLevel === 0 ? 'mason' : null;
    if (currentLevel === 0) return 'carpenter';
    if (currentLevel === 1) {
      if (
        buildingId === 'watch' ||
        buildingId === 'bank' ||
        buildingId === 'house' ||
        buildingId === 'walls' ||
        buildingId === 'mage_tower'
      ) {
        return 'mason';
      }
      return 'carpenter';
    }
    if (currentLevel === 2) return 'mason';
    return null;
  }

  /** Whether a building has been converted to dressed stone (Lv 3, or fortified Stone Watch/Bank/Estate/Walls/Mage Tower Lv 2). */
  public isBuildingStoneConverted(buildingId: BuildingId, level: number): boolean {
    if (buildingId === 'mason' || buildingId === 'graveyard') return level >= 1;
    if (level >= 3) return true;
    if (
      level >= 2 &&
      (buildingId === 'watch' ||
        buildingId === 'bank' ||
        buildingId === 'house' ||
        buildingId === 'walls' ||
        buildingId === 'mage_tower')
    ) {
      return true;
    }
    return false;
  }

  public getActiveArtisanProject(artisan: ArtisanId, townId?: string): BuildingState | null {
    const town = townId ? this.state.world.towns[townId] : getCurrentTown(this.state);
    if (!town) return null;
    for (const b of Object.values(town.buildings)) {
      if (!b.construction) continue;
      const jobArtisan =
        b.construction.artisan ?? this.getRequiredArtisanForUpgrade(b.id, b.level);
      if (jobArtisan === artisan) return b;
    }
    return null;
  }

  public getArtisanCommissionList(artisan: ArtisanId): BuildingState[] {
    const town = getCurrentTown(this.state);
    if (!town) return [];
    const list: BuildingState[] = [];
    for (const b of Object.values(town.buildings)) {
      if (b.level >= b.maxLevel) continue;
      const req = this.getRequiredArtisanForUpgrade(b.id, b.level);
      if (req === artisan) list.push(b);
    }
    return list;
  }

  public commissionBuildingUpgrade(artisan: ArtisanId, buildingId: BuildingId): boolean {
    const town = getCurrentTown(this.state);
    if (!town) return false;
    const workshop = town.buildings[artisan];
    const artisanLabel = artisan === 'carpenter' ? 'Master Carpenter' : 'Master Stone Mason';
    if (!workshop || workshop.level < 1) {
      this.addLog(
        `${town.name} has no ${artisan === 'carpenter' ? 'Carpenter’s Workshop' : 'Stone Mason’s Yard'} yet!`,
        'warn'
      );
      this.emit();
      return false;
    }

    const b = town.buildings[buildingId];
    if (!b || b.level >= b.maxLevel) return false;

    const req = this.getRequiredArtisanForUpgrade(buildingId, b.level);
    if (req !== artisan) {
      this.addLog(
        `The ${artisanLabel} does not handle that tier — visit the ${req === 'carpenter' ? 'Carpenter’s Workshop' : 'Stone Mason’s Yard'} instead!`,
        'warn'
      );
      this.emit();
      return false;
    }

    const busyJob = this.getActiveArtisanProject(artisan, town.id);
    if (busyJob && busyJob.construction) {
      const left = Math.max(1, busyJob.construction.completeDay - this.state.world.day);
      this.addLog(
        `The ${artisanLabel} is already busy working on ${busyJob.name} (${left} day${left === 1 ? '' : 's'} remaining — only 1 project at a time!).`,
        'warn'
      );
      this.emit();
      return false;
    }

    if (b.construction) {
      const left = Math.max(1, b.construction.completeDay - this.state.world.day);
      this.addLog(
        `${b.name} is already under construction (${left} day${left === 1 ? '' : 's'} remaining, done Day ${b.construction.completeDay}).`,
        'warn'
      );
      this.emit();
      return false;
    }

    const isConstruction = b.level === 0;
    const cost = isConstruction ? b.buildCost : b.upgradeCosts?.[b.level - 1];
    if (cost === undefined) return false;
    if (!this.spendTownGold(cost)) {
      this.addLog(
        `Need ${cost} GP to commission ${b.name} (${isConstruction ? 'construction' : `Lv ${b.level + 1}`}).`,
        'warn'
      );
      this.emit();
      return false;
    }

    const days = this.getBuildingProjectDays(b);
    const startDay = this.state.world.day;
    b.construction = {
      targetLevel: b.level + 1,
      startedDay: startDay,
      completeDay: startDay + days,
      totalDays: days,
      artisan,
    };
    sfx.play('quest');
    const stoneTag = artisan === 'mason' && !isConstruction ? ' (Stone Conversion!)' : '';
    this.addLog(
      isConstruction
        ? `Commissioned the ${artisanLabel} to construct ${b.name} in ${town.name} (${cost} GP) — ready in ${days} days (Day ${b.construction.completeDay}).`
        : `Commissioned the ${artisanLabel} to upgrade ${b.name} to Level ${b.level + 1}${stoneTag} (${cost} GP) — ready in ${days} days (Day ${b.construction.completeDay}).`,
      'gold'
    );
    this.emit();
    return true;
  }

  public upgradeBuilding(buildingId: BuildingId): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const b = town.buildings[buildingId];
    if (!b || b.level >= b.maxLevel) return;
    const req = this.getRequiredArtisanForUpgrade(buildingId, b.level);
    if (!req) return;
    this.commissionBuildingUpgrade(req, buildingId);
  }

  public getPotionBasePrice(kind: 'potion_heal' | 'antidote'): number {
    const town = getCurrentTown(this.state);
    const apothLv = town?.buildings.apothecary?.level ?? 0;
    const ecoMult = town ? getTownEconomy(town.id).apothecaryMult ?? 1.0 : 1.0;
    const raw =
      kind === 'potion_heal'
        ? apothLv >= 2
          ? 25
          : apothLv === 1
            ? 35
            : 50
        : apothLv >= 2
          ? 15
          : apothLv === 1
            ? 25
            : 40;
    return Math.max(8, Math.round(raw * ecoMult));
  }

  public getScrollScribeCost(spellId: SpellId): number {
    const town = getCurrentTown(this.state);
    const empLv = town?.buildings.emporium?.level ?? 0;
    const spellLv = SPELLS[spellId]?.level ?? 1;
    const basePerLv = empLv >= 3 ? 60 : empLv === 2 ? 75 : 100;
    const arcaneMult = getArcaneDiscountMultiplier(this.getReputation('arcane_collegium'));
    const ecoMult = town ? getTownEconomy(town.id).arcaneMult ?? 1.0 : 1.0;
    return Math.max(10, Math.round(this.getEffectivePrice(basePerLv * spellLv) * arcaneMult * ecoMult));
  }

  private tickBankInterest(): void {
    const day = this.state.world.day;
    const hasGuildVault = Object.values(this.state.world.towns).some(
      (t) => (t.buildings.bank?.level ?? 0) >= 2
    );
    if (!hasGuildVault) return;
    const banked = this.state.bankedGp ?? 0;
    const lastPaid = this.state.lastBankInterestDay ?? 1;
    if (day - lastPaid >= 5 && banked >= 50) {
      this.state.lastBankInterestDay = day;
      const interest = Math.min(500, Math.max(1, Math.floor(banked * 0.02)));
      this.state.bankedGp = banked + interest;
      this.addLog(
        `Guild Vault Interest (Day ${day}): Earned +${interest} GP on your banked reserves (Vault: ${this.state.bankedGp.toLocaleString()} GP)!`,
        'gold'
      );
    }
  }

  public isStrongholdEligible(): boolean {
    if (this.state.world.stronghold?.claimed) return true;
    const hasNameLevel = this.getLivingHeroes().some((h) => h.level >= 5);
    const caldwellCleared = Boolean(this.state.world.dungeons.castle_caldwell?.bossDefeated);
    return hasNameLevel || caldwellCleared;
  }

  public getStrongholdClaimCost(): number {
    return this.state.world.dungeons.castle_caldwell?.bossDefeated ? 400 : 800;
  }

  public getStrongholdBonuses(): { dmgBonus: number; moraleBonus: number; saveBonus: number; trophyCount: number } {
    const sh = this.state.world.stronghold;
    if (!sh?.claimed) return { dmgBonus: 0, moraleBonus: 0, saveBonus: 0, trophyCount: 0 };
    const pacifiedNames = Object.values(this.state.world.dungeons)
      .filter((d) => d.bossDefeated)
      .map((d) => d.name);
    for (const n of pacifiedNames) {
      if (!sh.trophies.includes(n)) sh.trophies.push(n);
    }
    const c = sh.trophies.length;
    return {
      trophyCount: c,
      moraleBonus: c >= 1 ? 1 : 0,
      dmgBonus: c >= 3 ? 1 : 0,
      saveBonus: c >= 6 ? 1 : 0,
    };
  }

  public claimStronghold(): void {
    if (this.state.world.stronghold?.claimed) return;
    if (!this.isStrongholdEligible()) {
      this.addLog('Reach Level 5 with a Hero (BECMI Name-Level) or pacify Castle Caldwell to claim a Domain Stronghold!', 'warn');
      this.emit();
      return;
    }
    const cost = this.getStrongholdClaimCost();
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP charter & restoration fee to claim your Borderland Stronghold.`, 'warn');
      this.emit();
      return;
    }
    const caldwell = Boolean(this.state.world.dungeons.castle_caldwell?.bossDefeated);
    const name = caldwell ? 'Caldwell Keep' : 'Borderland Bastion';
    const pacified = Object.values(this.state.world.dungeons)
      .filter((d) => d.bossDefeated)
      .map((d) => d.name);
    this.state.world.stronghold = {
      claimed: true,
      name,
      tier: 1,
      garrisonCount: 3,
      lastTaxDay: this.state.world.day,
      lastPatrolDay: 0,
      trophies: pacified,
    };
    sfx.play('levelup');
    this.addLog(
      `DOMAIN STRONGHOLD CLAIMED!! "${name}" raises your banner (${cost} GP, 3 Men-at-Arms sworn, +80 GP/wk domain taxes & Trophy Hall unlocked)!`,
      'gold'
    );
    this.adjustReputation('crown', 15, 'Granted Borderland Barony');
    this.recordChronicle(
      'town',
      `New Barony Raised: ${name}`,
      `Under royal charter, your company restored ${name} as a fortified Borderland Stronghold, rallying men-at-arms and hanging vanquished trophies in its great hall.`
    );
    this.emit();
  }

  public upgradeStronghold(): void {
    const sh = this.state.world.stronghold;
    if (!sh?.claimed || sh.tier >= 3) return;
    const cost = sh.tier === 1 ? 1500 : 3000;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to expand ${sh.name} to Tier ${sh.tier + 1}!`, 'warn');
      this.emit();
      return;
    }
    sh.tier = (sh.tier + 1) as 2 | 3;
    sfx.play('levelup');
    const title = sh.tier === 2 ? 'Baronial Castle' : 'Grand Borderland Citadel';
    this.addLog(
      `STRONGHOLD EXPANDED!! ${sh.name} is now a ${title} (Tier ${sh.tier}) — higher weekly taxes & larger Men-at-Arms garrison!`,
      'gold'
    );
    this.recordChronicle(
      'town',
      `${sh.name} Expanded into a ${title}`,
      `Master stone masons completed curtain walls and keep towers at ${sh.name}, cementing your company’s domain over the frontier.`
    );
    this.emit();
  }

  public recruitStrongholdGuard(): void {
    const sh = this.state.world.stronghold;
    if (!sh?.claimed) return;
    const maxGuards = sh.tier === 3 ? 20 : sh.tier === 2 ? 12 : 6;
    if (sh.garrisonCount >= maxGuards) {
      this.addLog(`${sh.name} barracks are at full capacity (${sh.garrisonCount}/${maxGuards} Men-at-Arms)!`, 'warn');
      this.emit();
      return;
    }
    const cost = 30;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to outfit a veteran Man-at-Arms.`, 'warn');
      this.emit();
      return;
    }
    sh.garrisonCount += 1;
    sfx.play('quest');
    this.addLog(`Enlisted a sworn Man-at-Arms at ${sh.name} (${sh.garrisonCount}/${maxGuards} Garrison).`, 'good');
    this.emit();
  }

  public dispatchStrongholdPatrol(): void {
    const sh = this.state.world.stronghold;
    if (!sh?.claimed) return;
    const day = this.state.world.day;
    if (sh.garrisonCount < 3) {
      this.addLog('Need at least 3 Men-at-Arms in garrison to dispatch a Borderland Patrol!', 'warn');
      this.emit();
      return;
    }
    if (day - sh.lastPatrolDay < 3) {
      this.addLog(`Your patrol is still riding circuit — ready again in ${3 - (day - sh.lastPatrolDay)} day(s).`, 'warn');
      this.emit();
      return;
    }
    sh.lastPatrolDay = day;
    const threatCut = 10 + Math.min(10, sh.garrisonCount);
    let pushed = 0;
    for (const d of Object.values(this.state.world.dungeons)) {
      if (this.isDungeonThreatActive(d) && (d.threat ?? 0) > 0) {
        d.threat = Math.max(0, Math.round(((d.threat ?? 0) - threatCut) * 10) / 10);
        pushed += 1;
      }
    }
    // Garrison patrol can also scatter 1 active Raider War-Band!
    const ow = this.getOverworldState();
    const raider = (ow.roamers ?? []).find((r) => !r.resolved && r.kind === 'raider_warband');
    let raiderNote = '';
    if (raider && sh.garrisonCount >= 5) {
      raider.resolved = true;
      raiderNote = ` & scattered ${raider.name} on the highway`;
    }
    this.refreshThreatWorldEvents();
    sfx.play('quest');
    this.addLog(
      `STRONGHOLD PATROL! ${sh.garrisonCount} Men-at-Arms rode out from ${sh.name}: cut regional Threat by -${threatCut}% across ${pushed} dungeon(s)${raiderNote}!`,
      'gold'
    );
    this.emit();
  }

  private tickStrongholdDomain(): void {
    const sh = this.state.world.stronghold;
    if (!sh?.claimed) return;
    const day = this.state.world.day;
    if (day - sh.lastTaxDay >= 7) {
      sh.lastTaxDay = day;
      const baseTax = sh.tier === 3 ? 340 : sh.tier === 2 ? 180 : 80;
      const patrolBonus = Math.floor(sh.garrisonCount / 2) * 12;
      const total = baseTax + patrolBonus;
      this.state.treasuryGp += total;
      this.addLog(
        `Domain Revenue (${sh.name}): Steward remitted +${total} GP in weekly barony taxes & road tariffs!`,
        'gold'
      );
    }
    // Passive garrison threat dampening (-0.5% per 2 guards each day)
    if (sh.garrisonCount >= 2) {
      const dampen = Math.floor(sh.garrisonCount / 2) * 0.5;
      for (const d of Object.values(this.state.world.dungeons)) {
        if (this.isDungeonThreatActive(d) && (d.threat ?? 0) > 0) {
          d.threat = Math.max(0, Math.round(((d.threat ?? 0) - dampen) * 10) / 10);
        }
      }
    }
  }

  private tickTownCivicIncome(): void {
    const day = this.state.world.day;
    for (const town of Object.values(this.state.world.towns)) {
      const info = getSettlementTierInfo(town);
      if (info.weeklyIncomeGp <= 0) continue;
      const lastPaid = town.lastTaxDay ?? 1;
      if (day - lastPaid >= 7) {
        town.lastTaxDay = day;
        this.state.treasuryGp += info.weeklyIncomeGp;
        this.addLog(
          `Civic Revenue (${town.name} · ${info.label}): Collected +${info.weeklyIncomeGp} GP in weekly housing rent & guild tariffs!`,
          'gold'
        );
      }
    }
  }

  public getBlacksmithPrices(): {
    shieldForge: number;
    shieldRestore: number;
    silverPlate: number;
    masterworkWeapon: number;
    masterworkArmor: number;
  } {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.blacksmith?.level ?? 0;
    const ecoMult = town ? getTownEconomy(town.id).smithMult ?? 1.0 : 1.0;
    return {
      shieldForge: Math.max(2, Math.round(this.getEffectivePrice(lv >= 3 ? 3 : lv === 2 ? 4 : 5) * ecoMult)),
      shieldRestore: Math.max(25, Math.round(this.getEffectivePrice(lv >= 3 ? 140 : 180) * ecoMult)),
      silverPlate: Math.max(15, Math.round(this.getEffectivePrice(lv >= 3 ? 55 : lv === 2 ? 70 : 90) * ecoMult)),
      masterworkWeapon: Math.max(40, Math.round(this.getEffectivePrice(lv >= 3 ? 170 : 220) * ecoMult)),
      masterworkArmor: Math.max(60, Math.round(this.getEffectivePrice(350) * ecoMult)),
    };
  }

  public countPackTrophy(trophyId: string): number {
    return this.state.pack.filter((i) => i.namedId === trophyId || i.templateId === trophyId).length;
  }

  public craftTrophyRecipe(recipeId: string): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const recipe = TROPHY_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;

    const buildingLv =
      recipe.station === 'apothecary'
        ? town.buildings.apothecary?.level ?? 0
        : town.buildings.blacksmith?.level ?? 0;
    if (buildingLv < recipe.minLevel) {
      this.addLog(
        `Requires ${recipe.station === 'apothecary' ? 'Apothecary' : 'Blacksmith'} Lv ${recipe.minLevel} to craft ${recipe.title}!`,
        'warn'
      );
      this.emit();
      return;
    }

    const have = this.countPackTrophy(recipe.trophyId);
    if (have < recipe.trophyCount) {
      this.addLog(`Need ${recipe.trophyCount}× ${recipe.trophyLabel} in Pack to craft ${recipe.title}!`, 'warn');
      this.emit();
      return;
    }

    const cost = this.getEffectivePrice(recipe.baseGp);
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to commission ${recipe.title}.`, 'warn');
      this.emit();
      return;
    }

    let toRemove = recipe.trophyCount;
    for (let i = this.state.pack.length - 1; i >= 0 && toRemove > 0; i--) {
      const it = this.state.pack[i];
      if (it.namedId === recipe.trophyId || it.templateId === recipe.trophyId) {
        this.state.pack.splice(i, 1);
        toRemove -= 1;
      }
    }

    const crafted = instantiateNamedItem(recipe.resultItemId);
    if (crafted) {
      crafted.identified = true;
      this.state.pack.push(crafted);
      sfx.play('levelup');
      this.addLog(
        `${recipe.station === 'apothecary' ? 'ALCHEMY COMPLETE!' : 'MASTERWORK FORGED!'} Crafted ${crafted.name} from ${recipe.trophyLabel} (${cost} GP) — added to Pack!`,
        'gold'
      );
      this.adjustReputation(recipe.station === 'apothecary' ? 'arcane_collegium' : 'merchants', 4);
    }
    this.emit();
  }

  public blacksmithRepairShield(memberId: string): void {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.blacksmith?.level ?? 0;
    if (!town || lv < 1) {
      this.addLog('Build a Blacksmith Forge first to forge or mend shields!', 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (!member || !member.heroClass) return;
    if (!CLASS_META[member.heroClass].canUseShield) {
      this.addLog(`${member.name}'s class cannot wield a shield.`, 'warn');
      this.emit();
      return;
    }
    const prices = this.getBlacksmithPrices();
    const isDischarged = Boolean(member.hasShield && member.shieldDisplayName?.includes('(Discharged)'));
    if (isDischarged) {
      if (lv < 2) {
        this.addLog('Upgrade the Blacksmith to Lv 2 (Master Armorer) to re-temper discharged magic shields!', 'warn');
        this.emit();
        return;
      }
      if (!this.spendTownGold(prices.shieldRestore)) {
        this.addLog(`Need ${prices.shieldRestore} GP to re-temper ${member.name}'s magic shield.`, 'warn');
        this.emit();
        return;
      }
      member.shieldMagicBonus = 1;
      member.shieldDisplayName = `${(member.shieldDisplayName ?? 'Shield').replace(/\s*\(Discharged\)/i, '')} +1`;
      sfx.play('chest');
      this.addLog(
        `Blacksmith re-tempered ${member.name}'s shield to ${member.shieldDisplayName} (${prices.shieldRestore} GP)!`,
        'magic'
      );
      this.emit();
      return;
    }
    if (member.hasShield) {
      this.addLog(`${member.name}'s shield is already intact.`, 'warn');
      this.emit();
      return;
    }
    if (!this.spendTownGold(prices.shieldForge)) {
      this.addLog(`Need ${prices.shieldForge} GP to forge a replacement shield.`, 'warn');
      this.emit();
      return;
    }
    member.hasShield = true;
    member.shieldMagicBonus = 0;
    member.shieldDisplayName = 'Steel-Bossed Shield';
    sfx.play('chest');
    this.addLog(
      `Blacksmith forged a fresh Steel-Bossed Shield for ${member.name} (${prices.shieldForge} GP)!`,
      'good'
    );
    this.emit();
  }

  public blacksmithSilverPlateWeapon(memberId: string): void {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.blacksmith?.level ?? 0;
    if (!town || lv < 1) {
      this.addLog('Build a Blacksmith Forge first to silver-plate weapons!', 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (!member) return;
    if (member.weaponTrait === 'silvered' || (member.weaponMagicBonus ?? 0) > 0) {
      this.addLog(`${member.name}'s weapon already harms lycanthropes and silver-vulnerable foes.`, 'warn');
      this.emit();
      return;
    }
    const w = getMemberWeapon(member);
    if (w.range > 1) {
      this.addLog(`Only melee weapons can be silver-plated at the forge (${member.name} has ${w.name} equipped).`, 'warn');
      this.emit();
      return;
    }
    const cost = this.getBlacksmithPrices().silverPlate;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to silver-plate ${member.name}'s ${w.name}.`, 'warn');
      this.emit();
      return;
    }
    member.weaponTrait = 'silvered';
    member.weaponDisplayName = `Silvered ${w.name}`;
    sfx.play('chest');
    this.addLog(
      `Blacksmith silver-plated ${member.name}'s ${w.name} (${cost} GP) — now strikes true against lycanthropes & undead!`,
      'good'
    );
    this.emit();
  }

  public blacksmithForgeMasterworkWeapon(memberId: string): void {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.blacksmith?.level ?? 0;
    if (!town || lv < 2) {
      this.addLog('Upgrade the Blacksmith to Lv 2 (Master Armorer) to forge Masterwork +1 weapons!', 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (!member) return;
    if ((member.weaponMagicBonus ?? 0) >= 1) {
      this.addLog(`${member.name}'s weapon is already +${member.weaponMagicBonus} or better.`, 'warn');
      this.emit();
      return;
    }
    const w = getMemberWeapon(member);
    const cost = this.getBlacksmithPrices().masterworkWeapon;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to forge a Masterwork +1 ${w.name}.`, 'warn');
      this.emit();
      return;
    }
    member.weaponMagicBonus = 1;
    member.weaponDisplayName = `Masterwork ${w.name} +1`;
    sfx.play('levelup');
    this.addLog(
      `Master Smith tempered ${member.name}'s ${w.name} into a Masterwork ${w.name} +1 (${cost} GP)!`,
      'gold'
    );
    this.emit();
  }

  public blacksmithFitMasterworkArmor(memberId: string): void {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.blacksmith?.level ?? 0;
    if (!town || lv < 3) {
      this.addLog('Upgrade the Blacksmith to Lv 3 (Grand Runeforge, Stone Mason) to fit Masterwork +1 Armor!', 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (!member) return;
    if (member.armorId === 'none') {
      this.addLog(`${member.name} is unarmored — equip armor first before fitting Masterwork plates.`, 'warn');
      this.emit();
      return;
    }
    if ((member.armorMagicBonus ?? 0) >= 1) {
      this.addLog(`${member.name}'s armor is already +${member.armorMagicBonus} or better.`, 'warn');
      this.emit();
      return;
    }
    const armorDef = ARMORS[member.armorId];
    const cost = this.getBlacksmithPrices().masterworkArmor;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to fit Masterwork +1 ${armorDef?.name ?? 'Armor'}.`, 'warn');
      this.emit();
      return;
    }
    member.armorMagicBonus = 1;
    member.armorDisplayName = `Masterwork ${armorDef?.name ?? 'Armor'} +1`;
    sfx.play('levelup');
    this.addLog(
      `Grand Runeforge fitted ${member.name} in Masterwork ${armorDef?.name ?? 'Armor'} +1 (${cost} GP)!`,
      'gold'
    );
    this.emit();
  }

  public getBakeryPrices(): {
    heartyRations: number;
    waterproofPitch: number;
    campfireAle: number;
  } {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.bakery?.level ?? 0;
    const mult = lv >= 3 ? 0.75 : lv === 2 ? 0.85 : 1;
    return {
      heartyRations: Math.max(1, this.getEffectivePrice(Math.round(4 * mult))),
      waterproofPitch: Math.max(1, this.getEffectivePrice(Math.round(6 * mult))),
      campfireAle: Math.max(1, this.getEffectivePrice(Math.round(8 * mult))),
    };
  }

  public buyBakeryProvision(kind: 'hearty_rations' | 'waterproof_pitch' | 'campfire_ale'): void {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.bakery?.level ?? 0;
    if (!town || lv < 1) {
      this.addLog('Build a Bakery & Provisioner first to stock hearty trail fare!', 'warn');
      this.emit();
      return;
    }
    const prices = this.getBakeryPrices();
    if (kind === 'hearty_rations') {
      if (!this.spendTownGold(prices.heartyRations)) {
        this.addLog(`Need ${prices.heartyRations} GP for Hearty Trail Rations.`, 'warn');
        this.emit();
        return;
      }
      this.state.supplies.heartyRations = (this.state.supplies.heartyRations ?? 0) + 4;
      sfx.play('chest');
      this.addLog(
        `Bought 4× Hearty Trail Rations (${prices.heartyRations} GP) — heals 1d6+1 HP on Field Camp!`,
        'good'
      );
      this.emit();
      return;
    }
    if (kind === 'waterproof_pitch') {
      if (!this.spendTownGold(prices.waterproofPitch)) {
        this.addLog(`Need ${prices.waterproofPitch} GP for Waterproof Torch Pitch.`, 'warn');
        this.emit();
        return;
      }
      this.state.supplies.waterproofPitchCharges = (this.state.supplies.waterproofPitchCharges ?? 0) + 3;
      sfx.play('chest');
      this.addLog(
        `Bought 3× Waterproof Torch Pitch (${prices.waterproofPitch} GP) — prevents water & pit traps from dousing your lit torch!`,
        'good'
      );
      this.emit();
      return;
    }
    if (lv < 2) {
      this.addLog('Upgrade the Bakery to Lv 2 (Mill & Smokehouse) to brew Campfire Ale!', 'warn');
      this.emit();
      return;
    }
    if (!this.spendTownGold(prices.campfireAle)) {
      this.addLog(`Need ${prices.campfireAle} GP for a keg of Campfire Ale.`, 'warn');
      this.emit();
      return;
    }
    let rallied = 0;
    for (const m of this.state.party) {
      if (!m.alive || m.kind !== 'hireling') continue;
      m.fleeing = false;
      m.morale = Math.min(11, (m.morale ?? 8) + 2);
      rallied += 1;
    }
    this.state.supplies.campfireAleCharges = (this.state.supplies.campfireAleCharges ?? 0) + 1;
    sfx.play('heal');
    this.addLog(
      rallied > 0
        ? `Shared fresh Campfire Ale (${prices.campfireAle} GP) — ${rallied} hireling(s) gained +2 Morale & full courage!`
        : `Bought a keg of Campfire Ale (${prices.campfireAle} GP) — hirelings will love it around the fire!`,
      'gold'
    );
    this.emit();
  }

  public getMarketSellBonusMult(): number {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.market_hall?.level ?? 0;
    const base = lv >= 3 ? 1.35 : lv === 2 ? 1.25 : lv === 1 ? 1.15 : 1.0;
    const ecoBonus = town ? getTownEconomy(town.id).sellBonus ?? 0 : 0;
    return base + getMerchantSellBonus(this.getReputation('merchants')) + ecoBonus;
  }

  public getStablesPackMulePrice(): number {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.stables?.level ?? 0;
    const base = lv >= 3 ? 55 : lv === 2 ? 65 : 75;
    return this.getEffectivePrice(base);
  }

  public stablesBuyPackMule(): void {
    const town = getCurrentTown(this.state);
    if (!town || (town.buildings.stables?.level ?? 0) < 1) {
      this.addLog('Build Stables & Coach House first to outfit a Pack Mule!', 'warn');
      this.emit();
      return;
    }
    if (this.state.supplies.hasPackMule) {
      this.addLog('Your band already owns a loyal Borderland Pack Mule (+350 cn & +2 torch cap)!', 'warn');
      this.emit();
      return;
    }
    const cost = this.getStablesPackMulePrice();
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to purchase a sturdy Borderland Pack Mule.`, 'warn');
      this.emit();
      return;
    }
    this.state.supplies.hasPackMule = true;
    sfx.play('quest');
    this.addLog(
      `Outfitted a sturdy Borderland Pack Mule (${cost} GP) — permanent +350 cn carrying capacity & +2 torch carry cap!`,
      'gold'
    );
    this.emit();
  }

  public getStablesCartPrice(tier: CartTier): number {
    const meta = CART_TIER_META[tier];
    const base =
      tier === 'ironbound_wagon' && this.state.cart?.tier === 'mule_cart'
        ? Math.max(100, meta.costGp - CART_TIER_META.mule_cart.costGp)
        : meta.costGp;
    return this.getEffectivePrice(base);
  }

  public stablesBuyCart(tier: CartTier): void {
    const town = getCurrentTown(this.state);
    const meta = CART_TIER_META[tier];
    if (!town || (town.buildings.stables?.level ?? 0) < meta.minStablesLevel) {
      this.addLog(
        `Requires Stables Lv ${meta.minStablesLevel} to purchase a ${meta.name}!`,
        'warn'
      );
      this.emit();
      return;
    }
    if (this.state.cart?.tier === tier) {
      this.addLog(`Your band already owns a ${meta.name}!`, 'warn');
      this.emit();
      return;
    }
    if (this.state.cart?.tier === 'ironbound_wagon' && tier === 'mule_cart') {
      this.addLog('You already own the superior Ironbound Expedition Wagon!', 'warn');
      this.emit();
      return;
    }
    const cost = this.getStablesCartPrice(tier);
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to purchase the ${meta.name}.`, 'warn');
      this.emit();
      return;
    }
    const prev = this.state.cart;
    if (prev && tier === 'ironbound_wagon') {
      prev.tier = 'ironbound_wagon';
      prev.attached = true;
      prev.parkedHex = null;
      prev.parkedTownId = null;
      this.addLog(
        `UPGRADED TO IRONBOUND EXPEDITION WAGON (${cost} GP trade-in)! 6,000 cn hold, lockbox raid protection & covered camp shelter!`,
        'gold'
      );
    } else {
      this.state.cart = createInitialCart(tier);
      this.addLog(
        `OUTFITTED ${meta.name.toUpperCase()} (${cost} GP)! Parks outside every overland dungeon clearing — load up to ${meta.capacityCn.toLocaleString()} cn of treasure!`,
        'gold'
      );
    }
    sfx.play('quest');
    this.emit();
  }

  public stablesSummonParkedCart(): void {
    const town = getCurrentTown(this.state);
    const cart = this.state.cart;
    if (!town || !cart || cart.attached) return;
    const fee = this.getEffectivePrice(25);
    if (!this.spendTownGold(fee)) {
      this.addLog(`Need ${fee} GP for Stables teamsters to haul your parked cart back to ${town.name}.`, 'warn');
      this.emit();
      return;
    }
    cart.attached = true;
    cart.parkedHex = null;
    cart.parkedTownId = null;
    sfx.play('quest');
    this.addLog(
      `Stables teamsters fetched your ${CART_TIER_META[cart.tier].shortName} back to ${town.name} (${fee} GP)!`,
      'good'
    );
    this.emit();
  }

  public toggleParkCartHere(): void {
    const cart = this.state.cart;
    if (!cart) return;
    const loc = this.state.world.currentLocation;
    if (loc.kind === 'overworld') {
      const ow = this.getOverworldState();
      if (cart.attached) {
        cart.attached = false;
        cart.parkedHex = { q: ow.partyHex.q, r: ow.partyHex.r };
        cart.parkedTownId = findTownAtHex(ow.partyHex.q, ow.partyHex.r) ?? null;
        this.addLog(
          `Unhitched and parked your ${CART_TIER_META[cart.tier].shortName} at (${ow.partyHex.q},${ow.partyHex.r}).`,
          'normal'
        );
      } else if (cart.parkedHex && cart.parkedHex.q === ow.partyHex.q && cart.parkedHex.r === ow.partyHex.r) {
        cart.attached = true;
        cart.parkedHex = null;
        cart.parkedTownId = null;
        this.addLog(`Re-hitched your ${CART_TIER_META[cart.tier].shortName}!`, 'good');
      } else {
        this.addLog(
          `Your ${CART_TIER_META[cart.tier].shortName} is parked elsewhere — march back to its marker or summon it from a Town Stables.`,
          'warn'
        );
      }
      this.emit();
    } else if (loc.kind === 'town') {
      if (cart.attached) {
        cart.attached = false;
        cart.parkedTownId = loc.townId;
        cart.parkedHex = TOWN_HEXES[loc.townId] ? { ...TOWN_HEXES[loc.townId] } : null;
        this.addLog(
          `Left your ${CART_TIER_META[cart.tier].shortName} safely stabled in ${this.state.world.towns[loc.townId]?.name ?? 'Town'}.`,
          'normal'
        );
      } else if (cart.parkedTownId === loc.townId) {
        cart.attached = true;
        cart.parkedTownId = null;
        cart.parkedHex = null;
        this.addLog(`Hitched your ${CART_TIER_META[cart.tier].shortName} for the road!`, 'good');
      }
      this.emit();
    }
  }

  public stashAllHaulToCart(): void {
    const cart = this.state.cart;
    if (!cart || !this.isCartAccessibleHere()) {
      this.addLog('Your Expedition Cart must be right beside you to transfer treasure!', 'warn');
      this.emit();
      return;
    }
    const cargo = computeCartCargoCn(cart);
    const freeCn = Math.max(0, cargo.capacityCn - cargo.loadCn);
    if (freeCn <= 0) {
      this.addLog(`Your ${CART_TIER_META[cart.tier].shortName} is completely full (${cargo.loadCn}/${cargo.capacityCn} cn)!`, 'warn');
      this.emit();
      return;
    }
    let movedHaul = 0;
    let movedPurse = 0;
    if (this.state.carriedGp > 0) {
      movedHaul = Math.min(this.state.carriedGp, freeCn);
      this.state.carriedGp -= movedHaul;
      cart.haulGp += movedHaul;
    }
    const remCn = freeCn - movedHaul;
    if (remCn > 0 && this.state.treasuryGp > 0 && this.state.world.currentLocation.kind !== 'town') {
      movedPurse = Math.min(this.state.treasuryGp, remCn);
      this.state.treasuryGp -= movedPurse;
      cart.goldGp += movedPurse;
    }
    const totalMoved = movedHaul + movedPurse;
    if (totalMoved <= 0) {
      this.addLog('No carried treasure coins to stash in the cart.', 'normal');
      this.emit();
      return;
    }
    sfx.play('chest');
    this.addLog(
      `Loaded ${totalMoved.toLocaleString()} GP into your ${CART_TIER_META[cart.tier].shortName} (${computeCartCargoCn(cart).loadCn}/${cargo.capacityCn} cn)!`,
      'gold'
    );
    this.emit();
  }

  public retrieveGpFromCart(): void {
    const cart = this.state.cart;
    if (!cart || !this.isCartAccessibleHere()) return;
    const total = cart.haulGp + cart.goldGp;
    if (total <= 0) return;
    if (cart.haulGp > 0) {
      this.state.carriedGp += cart.haulGp;
      cart.haulGp = 0;
    }
    if (cart.goldGp > 0) {
      this.state.treasuryGp += cart.goldGp;
      cart.goldGp = 0;
    }
    sfx.play('chest');
    this.addLog(`Retrieved ${total.toLocaleString()} GP back into party packs.`, 'normal');
    this.emit();
  }

  public transferItemToCart(itemId: string): void {
    const cart = this.state.cart;
    if (!cart || !this.isCartAccessibleHere()) return;
    const idx = this.state.pack.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.state.pack[idx];
    const displayName = item.identified ? item.name : (item.unidentifiedName ?? 'Mysterious Relic');
    const cargo = computeCartCargoCn(cart);
    if (cargo.loadCn + item.weightCn > cargo.capacityCn) {
      this.addLog(
        `Not enough room in your ${CART_TIER_META[cart.tier].shortName} for ${displayName} (${item.weightCn} cn)!`,
        'warn'
      );
      this.emit();
      return;
    }
    this.state.pack.splice(idx, 1);
    cart.items.push(item);
    sfx.play('step');
    this.addLog(`Stashed ${displayName} (${item.weightCn} cn) in the ${CART_TIER_META[cart.tier].shortName}.`, 'good');
    this.emit();
  }

  public transferItemFromCart(itemId: string): void {
    const cart = this.state.cart;
    if (!cart || !this.isCartAccessibleHere()) return;
    const idx = cart.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [item] = cart.items.splice(idx, 1);
    const displayName = item.identified ? item.name : (item.unidentifiedName ?? 'Mysterious Relic');
    this.state.pack.push(item);
    sfx.play('step');
    this.addLog(`Retrieved ${displayName} from the ${CART_TIER_META[cart.tier].shortName} into your Pack.`, 'good');
    this.emit();
  }

  public transferSupplyToCart(
    kind: 'torches' | 'rations' | 'oilFlasks' | 'ironSpikes',
    delta: number
  ): void {
    const cart = this.state.cart;
    if (!cart || !this.isCartAccessibleHere() || delta === 0) return;
    const cargo = computeCartCargoCn(cart);
    const weightEach = kind === 'torches' ? 30 : kind === 'oilFlasks' ? 10 : 5;
    if (delta > 0) {
      // Party -> Cart
      const have = this.state.supplies[kind] ?? 0;
      const unitsRoom = Math.max(0, cargo.maxSupplyUnits - cargo.supplyUnits);
      const weightRoom = Math.floor(Math.max(0, cargo.capacityCn - cargo.loadCn) / weightEach);
      const amt = Math.min(delta, have, unitsRoom, weightRoom);
      if (amt <= 0) {
        this.addLog('Cannot stash more of that supply (either none carried or cart supply rack full).', 'warn');
        this.emit();
        return;
      }
      this.state.supplies[kind] -= amt;
      cart.supplies[kind] += amt;
    } else {
      // Cart -> Party
      const want = Math.abs(delta);
      const inCart = cart.supplies[kind] ?? 0;
      let maxTake = inCart;
      if (kind === 'torches') {
        const cap = getMaxTorchCapacity(this.state);
        maxTake = Math.min(inCart, Math.max(0, cap - this.state.supplies.torches));
      }
      const amt = Math.min(want, maxTake);
      if (amt <= 0) {
        this.addLog(
          kind === 'torches'
            ? 'Party torch belts are already full!'
            : 'No reserve units of that supply left in the cart.',
          'warn'
        );
        this.emit();
        return;
      }
      cart.supplies[kind] -= amt;
      this.state.supplies[kind] += amt;
    }
    sfx.play('step');
    this.emit();
  }

  public setCartGuard(memberId: string | null): void {
    const cart = this.state.cart;
    if (!cart) return;
    if (!memberId) {
      cart.guardMemberId = null;
      this.addLog('Recalled your Cart Guard back into the main delving party.', 'normal');
      this.emit();
      return;
    }
    const candidate = this.state.party.find(
      (m) => m.id === memberId && m.alive && m.kind === 'hireling'
    );
    if (!candidate) return;
    cart.guardMemberId = candidate.id;
    cart.unguardedTurns = 0;
    sfx.play('door');
    this.addLog(
      `Assigned ${candidate.name} (${getRoleLabel(candidate)}) to stand watch over your ${CART_TIER_META[cart.tier].shortName} outside dungeons (0% raid risk while delving)!`,
      'good'
    );
    this.emit();
  }

  public campAtStagingClearing(): void {
    const floor = getCurrentFloor(this.state);
    if (!floor || !floor.isExteriorClearing) return;
    const living = this.getLivingHeroes();
    const need = living.length;
    if (need === 0) return;

    const heartyHave = this.state.supplies.heartyRations ?? 0;
    const totalRations = this.state.supplies.rations + heartyHave;
    if (totalRations < need) {
      this.addLog(`Need ${need} Iron Rations to camp at the Clearing (check your Cart reserves or Town!).`, 'warn');
      this.emit();
      return;
    }
    const usingHearty = heartyHave >= need;
    if (usingHearty) {
      this.state.supplies.heartyRations = heartyHave - need;
    } else if (this.state.supplies.rations >= need) {
      this.state.supplies.rations -= need;
    } else {
      const fromStd = this.state.supplies.rations;
      this.state.supplies.rations = 0;
      this.state.supplies.heartyRations = heartyHave - (need - fromStd);
    }

    this.advanceWorldDay();
    const hasWagonShelter = Boolean(
      this.state.cart?.attached && CART_TIER_META[this.state.cart.tier].shelterBonus
    );
    const hasHerbalist = this.hasPartyBackstoryPerk('camp_herbalist');
    let totalHealed = 0;
    for (const m of this.state.party) {
      if (!m.alive) continue;
      const heal =
        (usingHearty ? rollDie(6) + 1 : rollDie(4) + 1) +
        (hasWagonShelter ? 1 : 0) +
        (hasHerbalist ? 1 : 0);
      const before = m.hp;
      m.hp = Math.min(m.maxHp, m.hp + heal);
      const gained = Math.max(0, m.hp - before);
      totalHealed += gained;
      if (gained > 0) {
        this.vfx.spawnHealCrosses(m.x, m.y);
        this.spawnFloat(m.x, m.y, `+${gained} HP`, usingHearty ? '#f0c451' : '#58c96b');
      }
      m.spellsRemaining = [...m.spellsMemorized];
      if (usingHearty) m.poisoned = false;
    }
    sfx.play('heal');
    const stillWounded = this.state.party.some((m) => m.alive && m.hp < m.maxHp);
    const healFormula = usingHearty
      ? hasWagonShelter
        ? '1d6+2 HP each (Hearty Rations + Wagon)'
        : '1d6+1 HP each (Hearty Rations)'
      : hasWagonShelter
        ? '1d4+2 HP each (Wagon Shelter)'
        : '1d4+1 HP each';
    this.addLog(
      `STAGING CLEARING CAMP (+1 Day): Rested by the trailhead fire${hasWagonShelter ? ' under Ironbound Wagon shelter' : ''} — healed ${healFormula} (+${totalHealed} total HP) & restored spells${stillWounded ? ' (rest at a Town Inn for full HP)' : ' (Full HP)'}!`,
      usingHearty ? 'gold' : 'good'
    );
    const banter = generateCampfireBanter(this.state.party, {
      weather: this.getWeather(),
      lastFallenName: this.state.fallen[0]?.name,
      isCamp: true,
    });
    if (banter) this.addLog(banter, 'normal');
    this.emit();
  }

  public fastTravelToTown(targetTownId: string, mode: 'stagecoach' | 'waygate'): void {
    const loc = this.state.world.currentLocation;
    const currTown =
      getCurrentTown(this.state) ??
      (loc.kind === 'overworld'
        ? this.state.world.towns[findTownAtHex(loc.q, loc.r) ?? ''] ?? null
        : null);
    const destTown = this.state.world.towns[targetTownId];
    if (!currTown || !destTown || currTown.id === destTown.id) return;

    if (mode === 'stagecoach') {
      if ((currTown.buildings.stables?.level ?? 0) < 3) {
        this.addLog('Requires Stables Lv 3 (Stone Grand Post) for 0-day Express Stagecoach!', 'warn');
        this.emit();
        return;
      }
      const fare = this.getEffectivePrice(15);
      if (!this.spendTownGold(fare)) {
        this.addLog(`Need ${fare} GP for the Express Stagecoach fare.`, 'warn');
        this.emit();
        return;
      }
      this.state.world.currentLocation = { kind: 'town', townId: destTown.id };
      const owCoach = this.getOverworldState();
      if (TOWN_HEXES[destTown.id]) {
        owCoach.partyHex = { q: TOWN_HEXES[destTown.id].q, r: TOWN_HEXES[destTown.id].r };
      }
      if (this.getLivingHeroes().some((h) => canLevelUp(h))) {
        this.triggerOnboardingTip('first_level_ready');
      }
      if (this.state.pack.some((i) => !i.identified)) {
        this.triggerOnboardingTip('first_unidentified');
      }
      this.state.lastReturnSummary = null;
      this.ensureTownPartyPositions(true);
      sfx.play('door');
      this.addLog(
        `Express Stagecoach (${fare} GP): Rode swiftly to ${destTown.name} in 0 days with zero road ambush risk!`,
        'gold'
      );
      this.emit();
      return;
    }

    if ((currTown.buildings.mage_tower?.level ?? 0) < 3) {
      this.addLog('Requires Mage’s Tower Lv 3 (Astral Observatory) to open the Arcane Waygate!', 'warn');
      this.emit();
      return;
    }
    const fee = this.getEffectivePrice(25);
    if (!this.spendTownGold(fee)) {
      this.addLog(`Need ${fee} GP in astral reagents to open the Waygate.`, 'warn');
      this.emit();
      return;
    }
    this.state.world.currentLocation = { kind: 'town', townId: destTown.id };
    const owWay = this.getOverworldState();
    if (TOWN_HEXES[destTown.id]) {
      owWay.partyHex = { q: TOWN_HEXES[destTown.id].q, r: TOWN_HEXES[destTown.id].r };
    }
    this.state.lastReturnSummary = null;
    this.ensureTownPartyPositions(true);
    sfx.play('magic');
    this.addLog(
      `Arcane Waygate (${fee} GP): Shimmering runes teleported your band instantaneously to ${destTown.name} (0 days elapsed)!`,
      'magic'
    );
    this.emit();
  }

  public getMageTowerSpellPrice(spellId: SpellId, kind: 'learn' | 'scroll'): number {
    const lv = SPELLS[spellId]?.level ?? 1;
    const base =
      kind === 'learn'
        ? lv >= 3
          ? 320
          : lv === 2
            ? 150
            : 60
        : lv >= 3
          ? 190
          : lv === 2
            ? 85
            : 35;
    const arcaneMult = getArcaneDiscountMultiplier(this.getReputation('arcane_collegium'));
    const town = getCurrentTown(this.state);
    const ecoMult = town ? getTownEconomy(town.id).arcaneMult ?? 1.0 : 1.0;
    const scribeMult = kind === 'learn' && this.hasPartyBackstoryPerk('scribe_ink') ? 0.75 : 1.0;
    return Math.max(15, Math.round(this.getEffectivePrice(base) * arcaneMult * ecoMult * scribeMult));
  }

  public mageTowerLearnSpell(memberId: string, spellId: SpellId): void {
    const town = getCurrentTown(this.state);
    const towerLv = town?.buildings.mage_tower?.level ?? 0;
    const def = SPELLS[spellId];
    if (!town || !def || def.school !== 'arcane') return;
    if (towerLv < def.level) {
      this.addLog(`Requires Mage’s Tower Lv ${def.level} to transcribe Lv ${def.level} arcane spells!`, 'warn');
      this.emit();
      return;
    }
    const archive = getTownMageArchive(town.id);
    if (!archive.spells.includes(spellId)) {
      this.addLog(`${archive.title} does not hold a copy of ${def.name}. Seek other cities, dungeon libraries, scrolls, or rival wizards!`, 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive && isArcaneCaster(m));
    if (!member) {
      this.addLog('Only living Magic-Users and Elves can transcribe arcane spellbooks.', 'warn');
      this.emit();
      return;
    }
    if (member.spellbook.includes(spellId)) {
      this.addLog(`${member.name} already has ${def.name} inscribed in their spellbook.`, 'warn');
      this.emit();
      return;
    }
    const cost = this.getMageTowerSpellPrice(spellId, 'learn');
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to transcribe ${def.name} at the Mage’s Tower.`, 'warn');
      this.emit();
      return;
    }
    member.spellbook.push(spellId);
    sfx.play('levelup');
    this.addLog(
      `${member.name} transcribed ${def.name} (Lv ${def.level}) into their spellbook at ${town.name}’s Mage’s Tower (${cost} GP)!`,
      'magic'
    );
    this.adjustReputation('arcane_collegium', 5);
    this.recordHeroChronicle(member, `Transcribed ${def.name} (Lv ${def.level}) into spellbook.`);
    this.checkPartyBonds({ spellLearnedMemberId: member.id });
    this.emit();
  }

  public mageTowerBuyScroll(memberId: string, spellId: SpellId): void {
    const town = getCurrentTown(this.state);
    const towerLv = town?.buildings.mage_tower?.level ?? 0;
    const def = SPELLS[spellId];
    if (!town || !def || def.school !== 'arcane') return;
    if (towerLv < def.level) {
      this.addLog(`Requires Mage’s Tower Lv ${def.level} to purchase Lv ${def.level} scrolls!`, 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive && isArcaneCaster(m));
    if (!member) {
      this.addLog('Select a living Magic-User or Elf to carry the arcane scroll.', 'warn');
      this.emit();
      return;
    }
    const cap = getScrollCaseCapacity(member);
    if (member.scrolls.length >= cap) {
      this.addLog(`${member.name}’s Scroll Case is full (${member.scrolls.length}/${cap})!`, 'warn');
      this.emit();
      return;
    }
    const cost = this.getMageTowerSpellPrice(spellId, 'scroll');
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to purchase a Scroll of ${def.name}.`, 'warn');
      this.emit();
      return;
    }
    member.scrolls.push(spellId);
    sfx.play('magic');
    this.addLog(
      `${member.name} purchased a Scroll of ${def.name} (${cost} GP · Scroll Case ${member.scrolls.length}/${cap}).`,
      'magic'
    );
    this.emit();
  }

  public getMarketExoticPrices(): {
    potionHeal: number;
    antidote: number;
    holyWater: number;
    invisibilityPotion: number;
    silverDagger: number;
  } {
    return {
      potionHeal: this.getEffectivePrice(42),
      antidote: this.getEffectivePrice(22),
      holyWater: this.getEffectivePrice(20),
      invisibilityPotion: this.getEffectivePrice(140),
      silverDagger: this.getEffectivePrice(28),
    };
  }

  public marketBuyExotic(
    kind: 'potion_heal' | 'antidote' | 'holy_water' | 'invisibility_potion' | 'silver_dagger'
  ): void {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.market_hall?.level ?? 0;
    if (!town || lv < 1) {
      this.addLog('Build Market Square & Trade Hall first to browse Merchant Guild stock!', 'warn');
      this.emit();
      return;
    }
    const prices = this.getMarketExoticPrices();
    if (kind === 'potion_heal') {
      if (!this.spendTownGold(prices.potionHeal)) {
        this.addLog(`Need ${prices.potionHeal} GP for a Healing Potion.`, 'warn');
        this.emit();
        return;
      }
      this.state.pack.push({
        id: makeId('item'),
        category: 'potion',
        templateId: 'potion_healing',
        name: 'Potion of Healing',
        identified: true,
        weightCn: 10,
        valueGp: 50,
        potionEffect: 'heal',
      });
      sfx.play('chest');
      this.addLog(`Merchant Guild Exchange: Bought Potion of Healing (${prices.potionHeal} GP).`, 'good');
      this.emit();
      return;
    }
    if (kind === 'antidote') {
      if (!this.spendTownGold(prices.antidote)) {
        this.addLog(`Need ${prices.antidote} GP for a Vial of Antidote.`, 'warn');
        this.emit();
        return;
      }
      this.state.pack.push({
        id: makeId('item'),
        category: 'potion',
        templateId: 'potion_antidote',
        name: 'Antidote Vial',
        identified: true,
        weightCn: 5,
        valueGp: 30,
        potionEffect: 'antidote',
      });
      sfx.play('chest');
      this.addLog(`Merchant Guild Exchange: Bought Antidote Vial (${prices.antidote} GP).`, 'good');
      this.emit();
      return;
    }
    if (kind === 'holy_water') {
      if (!this.spendTownGold(prices.holyWater)) {
        this.addLog(`Need ${prices.holyWater} GP for Holy Water.`, 'warn');
        this.emit();
        return;
      }
      this.state.supplies.holyWaterVials = (this.state.supplies.holyWaterVials ?? 0) + 1;
      sfx.play('chest');
      this.addLog(`Merchant Guild Exchange: Bought Holy Water Vial (${prices.holyWater} GP).`, 'good');
      this.emit();
      return;
    }
    if (lv < 2) {
      this.addLog('Upgrade Market Hall to Lv 2 (Timber Exchange) to unlock exotic caravan wares!', 'warn');
      this.emit();
      return;
    }
    if (kind === 'invisibility_potion') {
      if (!this.spendTownGold(prices.invisibilityPotion)) {
        this.addLog(`Need ${prices.invisibilityPotion} GP for a Potion of Invisibility.`, 'warn');
        this.emit();
        return;
      }
      this.state.pack.push({
        id: makeId('item'),
        category: 'potion',
        templateId: 'potion_invisibility',
        name: 'Potion of Invisibility',
        identified: true,
        weightCn: 10,
        valueGp: 180,
        potionEffect: 'invisibility',
      });
      sfx.play('magic');
      this.addLog(`Merchant Guild Exchange: Bought Potion of Invisibility (${prices.invisibilityPotion} GP)!`, 'magic');
      this.emit();
      return;
    }
    if (!this.spendTownGold(prices.silverDagger)) {
      this.addLog(`Need ${prices.silverDagger} GP for a Silvered Dagger.`, 'warn');
      this.emit();
      return;
    }
    this.state.pack.push({
      id: makeId('item'),
      category: 'weapon',
      templateId: 'silver_dagger',
      name: 'Silvered Dagger',
      identified: true,
      trait: 'silvered',
      weightCn: 10,
      valueGp: 30,
    });
    sfx.play('chest');
    this.addLog(`Merchant Guild Exchange: Bought Silvered Dagger (${prices.silverDagger} GP — placed in Pack).`, 'good');
    this.emit();
  }

  public getAvailableTownGp(): number {
    return this.state.treasuryGp + (this.state.bankedGp ?? 0);
  }

  /** Spends gold in town from Purse first, then draws any remainder seamlessly from Bank Vault. */
  private spendTownGold(cost: number): boolean {
    if (cost <= 0) return true;
    if (this.getAvailableTownGp() < cost) return false;
    const fromPurse = Math.min(this.state.treasuryGp, cost);
    this.state.treasuryGp -= fromPurse;
    const rem = cost - fromPurse;
    if (rem > 0) {
      this.state.bankedGp = Math.max(0, (this.state.bankedGp ?? 0) - rem);
    }
    return true;
  }

  public depositGoldToBank(amount: number): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const dep = Math.min(this.state.treasuryGp, Math.max(0, Math.floor(amount)));
    if (dep <= 0) return;
    this.state.treasuryGp -= dep;
    this.state.bankedGp = (this.state.bankedGp ?? 0) + dep;
    sfx.play('chest');
    this.addLog(
      `Deposited ${dep.toLocaleString()} GP into the Borderland Bank (Vault: ${this.state.bankedGp.toLocaleString()} GP).`,
      'gold'
    );
    this.emit();
  }

  public withdrawGoldFromBank(amount: number): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const banked = this.state.bankedGp ?? 0;
    const w = Math.min(banked, Math.max(0, Math.floor(amount)));
    if (w <= 0) return;
    this.state.bankedGp = banked - w;
    this.state.treasuryGp += w;
    sfx.play('chest');
    this.addLog(
      `Withdrew ${w.toLocaleString()} GP from the Borderland Bank (Purse: ${this.state.treasuryGp.toLocaleString()} GP).`,
      'gold'
    );
    this.emit();
  }

  public getHouseRosterCapacity(houseLv: number): number {
    if (houseLv >= 3) return 8;
    if (houseLv >= 2) return 4;
    return 0;
  }

  public stashPackItemInHouse(itemId: string): void {
    const town = getCurrentTown(this.state);
    if (!town || (town.buildings.house?.level ?? 0) < 1) {
      this.addLog('Buy a House in this town first to stash gear here!', 'warn');
      this.emit();
      return;
    }
    const idx = this.state.pack.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [item] = this.state.pack.splice(idx, 1);
    if (!town.houseStash) town.houseStash = [];
    town.houseStash.push(item);
    this.addLog(
      `Stashed ${item.identified ? item.name : (item.unidentifiedName ?? item.name)} in your ${town.name} Armory Chest (-${item.weightCn} cn).`,
      'good'
    );
    this.emit();
  }

  public withdrawHouseItemToPack(itemId: string): void {
    const town = getCurrentTown(this.state);
    if (!town || (town.buildings.house?.level ?? 0) < 1 || !town.houseStash) return;
    const idx = town.houseStash.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [item] = town.houseStash.splice(idx, 1);
    this.state.pack.push(item);
    this.addLog(
      `Withdrew ${item.identified ? item.name : (item.unidentifiedName ?? item.name)} from your ${town.name} Armory (+${item.weightCn} cn).`,
      'normal'
    );
    this.emit();
  }

  public stashAllPackItemsInHouse(): void {
    const town = getCurrentTown(this.state);
    if (!town || (town.buildings.house?.level ?? 0) < 1) return;
    if (this.state.pack.length === 0) return;
    if (!town.houseStash) town.houseStash = [];
    let freedCn = 0;
    const count = this.state.pack.length;
    for (const item of this.state.pack) {
      freedCn += item.weightCn;
      town.houseStash.push(item);
    }
    this.state.pack = [];
    this.addLog(`Stashed ${count} pack item(s) in your ${town.name} Armory Chest (-${freedCn} cn freed)!`, 'good');
    this.emit();
  }

  public restAtHome(): void {
    const town = getCurrentTown(this.state);
    const houseLv = town?.buildings.house?.level ?? 0;
    if (!town || houseLv < 1) {
      this.addLog('Buy a House in this town to rest at home for free!', 'warn');
      this.emit();
      return;
    }

    this.advanceWorldDay();
    this.state.world.timeOfDay = 'dawn';

    const healAll = (list: PartyMember[]) => {
      for (const m of list) {
        if (!m.alive && m.unconscious) {
          m.alive = true;
          m.unconscious = false;
        }
        if (!m.alive) continue;
        m.hp = m.maxHp;
        m.spellsRemaining = [...m.spellsMemorized];
        m.fleeing = false;
        m.guarding = false;
        m.poisoned = false;
        m.diseased = false;
        m.paralyzedRounds = 0;
        m.blindedRounds = 0;
        m.silencedRounds = 0;
        m.stenchedRounds = 0;
        m.laughingRounds = 0;
        m.snaredRounds = 0;
        m.diminishedRounds = 0;
        m.shieldBuffRounds = 0;
        m.protEvilRounds = 0;
        m.mirrorImages = 0;
        m.invisible = false;
        m.stealthed = false;
        m.blessCombatRounds = 0;
        m.fearWardRounds = 0;
      }
    };
    healAll(this.state.party);
    if (town.houseRoster) healAll(town.houseRoster);

    town.tavernRecruits = rollTavernRecruits(
      hashSeed(this.state.world.seed, `tavern:${town.id}:day${this.state.world.day}`),
      6,
      town.buildings.tavern.level
    );

    let pantryNote = '';
    if (houseLv >= 3) {
      this.state.supplies.torches += 2;
      this.state.supplies.rations += 2;
      pantryNote = ' Steward’s Pantry provisioned +2 Torches & +2 Rations!';
    }
    if ((town.buildings.bakery?.level ?? 0) >= 3) {
      this.state.supplies.heartyRations = (this.state.supplies.heartyRations ?? 0) + 1;
      pantryNote += ' Guild Granary gifted +1 fresh Hearty Ration!';
    }

    sfx.play('heal');
    const homeLabel =
      houseLv >= 3 ? `${town.name} Manor` : houseLv === 2 ? `${town.name} Guildhouse` : `${town.name} Cottage`;
    this.triggerSleepTransition(
      homeLabel,
      `HP restored · Spells memorized${pantryNote ? ' · Steward’s Pantry +2 Torches & +2 Rations' : ''}`
    );
    this.addLog(
      `Rested free at your ${homeLabel} (Day ${this.state.world.day}). Wounds healed, poison cured & spells memorized.${pantryNote}`,
      'good'
    );
    this.emit();
  }

  public benchHeroAtHouse(memberId: string): void {
    const town = getCurrentTown(this.state);
    const houseLv = town?.buildings.house?.level ?? 0;
    const cap = this.getHouseRosterCapacity(houseLv);
    if (!town || cap <= 0) {
      this.addLog('Upgrade your House to Lv 2 (Stone Guildhouse) to unlock the Reserve Hero Bench!', 'warn');
      this.emit();
      return;
    }
    if (!town.houseRoster) town.houseRoster = [];
    if (town.houseRoster.length >= cap) {
      this.addLog(`Your ${town.name} Reserve Bench is full (${town.houseRoster.length}/${cap}).`, 'warn');
      this.emit();
      return;
    }
    const idx = this.state.party.findIndex((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (idx === -1) return;
    const [hero] = this.state.party.splice(idx, 1);
    town.houseRoster.push(hero);
    this.addLog(`${hero.name} rests off-duty at your ${town.name} Guildhouse (${town.houseRoster.length}/${cap} Reserve).`, 'good');
    this.emit();
  }

  public recallHeroFromHouse(memberId: string): void {
    const town = getCurrentTown(this.state);
    if (!town || !town.houseRoster) return;
    if (this.getLivingHeroes().length >= 4) {
      this.addLog('Active party already has 4 heroes! Bench a hero first to swap.', 'warn');
      this.emit();
      return;
    }
    const idx = town.houseRoster.findIndex((m) => m.id === memberId && m.alive);
    if (idx === -1) return;
    const [hero] = town.houseRoster.splice(idx, 1);
    // Insert ahead of hirelings so heroes stay cleanly grouped
    const firstHirelingIdx = this.state.party.findIndex((m) => m.kind === 'hireling');
    if (firstHirelingIdx === -1) {
      this.state.party.push(hero);
    } else {
      this.state.party.splice(firstHirelingIdx, 0, hero);
    }
    this.ensureTownPartyPositions(false);
    this.addLog(`${hero.name} rejoins the active expedition from your ${town.name} Guildhouse!`, 'gold');
    this.emit();
  }

  public buyEmporiumCurio(tier: 1 | 2 | 3): void {
    const town = getCurrentTown(this.state);
    const empLv = town?.buildings.emporium?.level ?? 0;
    if (!town || empLv < tier) {
      this.addLog(`Upgrade ${town?.name ?? 'this town'}’s Arcane Emporium to Level ${tier} first!`, 'warn');
      this.emit();
      return;
    }
    const slot = town.emporiumStock?.find((s) => s.tier === tier);
    if (!slot || slot.sold) {
      this.addLog(`This Tier ${tier} magic curio has already been claimed!`, 'warn');
      this.emit();
      return;
    }
    const tpl = NAMED_ITEMS[slot.itemId];
    if (!tpl) return;
    const cost = this.getEffectivePrice(tpl.valueGp);
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost.toLocaleString()} GP to purchase ${tpl.name}.`, 'warn');
      this.emit();
      return;
    }
    const item = instantiateNamedItem(slot.itemId);
    if (!item) return;
    item.identified = true;
    slot.sold = true;
    this.state.pack.push(item);
    sfx.play('levelup');
    this.addLog(
      `Acquired ${item.name} from ${town.name}’s Arcane Emporium (${cost.toLocaleString()} GP) — stored in Expedition Pack!`,
      'magic'
    );
    this.emit();
  }

  public scribeScroll(memberId: string, spellId: SpellId): void {
    const town = getCurrentTown(this.state);
    const empLv = town?.buildings.emporium?.level ?? 0;
    if (!town || empLv < 1) {
      this.addLog('Need an Arcane Emporium in this town to acquire scroll-scribing materials!', 'warn');
      this.emit();
      return;
    }

    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (!member || !isArcaneCaster(member)) {
      this.addLog('Only living Magic-Users and Elves can scribe arcane scrolls.', 'warn');
      this.emit();
      return;
    }

    if (!ARCANE_SPELLS.includes(spellId) || !member.spellbook.includes(spellId)) {
      this.addLog(`${member.name} does not know ${SPELLS[spellId]?.name ?? spellId} in their spellbook.`, 'warn');
      this.emit();
      return;
    }

    const cap = getScrollCaseCapacity(member);
    if (member.scrolls.length >= cap) {
      this.addLog(
        `${member.name}'s Scroll Case is full (${member.scrolls.length}/${cap})! Use a scroll before scribing more.`,
        'warn'
      );
      this.emit();
      return;
    }

    const cost = this.getScrollScribeCost(spellId);
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP for rare inks & vellum to scribe ${SPELLS[spellId].name}.`, 'warn');
      this.emit();
      return;
    }

    member.scrolls.push(spellId);
    sfx.play('magic');
    this.addLog(
      `${member.name} scribes a Scroll of ${SPELLS[spellId].name} (${cost} GP) — Scroll Case ${member.scrolls.length}/${cap}.`,
      'magic'
    );
    this.adjustReputation('arcane_collegium', 3);
    this.emit();
  }

  /** Retroactively checks whether an active quest's objective was already fulfilled (e.g. boss slain before accepting). */
  private syncRetroactiveQuestCompletion(q: QuestState): boolean {
    if (q.status !== 'active') return false;
    const dungeon = this.state.world.dungeons[q.dungeonId];

    if (q.objectiveType === 'retrieve_relic') {
      if (this.state.pack.some((i) => i.templateId === q.targetId || i.namedId === q.targetId || i.questId === q.id)) {
        q.progress = q.targetCount;
        q.status = 'completed';
        return true;
      }
      return false;
    }

    if (q.objectiveType === 'slay_boss') {
      let bossAlreadyDead = false;
      if (dungeon) {
        // Check generated floors for the exact dead/captured boss entity
        for (const fl of Object.values(dungeon.floors ?? {})) {
          if (fl.monsters.some((m) => m.bossId === q.targetId && (!m.alive || m.captured))) {
            bossAlreadyDead = true;
            break;
          }
        }
        // Fallback: dungeon bossDefeated flag when targetId is one of this dungeon's configured bosses
        if (
          !bossAlreadyDead &&
          dungeon.bossDefeated &&
          Object.values(dungeon.floorSpecs ?? {}).some((spec) => spec.bossId === q.targetId)
        ) {
          bossAlreadyDead = true;
        }
      }
      if (bossAlreadyDead) {
        q.progress = q.targetCount;
        q.status = 'completed';
        return true;
      }
      return false;
    }

    if (q.objectiveType === 'slay_kind' && dungeon) {
      let slainCount = 0;
      for (const fl of Object.values(dungeon.floors ?? {})) {
        for (const m of fl.monsters) {
          if (
            (!m.alive || m.captured) &&
            (m.kind === q.targetId || (q.targetId === 'goblin' && m.kind === 'goblin_archer'))
          ) {
            slainCount += 1;
          }
        }
      }
      if (slainCount > q.progress) {
        q.progress = Math.min(q.targetCount, slainCount);
      }
      if (q.progress >= q.targetCount) {
        q.status = 'completed';
        return true;
      }
      return false;
    }

    if (q.objectiveType === 'reach_depth' && dungeon) {
      const targetDepth = Number(q.targetId) || q.targetCount;
      const reached = Object.keys(dungeon.floors ?? {}).some((d) => Number(d) >= targetDepth);
      if (reached) {
        q.progress = q.targetCount;
        q.status = 'completed';
        return true;
      }
    }

    return false;
  }

  private syncAllActiveQuests(): void {
    for (const q of Object.values(this.state.world.quests)) {
      if (q.status === 'active') {
        this.syncRetroactiveQuestCompletion(q);
      }
    }
  }

  public acceptQuest(questId: string): void {
    const q = this.state.world.quests[questId];
    if (!q || q.status !== 'available') return;
    const reqLv = getQuestRecommendedLevel(q);
    if (this.getPartyMaxLevel() < reqLv) {
      this.addLog(
        `Contract "${q.title}" is too dangerous for rookie blades — reach Level ${reqLv} with a Hero to unlock it!`,
        'warn'
      );
      this.emit();
      return;
    }
    q.status = 'active';
    // Reveal the quest's target dungeon on the Overworld Hex Map when a quest giver sends you there!
    const ow = this.state.world.overworld;
    if (ow && q.dungeonId && DUNGEON_HEXES[q.dungeonId]) {
      const dh = DUNGEON_HEXES[q.dungeonId];
      if (!ow.discoveredDungeons.includes(q.dungeonId)) {
        ow.discoveredDungeons.push(q.dungeonId);
      }
      const key = hexKey(dh.q, dh.r);
      if (!ow.exploredHexes.includes(key)) {
        ow.exploredHexes.push(key);
      }
    }
    // Retroactively complete immediately if the boss, monsters, relic, or depth was ALREADY accomplished!
    const alreadyDone = this.syncRetroactiveQuestCompletion(q);
    if (alreadyDone) {
      sfx.play('quest');
      this.addLog(
        `Accepted Quest: "${q.title}" — already accomplished! You can Claim your reward immediately!`,
        'gold'
      );
    } else {
      this.addLog(`Accepted Quest: "${q.title}" from ${q.giverName}.`, 'gold');
    }
    this.emit();
  }

  public claimQuestReward(questId: string): void {
    const q = this.state.world.quests[questId];
    if (!q || q.status !== 'completed') return;

    // Remove quest relic from pack if retrieve_relic
    if (q.objectiveType === 'retrieve_relic') {
      const idx = this.state.pack.findIndex(
        (i) => i.templateId === q.targetId || i.questId === q.id
      );
      if (idx !== -1) this.state.pack.splice(idx, 1);
    }

    q.status = 'claimed';
    if (this.state.world.pinnedQuestId === q.id) {
      this.state.world.pinnedQuestId = null;
    }
    const crownMult = getCrownRewardMultiplier(this.getReputation('crown'));
    const payoutGp = Math.round(q.rewardGp * crownMult);
    this.state.treasuryGp += payoutGp;

    for (const h of this.getLivingHeroes()) {
      const gained = Math.round(q.rewardXpEach * getPrimeReqXpMultiplier(h));
      h.xp += gained;
    }

    let itemText = '';
    if (q.rewardItemId) {
      const item = instantiateNamedItem(q.rewardItemId);
      if (item) {
        item.identified = true;
        this.state.pack.push(item);
        itemText = ` + ${item.name}`;
      }
    }
    if (q.rewardSupplies) {
      const supParts: string[] = [];
      if (q.rewardSupplies.holyWaterVials) {
        this.state.supplies.holyWaterVials =
          (this.state.supplies.holyWaterVials ?? 0) + q.rewardSupplies.holyWaterVials;
        supParts.push(`+${q.rewardSupplies.holyWaterVials} Holy Water`);
      }
      if (q.rewardSupplies.rations) {
        this.state.supplies.rations += q.rewardSupplies.rations;
        supParts.push(`+${q.rewardSupplies.rations} Rations`);
      }
      if (q.rewardSupplies.healPotions) {
        for (let i = 0; i < q.rewardSupplies.healPotions; i++) {
          const pot = instantiateNamedItem('potion_heal');
          if (pot) {
            pot.identified = true;
            this.state.pack.push(pot);
          }
        }
        supParts.push(`+${q.rewardSupplies.healPotions} Potion(s) of Healing`);
      }
      if (supParts.length > 0) {
        itemText += ` · ${supParts.join(', ')}`;
      }
    }

    sfx.play('quest');
    this.addLog(
      `Quest Complete: "${q.title}"! Claimed ${payoutGp} GP${payoutGp > q.rewardGp ? ' (Crown Bonus!)' : ''}, +${q.rewardXpEach} XP each${itemText}!`,
      'gold'
    );
    // Award faction standing matching the quest's regional sponsor!
    const qLower = `${q.id} ${q.title} ${q.townId}`.toLowerCase();
    this.adjustReputation('crown', 12);
    if (q.townId === 'kota_hutan' || qLower.includes('rahasia') || qLower.includes('elven') || qLower.includes('sylvan')) {
      this.adjustReputation('sylvan_elves', 16);
    } else if (q.townId === 'specularum' || qLower.includes('veiled') || qLower.includes('guild') || qLower.includes('merchant')) {
      this.adjustReputation('merchants', 14);
    } else if (qLower.includes('crypt') || qLower.includes('undead') || qLower.includes('cult') || qLower.includes('dawn') || qLower.includes('chapel')) {
      this.adjustReputation('dawn_church', 15);
    } else if (qLower.includes('wizard') || qLower.includes('amber') || qLower.includes('quasqueton') || qLower.includes('arcane')) {
      this.adjustReputation('arcane_collegium', 14);
    } else {
      this.adjustReputation('rangers', 12);
    }
    this.emit();
  }

  public getIdentifyCost(): number {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.temple.level ?? 1;
    const base = lv >= 3 ? 10 : lv === 2 ? 15 : 25;
    const towerLv = town?.buildings.mage_tower?.level ?? 0;
    const afterTower = towerLv >= 2 ? Math.max(5, Math.floor(base * 0.5)) : base;
    const churchMult = getChurchDiscountMultiplier(this.getReputation('dawn_church'));
    return Math.max(5, Math.round(afterTower * churchMult));
  }

  public restInTown(): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const tavernLv = town.buildings.tavern.level;
    const festBefore = getCalendarDate(this.state.world.day).activeFestival;
    const rawFee = tavernLv >= 2 ? 0 : this.getAvailableTownGp() >= 5 ? 5 : 0;
    const fee = festBefore?.tavernDiscount ? Math.floor(rawFee * festBefore.tavernDiscount) : rawFee;
    this.spendTownGold(fee);
    this.advanceWorldDay();
    this.state.world.timeOfDay = 'dawn';

    const festNow = getCalendarDate(this.state.world.day).activeFestival ?? festBefore;
    const festPerks: string[] = [];
    if (festNow?.freeRestRations) {
      this.state.supplies.rations += festNow.freeRestRations;
      festPerks.push(`+${festNow.freeRestRations} Rations`);
    }
    if (festNow?.freeRestTorches) {
      this.state.supplies.torches += festNow.freeRestTorches;
      festPerks.push(`+${festNow.freeRestTorches} Torches`);
    }
    if ((town.buildings.bakery?.level ?? 0) >= 3) {
      this.state.supplies.heartyRations = (this.state.supplies.heartyRations ?? 0) + 1;
      festPerks.push('+1 Hearty Ration (Granary)');
    }

    const healAllTown = (list: PartyMember[]) => {
      for (const m of list) {
        if (!m.alive && m.unconscious) {
          m.alive = true;
          m.unconscious = false;
        }
        if (!m.alive) continue;
        m.hp = m.maxHp;
        m.spellsRemaining = [...m.spellsMemorized];
        m.fleeing = false;
        m.guarding = false;
        m.poisoned = false;
        m.diseased = false;
        m.paralyzedRounds = 0;
        m.blindedRounds = 0;
        m.silencedRounds = 0;
        m.stenchedRounds = 0;
        m.laughingRounds = 0;
        m.snaredRounds = 0;
        m.diminishedRounds = 0;
        m.shieldBuffRounds = 0;
        m.protEvilRounds = 0;
        m.mirrorImages = 0;
        m.invisible = false;
        m.stealthed = false;
        m.blessCombatRounds = 0;
        m.fearWardRounds = 0;
      }
    };
    healAllTown(this.state.party);
    if (town.houseRoster) healAllTown(town.houseRoster);

    town.tavernRecruits = rollTavernRecruits(
      hashSeed(this.state.world.seed, `tavern:${town.id}:day${this.state.world.day}`),
      6,
      town.buildings.tavern.level
    );

    const festNote = festPerks.length > 0 && festNow ? ` [${festNow.name}: ${festPerks.join(' & ')}!]` : '';
    sfx.play('heal');
    this.triggerSleepTransition(
      town.buildings.tavern.name,
      `HP fully healed · Poison cured · Spells memorized${festPerks.length > 0 ? ` · ${festPerks.join(' & ')}` : ''}`
    );
    this.addLog(
      (fee > 0
        ? `Rested overnight at ${town.buildings.tavern.name} (${fee} GP). Wounds healed, poison cured & spells memorized.`
        : `Rested free of charge at ${town.buildings.tavern.name}. HP healed, spells memorized & new travelers arrived.`) + festNote,
      festPerks.length > 0 ? 'gold' : 'good'
    );
    const tavernBanter = generateCampfireBanter(this.state.party, {
      weather: this.getWeather(),
      townName: town.name,
      lastFallenName: this.state.fallen[0]?.name,
      isCamp: false,
    });
    if (tavernBanter) this.addLog(tavernBanter, 'normal');
    this.emit();
    this.snapshotSafeTownBackup();
  }

  public trainWeaponMastery(memberId: string, weaponId: string): void {
    const member = this.state.party.find((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (!member || !member.heroClass) return;
    if ((member.masteryPoints ?? 0) <= 0) {
      this.addLog(`${member.name} has no Weapon Mastery points available. Level up to earn more!`, 'warn');
      this.emit();
      return;
    }
    const key = getMasteryWeaponKey(weaponId);
    const w = WEAPONS[key];
    if (!w || !w.allowedClasses.includes(member.heroClass)) return;
    if (!member.weaponMastery) member.weaponMastery = {};
    const curr = member.weaponMastery[key] ?? 0;
    if (curr >= 3) {
      this.addLog(`${member.name} has already mastered the ${w.name}!`, 'normal');
      this.emit();
      return;
    }
    member.weaponMastery[key] = curr + 1;
    member.masteryPoints = (member.masteryPoints ?? 1) - 1;
    const next = getMasteryBonuses(member, key);
    sfx.play('levelup');
    this.addLog(
      `${member.name} attains ${next.rankName.toUpperCase()} Mastery with ${w.name} (+${next.hitBonus} Hit/+${next.dmgBonus} Dmg${next.critMinRoll === 19 ? ', Crit 19-20' : ''}${next.acParryBonus ? ', +1 AC Parry' : ''})!`,
      'gold'
    );
    this.emit();
  }

  public hasCarousedToday(): boolean {
    return this.state.world.lastCarouseDay === this.state.world.day;
  }

  public carouseInTown(tier: 'modest' | 'grand'): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) return;

    if (this.hasCarousedToday()) {
      this.addLog(
        `Your band has already feasted on Day ${this.state.world.day} — wait until tomorrow (rest, delve, or travel) to carouse again!`,
        'warn'
      );
      this.emit();
      return;
    }

    const fest = getCalendarDate(this.state.world.day).activeFestival;
    const baseCost = tier === 'grand' ? 300 : 100;
    const cost = fest?.tavernDiscount ? Math.round(baseCost * fest.tavernDiscount) : baseCost;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to host a ${tier} feast at ${town.buildings.tavern.name}.`, 'warn');
      this.emit();
      return;
    }

    this.state.world.lastCarouseDay = this.state.world.day;
    this.state.world.timeOfDay = 'night';

    const rawXp =
      tier === 'grand'
        ? 220 + rollDice(4, 40)
        : 60 + rollDice(2, 25);
    const baseXp = fest?.carouseXpBonus ? Math.round(rawXp * (1 + fest.carouseXpBonus)) : rawXp;

    for (const h of heroes) {
      const gained = Math.round(baseXp * getPrimeReqXpMultiplier(h));
      h.xp += gained;
    }

    // Classic OSR Carousing Mishap / Boon Table (1d8)!
    const eventRoll = rollDie(8);
    let eventNote = '';
    if (eventRoll === 1) {
      this.state.supplies.oilFlasks += 2;
      eventNote = 'A drunken alchemist gifts you 2 Flasks of Oil!';
    } else if (eventRoll === 2) {
      this.state.supplies.torches += 4;
      eventNote = 'The innkeeper tosses in 4 pitch-soaked Torches for the road.';
    } else if (eventRoll === 3) {
      this.state.pack.push({
        id: `car_${Date.now().toString(36)}`,
        category: 'potion',
        templateId: 'potion_heal',
        name: 'Potion of Healing',
        identified: true,
        weightCn: 10,
        valueGp: 50,
        potionEffect: 'heal',
      });
      eventNote = 'A grateful bard leaves a Potion of Healing at your table!';
    } else if (eventRoll === 4) {
      for (const h of heroes) {
        if (h.hp > 1) h.hp -= 1;
        h.xp += 35;
      }
      eventNote = 'A midnight tavern brawl earns bruised knuckles (-1 HP) and +35 Bonus XP in legend!';
    } else if (eventRoll === 5) {
      town.tavernRecruits = rollTavernRecruits(
        hashSeed(this.state.world.seed, `carouse:${this.state.world.day}`),
        6,
        Math.min(3, town.buildings.tavern.level + 1)
      );
      eventNote = 'Your tales attract seasoned adventurers to the Tavern roster!';
    } else if (eventRoll === 6) {
      const ow = this.getOverworldState();
      const hidden = Object.keys(DUNGEON_HEXES).find((did) => !ow.discoveredDungeons.includes(did));
      if (hidden && DUNGEON_HEXES[hidden]) {
        ow.discoveredDungeons.push(hidden);
        const pos = DUNGEON_HEXES[hidden];
        if (!ow.exploredHexes.includes(hexKey(pos.q, pos.r))) ow.exploredHexes.push(hexKey(pos.q, pos.r));
        const dName = this.state.world.dungeons[hidden]?.name ?? hidden;
        eventNote = `A tipsy cartographer sketches ${dName} (${pos.q},${pos.r}) onto your Overworld Atlas!`;
      } else {
        this.state.supplies.heartyRations = (this.state.supplies.heartyRations ?? 0) + 3;
        eventNote = 'A generous baker slips 3 Hearty Trail Rations into your pack!';
      }
    } else if (eventRoll === 7) {
      const rebate = Math.round(cost * 0.45);
      this.state.treasuryGp += rebate;
      eventNote = `Hot dice! You win back +${rebate} GP at the hearthstone gambling table!`;
    } else {
      for (const m of this.state.party) {
        if (m.alive && m.kind === 'hireling') m.morale = Math.min(12, m.morale + 1);
      }
      eventNote = 'Locals toast your band until dawn — hireling morale rises (+1) and spirits soar!';
    }

    sfx.play('quest');
    this.addLog(
      `Caroused at ${town.buildings.tavern.name} (${cost} GP): +${baseXp} XP each! ${eventNote}`,
      'gold'
    );
    this.emit();
  }

  public getDiceHandsLeftToday(): number {
    const town = getCurrentTown(this.state);
    if (!town) return 0;
    const used = Number(this.getWorldFlag(`dice_hands_${town.id}_${this.state.world.day}`) ?? 0);
    return Math.max(0, 3 - used);
  }

  public startDragonsBones(wagerGp: number): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    if (this.getDiceHandsLeftToday() <= 0) {
      this.addLog('The tavern dice table has closed for the night (3 hands/day). Come back tomorrow!', 'warn');
      this.emit();
      return;
    }
    if (!this.spendTownGold(wagerGp)) {
      this.addLog(`Need ${wagerGp} GP to ante up at Dragon’s Bones.`, 'warn');
      this.emit();
      return;
    }
    const used = Number(this.getWorldFlag(`dice_hands_${town.id}_${this.state.world.day}`) ?? 0);
    this.setWorldFlag(`dice_hands_${town.id}_${this.state.world.day}`, used + 1);

    const hasLuck = this.getLivingHeroes().some((h) => h.heroClass === 'thief' || h.heroClass === 'halfling');
    const houseTarget = rollDie(6) + rollDie(6) + 5; // 7..17 (avg 12)
    this.activeDiceGame = {
      wagerGp,
      playerScore: 0,
      rolls: [],
      lastRoll: null,
      houseTarget,
      luckRerollAvailable: hasLuck,
      doublePayout: false,
      status: 'playing',
      message: `Ante ${wagerGp} GP paid! Beat the House’s hidden cup (typically 10–16) without rolling a 7 or Snake Eyes!`,
    };
    sfx.play('chest');
    this.emit();
  }

  public rollDragonsBones(): void {
    const g = this.activeDiceGame;
    if (!g || g.status !== 'playing') return;
    const d1 = rollDie(6);
    const d2 = rollDie(6);
    const sum = d1 + d2;
    g.lastRoll = [d1, d2];
    g.rolls.push([d1, d2]);

    if (d1 === 1 && d2 === 1) {
      g.status = 'busted';
      g.message = `SNAKE EYES (1+1)!! Dragon’s Curse claims your ${g.wagerGp} GP wager!`;
      sfx.play('alarm');
      this.addLog(`Dragon’s Bones: Rolled Snake Eyes (1+1) and lost ${g.wagerGp} GP!`, 'warn');
    } else if (sum === 7) {
      g.status = 'busted';
      g.message = `SEVEN OUT (${d1}+${d2})! The tavern hazard busts your hand — ${g.luckRerollAvailable ? 'use Lucky Reroll or fold!' : `lost ${g.wagerGp} GP!`}`;
      sfx.play('alarm');
      if (!g.luckRerollAvailable) {
        this.addLog(`Dragon’s Bones: Rolled a 7 (${d1}+${d2}) and busted for ${g.wagerGp} GP.`, 'warn');
      }
    } else if (d1 === 6 && d2 === 6) {
      g.playerScore += 18;
      g.doublePayout = true;
      g.message = `BOXCARS (6+6)!! DRAGON’S HOARD (+18 pts, Score ${g.playerScore}) — Hold now for 3× payout!`;
      sfx.play('levelup');
    } else {
      g.playerScore += sum;
      g.message = `Rolled [${d1}]+[${d2}] = +${sum} (Total: ${g.playerScore}). Roll again or Hold?`;
      sfx.play('turn');
    }
    this.emit();
  }

  public rerollDragonsBones(): void {
    const g = this.activeDiceGame;
    if (!g || !g.luckRerollAvailable || g.status !== 'busted') return;
    g.luckRerollAvailable = false;
    g.status = 'playing';
    g.rolls.pop();
    g.message = 'Thief/Halfling sleight-of-hand & luck saves the cup! Rolling fresh bones...';
    this.rollDragonsBones();
  }

  public holdDragonsBones(): void {
    const g = this.activeDiceGame;
    if (!g || g.status !== 'playing' || g.playerScore <= 0) return;
    if (g.playerScore >= g.houseTarget) {
      const mult = g.doublePayout ? 3 : 2;
      const winGp = g.wagerGp * mult;
      this.state.treasuryGp += winGp;
      g.status = 'won';
      let extraNote = '';
      if (g.wagerGp >= 50 && Math.random() < 0.35) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'potion',
          templateId: 'potion_healing',
          name: 'Potion of Healing',
          identified: true,
          weightCn: 10,
          valueGp: 50,
          potionEffect: 'heal',
        });
        extraNote = ' + a stunned patron tosses in a Potion of Healing!';
      }
      g.message = `YOU WIN!! Your ${g.playerScore} beats the House’s ${g.houseTarget} — pocketed +${winGp} GP${extraNote}`;
      sfx.play('levelup');
      this.addLog(`DRAGON’S BONES WIN! Scored ${g.playerScore} vs House ${g.houseTarget} — won ${winGp} GP${extraNote}`, 'gold');
    } else {
      g.status = 'lost';
      g.message = `House reveals ${g.houseTarget} against your ${g.playerScore} — better luck next cup!`;
      sfx.play('alarm');
      this.addLog(`Dragon’s Bones: Held at ${g.playerScore}, beaten by House ${g.houseTarget} (-${g.wagerGp} GP).`, 'warn');
    }
    this.emit();
  }

  public isTownFestivalActive(): boolean {
    const town = getCurrentTown(this.state);
    if (!town) return false;
    if (getCalendarDate(this.state.world.day).activeFestival) return true;
    return (this.state.world.events ?? []).some(
      (e) =>
        e.effect === 'festival_discount' &&
        (!e.townId || e.townId === town.id) &&
        (!e.expiresDay || this.state.world.day <= e.expiresDay)
    );
  }

  public enterFestivalTourney(mode: 'melee' | 'archery'): void {
    const town = getCurrentTown(this.state);
    if (!town || !this.isTownFestivalActive()) return;
    const day = this.state.world.day;
    const flagKey = `fest_tourney_${town.id}_${day}`;
    if (this.getWorldFlag(flagKey)) {
      this.addLog('Your champion already competed in today’s Festival Tourney!', 'warn');
      this.emit();
      return;
    }
    const entryGp = 25;
    if (!this.spendTownGold(entryGp)) {
      this.addLog(`Need ${entryGp} GP entry wager for the Festival Tourney.`, 'warn');
      this.emit();
      return;
    }
    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) return;
    const champ =
      mode === 'archery'
        ? [...heroes].sort((a, b) => b.abilities.dex - a.abilities.dex)[0]
        : [...heroes].sort((a, b) => getMemberAttackBonus(b, true) - getMemberAttackBonus(a, true))[0];
    const statBonus =
      mode === 'archery'
        ? abilityMod(champ.abilities.dex) + champ.baseAttackBonus
        : getMemberAttackBonus(champ, true);
    const roll = rollDie(20);
    const total = roll + statBonus;
    this.setWorldFlag(flagKey, true);

    if (total >= 15) {
      const prizeGp = 150;
      const prizeXp = 120;
      this.state.treasuryGp += prizeGp;
      for (const h of heroes) h.xp += Math.round(prizeXp * getPrimeReqXpMultiplier(h));
      for (const m of this.state.party) {
        if (m.alive && m.kind === 'hireling') m.morale = Math.min(12, m.morale + 1);
      }
      sfx.play('levelup');
      this.addLog(
        `FESTIVAL CHAMPION!! ${champ.name} wins the ${mode === 'archery' ? 'Grand Archery Contest' : 'Borderland Melee Tourney'} (1d20=${roll} + ${statBonus} = ${total})! Won +${prizeGp} GP, +${prizeXp} XP each & +1 Hireling Morale!`,
        'gold'
      );
      this.adjustReputation('crown', 8);
      this.adjustReputation('merchants', 5);
      this.recordChronicle(
        'hero',
        `${champ.name} Crowned Festival Champion at ${town.name}`,
        `Cheering crowds hailed ${champ.name} after a triumphant ${mode === 'archery' ? 'Grand Archery' : 'Borderland Melee'} tourney victory.`
      );
    } else {
      const consolationGp = 35;
      const consolationXp = 45;
      this.state.treasuryGp += consolationGp;
      for (const h of heroes) h.xp += consolationXp;
      sfx.play('chest');
      this.addLog(
        `Hard-fought Festival ${mode === 'archery' ? 'Archery' : 'Melee'} bout (${champ.name}: 1d20=${roll} + ${statBonus} = ${total} vs DC 15) — crowd cheers your runner-up finish (+${consolationGp} GP & +${consolationXp} XP each)!`,
        'good'
      );
    }
    this.emit();
  }

  public buyFestivalCurio(): void {
    const town = getCurrentTown(this.state);
    if (!town || !this.isTownFestivalActive()) return;
    const day = this.state.world.day;
    const flagKey = `fest_curio_${town.id}_${day}`;
    if (this.getWorldFlag(flagKey)) {
      this.addLog('You already claimed today’s Traveling Festival Bazaar curio!', 'warn');
      this.emit();
      return;
    }
    const cost = 90;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP for the Festival Bazaar Curio.`, 'warn');
      this.emit();
      return;
    }
    const rng = new SeededRng(hashSeed(this.state.world.seed, `fest_bazaar:${town.id}:${day}`));
    const rareSpells: SpellId[] = ['web', 'invisibility', 'mirror-image', 'fireball', 'haste', 'dispel-magic', 'knock'];
    const picked = rng.pick(rareSpells);
    const spDef = SPELLS[picked];
    const scrollItem: InventoryItem = {
      id: makeId('scroll'),
      category: 'scroll',
      templateId: `scroll_${picked}`,
      name: `Festival Scroll of ${spDef.name}`,
      identified: true,
      weightCn: 5,
      valueGp: 110 * spDef.level,
      spellId: picked,
    };
    this.state.pack.push(scrollItem);
    this.state.supplies.heartyRations = (this.state.supplies.heartyRations ?? 0) + 2;
    this.setWorldFlag(flagKey, true);
    sfx.play('chest');
    this.addLog(
      `Festival Bazaar (${cost} GP): Acquired ${scrollItem.name} (cast or copy to Spellbook!) + 2 Honeyed Festival Rations!`,
      'magic'
    );
    this.emit();
  }

  public claimFestivalBlessing(): void {
    const town = getCurrentTown(this.state);
    if (!town || !this.isTownFestivalActive()) return;
    const day = this.state.world.day;
    const flagKey = `fest_bless_${town.id}_${day}`;
    if (this.getWorldFlag(flagKey)) {
      this.addLog('Your band already received today’s Festival Sacred Blessing.', 'warn');
      this.emit();
      return;
    }
    for (const m of this.getLivingParty()) {
      m.hp = m.maxHp;
      m.poisoned = false;
      m.diseased = false;
      if (m.kind === 'hero') m.blessedDelve = true;
    }
    this.setWorldFlag(flagKey, true);
    sfx.play('heal');
    this.addLog(
      `FESTIVAL BLESSING! Full HP restored, ailments cured, and +1 ATK / +1 Saves granted for your next delve!`,
      'gold'
    );
    this.emit();
  }

  public getBlessingCost(): number {
    if (getCalendarDate(this.state.world.day).activeFestival?.freeChapelBless) return 0;
    const town = getCurrentTown(this.state);
    const base = (town?.buildings.temple.level ?? 1) >= 2 ? 75 : 100;
    const churchMult = getChurchDiscountMultiplier(this.getReputation('dawn_church'));
    return Math.max(15, Math.round(base * churchMult));
  }

  public donateForBlessing(): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const cost = this.getBlessingCost();
    if (this.getAvailableTownGp() < cost) {
      this.addLog(`Need ${cost} GP to tithe for the Blessing of Dawn.`, 'warn');
      this.emit();
      return;
    }
    if (this.getLivingParty().every((m) => m.blessedDelve)) {
      this.addLog('Your party already carries the Blessing of Dawn for your next delve!', 'normal');
      this.emit();
      return;
    }
    this.spendTownGold(cost);
    for (const m of this.getLivingParty()) {
      m.blessedDelve = true;
    }
    sfx.play('turn');
    this.addLog(
      `Tithed ${cost} GP at ${town.buildings.temple.name} — Party receives Blessing of Dawn (+1 Attack & +1 Saving Throws for next delve)!`,
      'gold'
    );
    this.adjustReputation('dawn_church', 6);
    this.emit();
  }

  public levelUpHero(memberId: string): LevelUpReport | null {
    if (this.state.world.currentLocation.kind !== 'town') {
      this.addLog('Return to a Town to train and level up!', 'warn');
      this.emit();
      return null;
    }
    const member = this.state.party.find((m) => m.id === memberId);
    if (!member || !canLevelUp(member) || !member.heroClass) return null;

    const oldLevel = member.level;
    const oldTitle = getClassTitle(member);
    const oldMaxHp = member.maxHp;
    const oldAtk = member.baseAttackBonus;
    const oldSaves = getSavingThrows(member);
    const oldScrollCap = getScrollCaseCapacity(member);
    const hasTools = Boolean(this.state.supplies.hasThievesTools);
    const oldThief = member.heroClass === 'thief' ? getThiefSkills(member, hasTools, false) : null;

    // Apply pure B/X level-up immediately (locks HP roll so modal cannot be save-scummed!)
    const res = applyLevelUp(member);

    const newSaves = getSavingThrows(member);
    const newScrollCap = getScrollCaseCapacity(member);
    const newThief = member.heroClass === 'thief' ? getThiefSkills(member, hasTools, false) : null;

    const saveDiffs: LevelUpReport['saveDiffs'] = [
      { label: 'Death / Poison', oldVal: oldSaves.deathPoison, newVal: newSaves.deathPoison },
      { label: 'Wands', oldVal: oldSaves.wands, newVal: newSaves.wands },
      { label: 'Paralysis / Stone', oldVal: oldSaves.paralysisStone, newVal: newSaves.paralysisStone },
      { label: 'Dragon Breath', oldVal: oldSaves.breath, newVal: newSaves.breath },
      { label: 'Spells / Rods', oldVal: oldSaves.spells, newVal: newSaves.spells },
    ];

    let turnUndeadNote: string | undefined;
    if (member.heroClass === 'cleric') {
      if (res.newLevel === 2) {
        turnUndeadNote = 'Auto-Turn (T) Skeletons · Turn Ghouls (9+) · Turn 3 HD Wights (11+)';
      } else if (res.newLevel === 3) {
        turnUndeadNote = 'Turn Ghouls (7+) · Turn 3 HD Wights (9+) · Turn 4 HD Wights (11+)';
      } else if (res.newLevel === 4) {
        turnUndeadNote = 'Auto-Destroy (D) Skeletons · Auto-Turn (T) Ghouls · Turn 3 HD Wights (7+)';
      } else if (res.newLevel === 5) {
        turnUndeadNote = 'Auto-Destroy (D) Ghouls · Auto-Turn (T) 3 HD Wights · Turn 5 HD Undead (9+)';
      } else if (res.newLevel >= 6) {
        turnUndeadNote = 'Auto-Destroy (D) 3 HD Wights · Auto-Turn (T) 4 HD Wights · Turn 5 HD Lords (7+)';
      }
    }

    sfx.play('levelup');
    this.addLog(
      `${member.name} reaches Level ${res.newLevel} (${res.newTitle})! Rolled 1d${res.hitDie} (${res.hpRoll})${res.conMod >= 0 ? `+${res.conMod}` : res.conMod} CON → +${res.hpGained} Max HP (now ${member.maxHp}).`,
      'gold'
    );
    this.recordHeroChronicle(member, `Reached Level ${res.newLevel} (${res.newTitle}).`);
    this.checkPartyBonds();
    const newlyUnlocked = Object.values(this.state.world.quests).filter(
      (q) => q.status === 'available' && getQuestRecommendedLevel(q) === res.newLevel
    );
    if (newlyUnlocked.length > 0) {
      this.addLog(
        `NEW CONTRACTS UNLOCKED (Level ${res.newLevel})! ${newlyUnlocked.length} new Borderland quest${newlyUnlocked.length === 1 ? '' : 's'} now open on Town Quest Boards & with local patrons!`,
        'gold'
      );
    }
    this.emit();

    return {
      memberId: member.id,
      name: member.name,
      heroClass: member.heroClass,
      oldLevel,
      newLevel: res.newLevel,
      oldTitle,
      newTitle: res.newTitle,
      hitDie: res.hitDie,
      hpRoll: res.hpRoll,
      conMod: res.conMod,
      hpGained: res.hpGained,
      oldMaxHp,
      newMaxHp: member.maxHp,
      oldAtk,
      newAtk: member.baseAttackBonus,
      saveDiffs,
      thiefDiffs:
        oldThief && newThief
          ? {
              openLocks: [oldThief.openLocksPct, newThief.openLocksPct],
              findTraps: [oldThief.findRemoveTrapsPct, newThief.findRemoveTrapsPct],
              stealth: [oldThief.stealthPct, newThief.stealthPct],
              pickPockets: [oldThief.pickPocketsPct, newThief.pickPocketsPct],
              hearNoise: [oldThief.hearNoiseIn6, newThief.hearNoiseIn6],
              backstab: [oldThief.backstabMult, newThief.backstabMult],
            }
          : undefined,
      scrollCaseDiff:
        oldScrollCap !== newScrollCap ? [oldScrollCap, newScrollCap] : undefined,
      turnUndeadNote,
      newSlots: res.newSlots,
      masteryPointsAvailable: member.masteryPoints ?? 0,
    };
  }

  public applyLevelUpChoices(
    memberId: string,
    opts: {
      weaponKey?: string;
      slotChoices?: Array<{ slotIndex: number; spellId: SpellId; learnToBook?: boolean }>;
    }
  ): void {
    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (!member) return;

    if (opts.slotChoices && opts.slotChoices.length > 0) {
      const slotLevels = getSpellSlotLevels(member);
      for (const sc of opts.slotChoices) {
        const slotLv = slotLevels[sc.slotIndex];
        const spellDef = SPELLS[sc.spellId];
        if (!slotLv || !spellDef || spellDef.level > slotLv) continue;
        // Strict B/X Spell-Hunter: only spells already inscribed in the caster's Spellbook can be prepared!
        if (member.spellbook.includes(sc.spellId)) {
          while (member.spellsMemorized.length <= sc.slotIndex) {
            member.spellsMemorized.push(sc.spellId);
          }
          member.spellsMemorized[sc.slotIndex] = sc.spellId;
          member.spellsRemaining = [...member.spellsMemorized];
        }
      }
    }

    if (opts.weaponKey && opts.weaponKey !== 'save') {
      this.trainWeaponMastery(memberId, opts.weaponKey);
    } else {
      this.emit();
    }
  }

  public getSpellCopyCost(spellId: SpellId): number {
    const def = SPELLS[spellId];
    if (!def) return 0;
    const inTown = this.state.world.currentLocation.kind === 'town';
    const town = inTown ? getCurrentTown(this.state) : null;
    if (town && (town.buildings.mage_tower?.level ?? 0) >= 1) {
      return 0; // Free rare inks at any built Mage's Tower!
    }
    const base = 50 * def.level;
    return this.hasPartyBackstoryPerk('scribe_ink') ? Math.max(10, Math.round(base * 0.75)) : base;
  }

  public copyPackScrollToSpellbook(
    memberId: string,
    itemId: string
  ): { ok: boolean; message: string; tone: 'good' | 'warn' | 'magic' } {
    const member = this.state.party.find((m) => m.id === memberId && m.alive && isArcaneCaster(m));
    if (!member) {
      const msg = 'Select a living Magic-User or Elf to copy arcane scrolls!';
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    const idx = this.state.pack.findIndex((i) => i.id === itemId && i.category === 'scroll' && i.spellId);
    if (idx === -1) return { ok: false, message: 'Scroll not found in pack.', tone: 'warn' };
    const item = this.state.pack[idx];
    const spId = item.spellId!;
    const def = SPELLS[spId];
    if (!def || def.school !== 'arcane') {
      const msg = 'Only Arcane scrolls can be copied into an Arcane Spellbook.';
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    if (member.spellbook.includes(spId)) {
      const msg = `${member.name} already knows ${def.name} in their Spellbook.`;
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    const cost = this.getSpellCopyCost(spId);
    const inTown = this.state.world.currentLocation.kind === 'town';
    if (cost > 0) {
      const paid = inTown ? this.spendTownGold(cost) : this.spendDungeonGold(cost);
      if (!paid) {
        const msg = `Need ${cost} GP for rare scribing inks to copy ${def.name} (free at a Mage’s Tower!).`;
        this.addLog(msg, 'warn');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
    }
    this.state.pack.splice(idx, 1);
    member.spellbook.push(spId);
    sfx.play('levelup');
    const msg = `${member.name} copied ${def.name} (Lv ${def.level}) from the scroll into their Spellbook${cost > 0 ? ` (${cost} GP inks)` : ' (Free at Mage’s Tower)'}!`;
    this.addLog(msg, 'magic');
    this.recordHeroChronicle(member, `Copied ${def.name} (Lv ${def.level}) from a scroll.`);
    this.checkPartyBonds({ spellLearnedMemberId: member.id });
    this.emit();
    return { ok: true, message: msg, tone: 'magic' };
  }

  public copyCaseScrollToSpellbook(
    memberId: string,
    scrollIdx: number
  ): { ok: boolean; message: string; tone: 'good' | 'warn' | 'magic' } {
    const member = this.state.party.find((m) => m.id === memberId && m.alive && isArcaneCaster(m));
    if (!member) return { ok: false, message: 'Only Magic-Users and Elves can copy arcane scrolls.', tone: 'warn' };
    const spId = member.scrolls[scrollIdx];
    const def = spId ? SPELLS[spId] : undefined;
    if (!spId || !def || def.school !== 'arcane') return { ok: false, message: 'Scroll unavailable.', tone: 'warn' };
    if (member.spellbook.includes(spId)) {
      const msg = `${member.name} already knows ${def.name} in their Spellbook.`;
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    const cost = this.getSpellCopyCost(spId);
    const inTown = this.state.world.currentLocation.kind === 'town';
    if (cost > 0) {
      const paid = inTown ? this.spendTownGold(cost) : this.spendDungeonGold(cost);
      if (!paid) {
        const msg = `Need ${cost} GP for rare scribing inks to copy ${def.name} (free at a Mage’s Tower!).`;
        this.addLog(msg, 'warn');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
    }
    member.scrolls.splice(scrollIdx, 1);
    member.spellbook.push(spId);
    sfx.play('levelup');
    const msg = `${member.name} consumed their ${def.name} scroll to permanently inscribe it into their Spellbook${cost > 0 ? ` (${cost} GP inks)` : ' (Free at Mage’s Tower)'}!`;
    this.addLog(msg, 'magic');
    this.recordHeroChronicle(member, `Inscribed ${def.name} (Lv ${def.level}) from scroll case.`);
    this.checkPartyBonds({ spellLearnedMemberId: member.id });
    this.emit();
    return { ok: true, message: msg, tone: 'magic' };
  }

  public copyEnemySpellbookSpell(
    memberId: string,
    itemId: string,
    spellId: SpellId
  ): { ok: boolean; message: string; tone: 'good' | 'warn' | 'magic' } {
    const member = this.state.party.find((m) => m.id === memberId && m.alive && isArcaneCaster(m));
    if (!member) {
      const msg = 'Select a living Magic-User or Elf tab above to study captured Spellbooks!';
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    const book = this.state.pack.find((i) => i.id === itemId && i.spellbookSpells?.includes(spellId));
    const def = SPELLS[spellId];
    if (!book || !def || def.school !== 'arcane') {
      return { ok: false, message: 'Spell not found in that grimoire.', tone: 'warn' };
    }
    if (member.spellbook.includes(spellId)) {
      const msg = `${member.name} already has ${def.name} inscribed.`;
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }
    const cost = this.getSpellCopyCost(spellId);
    const inTown = this.state.world.currentLocation.kind === 'town';
    if (cost > 0) {
      const paid = inTown ? this.spendTownGold(cost) : this.spendDungeonGold(cost);
      if (!paid) {
        const msg = `Need ${cost} GP for rare inks to transcribe ${def.name} from ${book.name} (free at a Mage’s Tower!).`;
        this.addLog(msg, 'warn');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
    }
    member.spellbook.push(spellId);
    sfx.play('levelup');
    const msg = `${member.name} studied ${book.name} and transcribed ${def.name} (Lv ${def.level})${cost > 0 ? ` (${cost} GP inks)` : ' (Free at Mage’s Tower)'}!`;
    this.addLog(msg, 'magic');
    this.recordHeroChronicle(member, `Transcribed ${def.name} (Lv ${def.level}) from ${book.name}.`);
    this.checkPartyBonds({ spellLearnedMemberId: member.id });
    this.emit();
    return { ok: true, message: msg, tone: 'magic' };
  }

  public setMemorizedSpell(memberId: string, slotIndex: number, spellId: SpellId): void {
    if (this.state.world.currentLocation.kind !== 'town') {
      this.addLog('Spells may only be memorized while resting in Town.', 'warn');
      this.emit();
      return;
    }
    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (!member) return;
    const slotLevels = getSpellSlotLevels(member);
    const maxSlots = slotLevels.length;
    if (slotIndex < 0 || slotIndex >= maxSlots) return;
    if (!member.spellbook.includes(spellId)) return;

    const slotLv = slotLevels[slotIndex] ?? 1;
    const spellLv = SPELLS[spellId]?.level ?? 1;
    if (spellLv > slotLv) {
      this.addLog(
        `${SPELLS[spellId].name} is a Level ${spellLv} spell and requires a Level ${spellLv}+ spell slot!`,
        'warn'
      );
      this.emit();
      return;
    }

    while (member.spellsMemorized.length < maxSlots) {
      member.spellsMemorized.push(spellId);
    }
    member.spellsMemorized[slotIndex] = spellId;
    member.spellsRemaining = [...member.spellsMemorized];
    this.addLog(
      `${member.name} memorizes ${SPELLS[spellId].name} (Slot ${slotIndex + 1} · Lv ${slotLv}).`,
      'magic'
    );
    this.emit();
  }

  public getRemoveCurseCost(): number {
    const town = getCurrentTown(this.state);
    return (town?.buildings.temple.level ?? 1) >= 2 ? 100 : 150;
  }

  public removeCurseInTown(memberId: string): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (!member || (!member.weaponCursed && !member.backupWeaponCursed && !member.pitCursed)) return;
    const cost = this.getRemoveCurseCost();
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP for the Chapel's Remove Curse rite!`, 'warn');
      this.emit();
      return;
    }
    if (member.weaponCursed) {
      member.weaponCursed = false;
      if (member.weaponDisplayName) {
        member.weaponDisplayName = member.weaponDisplayName.replace('[CURSED]', '[Purified]');
      }
    }
    if (member.backupWeaponCursed) {
      member.backupWeaponCursed = false;
      if (member.backupWeaponDisplayName) {
        member.backupWeaponDisplayName = member.backupWeaponDisplayName.replace('[CURSED]', '[Purified]');
      }
    }
    if (member.pitCursed) {
      member.pitCursed = false;
    }
    sfx.play('heal');
    this.addLog(
      `The Chapel performs REMOVE CURSE (${cost} GP) — all dark hexes & curses on ${member.name} are lifted!`,
      'magic'
    );
    this.emit();
  }

  public hasHeardRumorToday(): boolean {
    const town = getCurrentTown(this.state);
    return Boolean(town && town.lastRumorDay === this.state.world.day);
  }

  public grantNextTreasureMap(sourceLabel: string): boolean {
    const ow = this.getOverworldState();
    if (!ow.foundTreasureMaps) ow.foundTreasureMaps = [];
    if (!ow.dugTreasureMaps) ow.dugTreasureMaps = [];
    const next = OVERWORLD_TREASURE_MAPS.find(
      (m) => !ow.foundTreasureMaps!.includes(m.id) && !ow.dugTreasureMaps!.includes(m.id)
    );
    if (!next) return false;
    ow.foundTreasureMaps.push(next.id);
    sfx.play('quest');
    this.addLog(
      `TREASURE MAP FOUND (${sourceLabel})!! "${next.title}" — Clue: "${next.clue}" (Check Overworld Map to hunt it down!)`,
      'gold'
    );
    return true;
  }

  public digTreasureCache(): void {
    const ow = this.getOverworldState();
    const foundIds = ow.foundTreasureMaps ?? [];
    const dugIds = ow.dugTreasureMaps ?? [];
    const mapHere = OVERWORLD_TREASURE_MAPS.find(
      (m) =>
        foundIds.includes(m.id) &&
        !dugIds.includes(m.id) &&
        m.q === ow.partyHex.q &&
        m.r === ow.partyHex.r
    );
    if (!mapHere) return;
    if (!ow.dugTreasureMaps) ow.dugTreasureMaps = [];
    ow.dugTreasureMaps.push(mapHere.id);

    this.state.treasuryGp += mapHere.rewardGp;
    const heroes = this.getLivingHeroes();
    const xpEach = heroes.length > 0 ? Math.max(25, Math.floor(mapHere.rewardGp / heroes.length)) : 0;
    for (const h of heroes) {
      h.xp += Math.round(xpEach * getPrimeReqXpMultiplier(h));
    }
    if (mapHere.bonusOil) this.state.supplies.oilFlasks += mapHere.bonusOil;

    let itemName = '';
    if (mapHere.rewardItemId) {
      const item = instantiateNamedItem(mapHere.rewardItemId);
      if (item) {
        item.identified = true;
        this.state.pack.push(item);
        itemName = ` & ${item.name}`;
      }
    } else if (mapHere.rewardScrollId) {
      const sp = SPELLS[mapHere.rewardScrollId];
      if (sp) {
        const scroll: InventoryItem = {
          id: makeId('scroll'),
          category: 'scroll',
          templateId: `scroll_${mapHere.rewardScrollId}`,
          name: `Buried Scroll of ${sp.name}`,
          identified: true,
          weightCn: 5,
          valueGp: 120 * sp.level,
          spellId: mapHere.rewardScrollId,
        };
        this.state.pack.push(scroll);
        itemName = ` & ${scroll.name}`;
      }
    }

    sfx.play('levelup');
    this.addLog(
      `BURIED CACHE UNEARTHED!! "${mapHere.title}" yields +${mapHere.rewardGp} GP, +${xpEach} XP each${itemName}!`,
      'gold'
    );
    this.recordChronicle(
      'world',
      `Unearthed ${mapHere.title}`,
      `Following a weathered treasure map, your company dug up a forgotten Borderland cache worth ${mapHere.rewardGp} GP${itemName}.`
    );
    const cacheEffects = [`+${mapHere.rewardGp} GP`, `+${xpEach} XP per hero`];
    if (mapHere.bonusOil) cacheEffects.push(`+${mapHere.bonusOil} Oil Flask(s)`);
    if (itemName) cacheEffects.push(`Acquired ${itemName.replace(/^ & /, '')}`);
    this.onDiscoveryModal?.({
      icon: '⛏️',
      eyebrow: 'BURIED TREASURE CACHE UNEARTHED',
      title: mapHere.title,
      body: `Shovels bite into iron-bound wood beneath the roots! Following the map’s cryptic clue ("${mapHere.clue}"), your band pries open a long-forgotten Borderland hoard.`,
      effects: cacheEffects,
      tone: 'gold',
    });
    this.emit();
  }

  public buyTavernRumor(): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    if (town.lastRumorDay === this.state.world.day) {
      this.addLog(`You've already pumped the patrons for rumors on Day ${this.state.world.day} — check back tomorrow!`, 'warn');
      this.emit();
      return;
    }
    const cost = 10;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to buy a round of ale and listen for rumors.`, 'warn');
      this.emit();
      return;
    }

    town.lastRumorDay = this.state.world.day;
    if (!town.rumorsHeard) town.rumorsHeard = [];

    // Build genuine, actionable rumors directly from this town's connected dungeons!
    const pool: string[] = [];
    for (const did of town.connectedDungeonIds) {
      const d = this.state.world.dungeons[did];
      if (!d) continue;
      const f1 = getOrGenerateFloor(d, 1);

      const hasLever = (f1.props ?? []).some((p) => p.kind === 'lever' && !p.used);
      if (hasLever) {
        pool.push(`"A veteran delver swears a wall lever on Floor 1 of ${d.name} raises a barred iron shortcut portcullis."`);
      }

      const hasSecret = f1.tiles.some((row) => row.includes('door_secret'));
      if (hasSecret) {
        pool.push(`"Tap the masonry on Floor 1 of ${d.name} — old maps mark a concealed secret passage there!"`);
      }

      const hasGoblinoids = f1.monsters.some((m) => m.alive && this.getMonsterFaction(m) === 'goblinoid');
      const hasUndead = f1.monsters.some((m) => m.alive && this.getMonsterFaction(m) === 'undead');
      if (hasGoblinoids && hasUndead) {
        pool.push(`"Goblinoids and the Restless Dead despise each other inside ${d.name} — bribe goblins with Rations or incite them against the dead!"`);
      } else if (hasGoblinoids) {
        pool.push(`"The goblin bands of ${d.name} are greedy and starving — a charismatic leader can Parley or trade Iron Rations for safe passage."`);
      }

      if (d.theme === 'ruins' || d.theme === 'crypt') {
        pool.push(`"Grave-robbers warn that Barrow Wights shrug off mundane steel (half dmg) — bring a Silvered Dagger/Mace from the Outfitter or magic steel!"`);
      }

      const hasBarrel = (f1.props ?? []).some((p) => p.kind === 'oil_barrel' && !p.used);
      if (hasBarrel) {
        pool.push(`"Raiders stockpiled volatile pitch-oil casks inside ${d.name} — shoot or ignite one from afar for a 3x3 blast!"`);
      }

      if (!d.bossDefeated) {
        pool.push(`"Heavy golden idols worth over 1,000 GP rest in the deep vaults of ${d.name} — hire a Porter if you hope to haul one out alive!"`);
      }

      // Authentic B1: In Search of the Unknown — 20-Entry Quasqueton Legend Table!
      if (d.id === 'caverns_of_quasqueton') {
        pool.push(
          '"Quasqueton was built by the legendary warrior Rogahn the Fearless and the wizard Zelligar the Unknown—both vanished fighting northern barbarians years ago."',
          '"Legends speak of a glittering Room of Pools inside Quasqueton: one heals the wounded, another turns gold to smoke, and one steals your very voice!"',
          '"Watch for false doors and sudden drafting winds in Rogahn’s stronghold—closing doors in the Armory corridor can snuff every torch you carry."',
          '"They say Zelligar kept a hoard of gold in his Wizard’s Annex—yet fools who grabbed it watched the whole pile vanish into thin air!"',
          '"In the lower caverns of Quasqueton sits a glowing Mystical Stone—chipping and tasting a shard grants wild permanent boons... or bizarre curses!"',
          '"A vast Bat Cavern opens to the night sky below Quasqueton. Go at dusk or night when the bats are out hunting—by day, torchlight drives them into a frenzy!"',
          '"Beware the dead-end corridor outside Rogahn’s Implement Room—an iron portcullis slams shut behind careless delvers!"',
          '"Rumors tell of two identical crystal rooms in Quasqueton that quietly swap delvers between corridors to baffle mapmakers."',
          '"A hidden back exit cave leads straight out of Quasqueton’s lower caverns onto the hillside—if you can find its secret rock latch."',
          '"Old tavern tale: a giant purple worm slumbers beneath Quasqueton’s throne!" (Sounds suspiciously like tall tavern gossip...)',
          '"Advisor Marevak kept a trapped mahogany desk behind a secret door off the Room of Pools—stuffed with curios and scrolls."',
          '"Beware lifelike wax statues guarding a deep cavern hoard—touch a single coin and the painted berserkers swing real steel!"'
        );
      }

      // Authentic B2: The Keep on the Borderlands — 20-Entry Rumor Table!
      if (d.id === 'caverns_of_chaos' || d.id === 'borderlands_wilds') {
        pool.push(
          '"A wealthy merchant was captured by monsters in the Caves of Chaos and will handsomely reward his rescuers!"',
          '"Tribes of different creatures live in different caves along the ravine—and they hate each other almost as much as humans!"',
          '"An Ogre in the middle caves hires out as a mercenary to the Goblins—word is anyone who outbids their 20 GP sack can buy him off!"',
          '"A magic wand was lost deep in the Caves of Chaos—some say swallowed whole in a storage corridor!"',
          '"If you get lost in the high labyrinth, beware the eater of men—a fierce Minotaur guards royal treasure there."',
          '"Beware the blood-stained altars in the darkest upper shrine—their vessels carry a terrible curse."',
          '"A fair maiden is imprisoned in the deepest cells of the Caves!" (Wait—is she truly a maiden...?)',
          '"Bree-yark is goblin-language for ‘we surrender’!" (Actually, old scouts snicker—it’s the goblin battle alarm!)',
          '"Beware of treachery from within your own party! Even a smiling priest at the Keep may not be what he seems..."',
          '"The big dog-men (Gnolls) live high up the ravine, while hordes of tiny dog-men (Kobolds) infest the lowest northern cave."',
          '"Lizard-men lurk in a muddy mound out in the southern fens, and an elf vanished near the tamarack spiders’ woods."',
          '"Beware the Mad Hermit of the northern woods—he greets travelers like a holy man while his pet mountain lion stalks from above!"',
          '"There is more than one tribe of Orcs in the Caves of Chaos—and rumor says a hidden chamber links their lairs!"'
        );
      }

      // Authentic B3: Palace of the Silver Princess Rumors & Legends of Haven!
      if (d.id === 'palace_of_silver_princess') {
        pool.push(
          '"Three things can smash the Ruby Eye of Arik: three crystal notes on the Ice Harp, two silver dragon statuettes, or the dark Ruby Sword itself!"',
          '"The Palace gatehouse bars intruders with a twin portcullis marked ‘A+B’—both guardroom levers must be thrown together to lift the iron grille!"',
          '"Beware the Palace Garden on the upper level! Under the blood-red sky, the roses drink blood and the bushes shoot deadly thorns—carry fire!"',
          '"Do NOT pilfer Princess Argenta’s personal chambers or jewel bath—the Protectors watch closely, and honest rescuers win Haven’s Silver Honor Medal!"',
          '"A crazed palace guard named Travis hoards stolen gems in the lower east cells—his loot was stolen from monsters and traitors, fair game to recover!"',
          '"Silver weapons or enchanted blades are vital in the upper Summoning Room—Catharandamus’s loyal bodyguard Alha is a fierce werewolf!"',
          '"Not every guardian in the marble halls is solid flesh—if your blades pass harmlessly through a black knight or red guards, dare to reach out and disbelieve!"',
          '"Beware friendly ‘survivors’ on the upper level—both nimble cutpurses and a deadly shapechanging Doppelganger prowl Mirabilis’s quarters!"'
        );
      }

      // Authentic B4: The Lost City (Cynidicea) Rumors & Desert Caravan Legends!
      if (d.id === 'lost_city_cynidicea') {
        pool.push(
          '"Half-buried beneath the southern dunes rises the five-tiered Step-Pyramid of Cynidicea—topped by three giant bronze statues of Gorm, Usamigaras, and Madarua."',
          '"Three rival masked brotherhoods—Golden Masks of Gorm, Silver Masks of Usamigaras, and Bronze Masks of Madarua—wage a silent war inside the pyramid against the degenerate Cult of Zargon!"',
          '"Wear the Golden Mask of Gorm near the upper Treasure Cage and the giant killer bees will let you walk right past their healing honey!"',
          '"Speak ‘By the great god Gorm’ before the crackling blue lightning door on Tier 3 to pass unharmed."',
          '"Beware King Alexander & Queen Zenobia’s ‘grand tomb’ on Tier 4—veteran thieves swear the glittering piles in the main room are counterfeit decoys hiding two secret real tombs!"',
          '"The ancient Cleric Demetrius left his spirit in a white robe on Tier 5—he guides honorable delvers straight to his evil twin brother Darius’s secret chamber!"',
          '"Down in the lowest catacombs lurks Zargon, a twelve-tentacled lizard horror with a single black horn—slaying its body isn’t enough unless you cast its Black Horn into the volcanic Eye of Zargon!"',
          '"On the lower tiers, grinning Hellhounds sit beside a pile of copper coins—toss a few coins on the pile and they’ll let you climb down the ladder in peace!"'
        );
      }

      // Authentic B5: Horror on the Hill (1983) Table 1 Rumors from The Lion's Den in Guido's Fort!
      if (d.id === 'horror_on_the_hill') {
        pool.push(
          '"Old Timer swears there’s a ruined monastery atop The Hill—built by ancient monks who dug a maze of cellars deep into the volcanic rock!"',
          '"Fire-breathing monster lurks in the deepest caves beneath The Hill—bring a Ring of Fire Resistance if you value your skin!"',
          '"Man-eating ghouls prowl the Haunted Graveyard beside the ruined monastery and the twisting lower labyrinth!"',
          '"A strange cottage sits on the slopes of The Hill—folks whisper an evil witch lives there and makes bargains that come due back in Guido’s Fort!"',
          '"Some drunks at the Lion’s Den claim an army of ten thousand orcs marches from The Hill, though scouts only ever spotted hobgoblins and goblins!"',
          '"Watch out for bright glowing steam vents on The Hill—scalding Steam Weevils and rock-shelled Lava Lizards nest right inside the geothermal cracks!"',
          '"Down in the Labyrinth beneath the Hobgoblin King’s hall, a mad berserker calls himself ‘Emperor Derywinki III’—kneel respectfully if you don’t want a fight!"',
          '"A veteran warrior supposedly fell in a side cavern right behind the Red Dragon’s lair—clutching a magical Dragonslayer blade and a secret back door!"'
        );
      }

      // Authentic B6: The Veiled Society (1984) Specularum Rumors from The Golden Griffin!
      if (d.id === 'veiled_society') {
        pool.push(
          '"Keep your steel peace-bound inside Specularum’s gates—Duke Stefan’s guard hangs anyone caught shedding blood with an unbound blade!"',
          '"House Radu controls the harbor moneylenders, House Torenescu clings to The Hill, and upstart Baron Vorloi is stealing Radu shipping routes!"',
          '"None of the three noble houses—Radu, Torenescu, or Vorloi—have red hair. If a red-haired killer strikes during the Festival of Lucor, look to the docks!"',
          '"Sweet brown wine from Trouscan Estates only arrives on Radu ships—and Aristo on Vinter’s Lane keeps the ledger of every buyer!"',
          '"Goodwife Thanato swears voices and scraping shovels echo right beneath her root cellar in Old Town!"',
          '"Black-hooded men of the Veiled Society meet behind a hidden curtain at a dockside tavern called the Blue Water Mead Hall!"',
          '"Beware a sweet, hypnotic perfume glowing down a side tunnel beneath the Mead Hall—a carnivorous Sirenflower lures the unwary into its barbed vines; burn its root with Oil!"'
        );
      }
    }

    const fresh = pool.filter((r) => !town.rumorsHeard!.includes(r));
    const chosen =
      fresh.length > 0
        ? fresh[Math.floor(Math.random() * fresh.length)]
        : pool.length > 0
          ? pool[Math.floor(Math.random() * pool.length)]
          : '"Press [L] to Listen at closed doors before barging in — and watch the floor for hairline trap seams!"';

    if (!town.rumorsHeard.includes(chosen)) {
      town.rumorsHeard.unshift(chosen);
      if (town.rumorsHeard.length > 6) town.rumorsHeard.pop();
    }

    sfx.play('quest');
    this.addLog(`Tavern Rumor (${cost} GP): ${chosen}`, 'gold');
    if (Math.random() < 0.3) {
      this.grantNextTreasureMap(`${town.name} Tavern Patron`);
    }
    this.emit();
  }

  public swapMemberWeapon(memberId: string): void {
    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (!member || !member.backupWeaponId) {
      this.addLog('No backup weapon equipped to swap.', 'normal');
      this.emit();
      return;
    }
    if (member.weaponCursed) {
      this.addLog(
        `CURSED! ${member.weaponDisplayName ?? 'The weapon'} refuses to leave ${member.name}'s hand — visit the Chapel for Remove Curse!`,
        'danger'
      );
      this.emit();
      return;
    }
    const prevId = member.weaponId;
    const prevBonus = member.weaponMagicBonus ?? 0;
    const prevName = member.weaponDisplayName;
    const prevTrait = member.weaponTrait;
    const prevCursed = member.weaponCursed;

    member.weaponId = member.backupWeaponId;
    member.weaponMagicBonus = member.backupWeaponMagicBonus ?? 0;
    member.weaponDisplayName = member.backupWeaponDisplayName;
    member.weaponTrait = member.backupWeaponTrait;
    member.weaponCursed = member.backupWeaponCursed;

    member.backupWeaponId = prevId;
    member.backupWeaponMagicBonus = prevBonus;
    member.backupWeaponDisplayName = prevName;
    member.backupWeaponTrait = prevTrait;
    member.backupWeaponCursed = prevCursed;

    const nowW = getMemberWeapon(member);
    const label = member.weaponDisplayName ?? `${nowW.name}${member.weaponMagicBonus ? ` +${member.weaponMagicBonus}` : ''}`;
    this.addLog(`${member.name} swaps to ${label}!`, 'normal');
    this.emit();
  }

  public identifyPackItem(itemId: string): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const item = this.state.pack.find((i) => i.id === itemId);
    if (!item || item.identified) return;
    const cost = this.getIdentifyCost();
    if (!this.spendTownGold(cost)) {
      this.addLog(`The Chapel Sage charges ${cost} GP to identify mysterious relics.`, 'warn');
      this.emit();
      return;
    }
    item.identified = true;
    this.addLog(`Sage identifies relic (${cost} GP): ${item.name}!`, 'magic');
    this.emit();
  }

  public sellPackItem(itemId: string): void {
    if (this.state.world.currentLocation.kind !== 'town') return;
    const idx = this.state.pack.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.state.pack.splice(idx, 1)[0];

    // Heavy Dungeon Treasure Idols sell at 100% value AND award B/X Treasure XP split across living heroes!
    if (item.trait === 'heavy_idol') {
      const payout = item.valueGp;
      this.state.treasuryGp += payout;
      const heroes = this.getLivingHeroes();
      const xpEach = heroes.length > 0 ? Math.max(1, Math.floor(payout / heroes.length)) : 0;
      for (const h of heroes) {
        const fastMult = this.hasHeroBackstoryPerk(h, 'fast_learner') ? 1.05 : 1;
        h.xp += Math.max(1, Math.round(xpEach * getPrimeReqXpMultiplier(h) * fastMult));
      }
      sfx.play('quest');
      this.addLog(
        `Appraised & sold ${item.name} for ${payout} GP — +${xpEach} Treasure XP per hero!`,
        'gold'
      );
      this.checkPartyBonds();
      this.emit();
      return;
    }

    // Merchants won't pay thousands for an unappraised mystery relic — identify at the Chapel Sage first!
    const marketMult = this.getMarketSellBonusMult();
    const smugglerMult = this.hasPartyBackstoryPerk('merchant_eye') ? 1.1 : 1.0;
    const basePayout = !item.identified
      ? Math.min(50, Math.max(5, Math.floor(item.valueGp * 0.5)))
      : Math.max(5, Math.floor(item.valueGp * 0.5));
    const payout = Math.max(5, Math.round(basePayout * marketMult * smugglerMult));
    this.state.treasuryGp += payout;
    const bonusNote =
      (marketMult > 1 ? ` (+${Math.round((marketMult - 1) * 100)}% Market Hall)` : '') +
      (smugglerMult > 1 ? ' (+10% Smuggler)' : '');
    this.addLog(
      `Sold ${item.identified ? item.name : (item.unidentifiedName ?? item.name)} for ${payout} GP${!item.identified ? ' (unidentified appraisal)' : ''}${bonusNote}.`,
      'gold'
    );
    this.checkPartyBonds();
    this.emit();
  }

  public useOrEquipPackItem(
    itemId: string,
    memberId: string
  ): { ok: boolean; message: string; tone: 'good' | 'warn' | 'magic' } {
    const idx = this.state.pack.findIndex((i) => i.id === itemId);
    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (idx === -1 || !member) {
      return { ok: false, message: 'Item or hero not found.', tone: 'warn' };
    }
    const item = this.state.pack[idx];

    if (item.category === 'potion') {
      item.identified = true;
      this.state.pack.splice(idx, 1);
      let msg = '';
      if (item.potionEffect === 'heal') {
        const celHeal = getCelestialAlignment(this.state.world.day)?.healBonus ?? 0;
    const heal = rollDie(6) + 1 + celHeal;
        const before = member.hp;
        member.hp = Math.min(member.maxHp, member.hp + heal);
        member.paralyzedRounds = 0;
        sfx.play('heal');
        this.vfx.spawnHealCrosses(member.x, member.y);
        this.spawnFloat(member.x, member.y, `+${member.hp - before} HP`, '#58c96b');
        msg = `${member.name} drinks ${item.name} (+${member.hp - before} HP)!`;
        this.addLog(msg, 'good');
      } else if (item.potionEffect === 'antidote') {
        member.poisoned = false;
        member.diseased = false;
        const heal = rollDie(4);
        member.hp = Math.min(member.maxHp, member.hp + heal);
        sfx.play('heal');
        this.vfx.spawnHealCrosses(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'CURED!', '#58c96b');
        msg = `${member.name} drinks ${item.name} — poison & disease purged (+${heal} HP)!`;
        this.addLog(msg, 'good');
      } else if (item.potionEffect === 'invisibility') {
        member.invisible = true;
        sfx.play('magic');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'INVISIBLE!', '#67dcff');
        msg = `${member.name} quaffs the Potion of Invisibility and vanishes from sight (+4 ATK on first strike)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'stone_to_flesh') {
        member.petrified = false;
        member.paralyzedRounds = 0;
        member.hp = member.maxHp;
        sfx.play('heal');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'RESTORED!', '#ffe98a');
        msg = `${member.name} is bathed in Stone-to-Flesh Elixir — petrification shatters and full vitality returns!`;
        this.addLog(msg, 'gold');
      } else if (item.potionEffect === 'diminution') {
        member.diminishedRounds = Math.max(member.diminishedRounds ?? 0, 8);
        member.snaredRounds = 0;
        sfx.play('magic');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'TINY (+4 AC)!', '#b784ff');
        msg = `${member.name} quaffs the Potion of Diminution and shrinks to 6 inches tall (+4 AC for 8 rounds & slips free of snares)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'troll_regen') {
        member.hp = member.maxHp;
        member.poisoned = false;
        member.diseased = false;
        member.paralyzedRounds = 0;
        sfx.play('heal');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'FULL REGEN!', '#7cf59b');
        msg = `${member.name} applies Troll-Blood Regeneration Salve — wounds seal instantly (FULL HP & all ailments purged)!`;
        this.addLog(msg, 'gold');
      } else if (item.potionEffect === 'venom_haste') {
        member.hasteRounds = Math.max(member.hasteRounds ?? 0, 5);
        member.hp = Math.min(member.maxHp, member.hp + 3);
        sfx.play('magic');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'HASTED (5r)!', '#7ce2ff');
        msg = `${member.name} quaffs Spider-Silk Draught — nerves surge with Haste (double attacks for 5 rounds)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'silvery_elixir') {
        this.setWorldFlag('pit_silvery_ward', true);
        member.hp = Math.min(member.maxHp, member.hp + 4);
        sfx.play('magic');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'ACID WARD!', '#b8f0ff');
        msg = `${member.name} shares the Silvery Elixir — a shimmering film coats the party, granting immunity to the Pool of Purity's acid!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'control_tentacle') {
        this.setWorldFlag('pit_control_tentacle', true);
        const floorNow = getCurrentFloor(this.state);
        let banished = 0;
        if (floorNow) {
          for (const mon of floorNow.monsters) {
            if (mon.alive && mon.kind === 'giant_tentacle' && this.visibility.visible.has(`${mon.x},${mon.y}`)) {
              mon.alive = false;
              mon.hp = 0;
              banished += 1;
              this.spawnFloat(mon.x, mon.y, 'BANISHED!', '#ff85d0');
            }
          }
        }
        sfx.play('magic');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'CONTROL TENTACLE!', '#ff85d0');
        msg =
          banished > 0
            ? `${member.name} quaffs the Crimson Elixir — ${banished} Giant Tentacle(s) obey and withdraw into the mist!`
            : `${member.name} quaffs the Crimson Elixir — Palimdybis's tentacles bow to your command (safe chasm & elevator control)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'gaseous_form') {
        member.diminishedRounds = Math.max(member.diminishedRounds ?? 0, 10);
        member.invisible = true;
        sfx.play('magic');
        this.vfx.spawnHolyWave(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'GASEOUS FORM!', '#a8e6ff');
        msg = `${member.name} dissolves into silver vapor (+4 AC & spectral stealth for 10 rounds)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'levitate') {
        this.setWorldFlag('b7_levitate_ready', true);
        sfx.play('magic');
        this.spawnFloat(member.x, member.y, 'LEVITATING!', '#67dcff');
        msg = `${member.name} reads the Scroll of Levitate and rises smoothly into the air — able to reach high vaults & ceiling chains!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'perfume_cha') {
        member.abilities.cha = Math.max(member.abilities.cha, 18);
        sfx.play('magic');
        this.spawnFloat(member.x, member.y, 'CHA 18!', '#ff9ed2');
        msg = `${member.name} dabs Karelena’s Enchanted Perfume — radiant poise lifts their Charisma to 18!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'tower_wine_superb') {
        sfx.play('sleep');
        this.spawnFloat(member.x, member.y, 'WINE VISION!', '#c78cff');
        msg = `${member.name} sips Champagne du le Stomp (3132-N) and dreams vividly of a huge Black Opal hanging from a ceiling chain inside an empty room with a Silver Arch (Area 105)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'tower_wine_good') {
        sfx.play('sleep');
        this.spawnFloat(member.x, member.y, 'WINE VISION!', '#c78cff');
        msg = `${member.name} sips Red Dragon Crush (331422-W) and dreams of a stone Obelisk demanding the answer to three riddles (Area 96)!`;
        this.addLog(msg, 'magic');
      } else if (item.potionEffect === 'tower_wine_sour') {
        sfx.play('sleep');
        this.spawnFloat(member.x, member.y, 'WINE VISION!', '#c78cff');
        msg = `${member.name} grimaces at Sour Grapemash (14231241-S) and dreams of three giant stone dragon heads glaring at a smaller one-eyed dragon throne (Area 100)!`;
        this.addLog(msg, 'magic');
      }
      if (this.state.combat.active && this.state.combat.activeMemberId === member.id) {
        this.markMemberActed(member);
        this.checkCombatEndOrAdvance();
      }
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    // B7 Talisman of Rahasia: 3 charges of 10-round Anti-Evil-Magic Ward!
    if (item.trait === 'rahasia_ward') {
      item.identified = true;
      const chargesLeft = item.charges ?? 3;
      if (chargesLeft <= 0) {
        return { ok: false, message: 'The Talisman of Rahasia has spent all 3 charges and separated into mundane gold & jade.', tone: 'warn' };
      }
      item.charges = chargesLeft - 1;
      for (const h of this.getLivingParty()) {
        h.protEvilRounds = Math.max(h.protEvilRounds ?? 0, 10);
        h.fearWardRounds = Math.max(h.fearWardRounds ?? 0, 10);
      }
      this.setWorldFlag('b7_rahasia_ward_rounds', 10);
      sfx.play('turn');
      this.vfx.spawnHolyWave(member.x, member.y);
      this.spawnFloat(member.x, member.y, 'RAHASIA WARD!', '#ffe98a');
      const msg = `${member.name} speaks "RAHASIA!" — a 30-foot invisible circle of pure law shields the whole party from evil spells & hexes for 10 rounds! (${item.charges} charge(s) left)`;
      this.addLog(msg, 'gold');
      if (this.state.combat.active && this.state.combat.activeMemberId === member.id) {
        this.markMemberActed(member);
        this.checkCombatEndOrAdvance();
      }
      this.emit();
      return { ok: true, message: msg, tone: 'magic' };
    }

    // Charged Classic B2 Wands, Staves & Glowing Fire Beetle Glands!
    if (item.trait === 'paralyze_wand') {
      item.identified = true;
      const floor = getCurrentFloor(this.state);
      if (!floor) return { ok: false, message: 'Use the Wand of Paralyzation inside a dungeon!', tone: 'warn' };
      const targets = floor.monsters
        .filter((m) => m.alive && !m.undead && m.disposition !== 'truce' && this.visibility.visible.has(`${m.x},${m.y}`) && Math.hypot(m.x - member.x, m.y - member.y) <= 7)
        .slice(0, 2);
      if (targets.length === 0) {
        return { ok: false, message: 'No visible living foes within 7 tiles for the Wand of Paralyzation!', tone: 'warn' };
      }
      item.charges = Math.max(0, (item.charges ?? 7) - 1);
      sfx.play('magic');
      let held = 0;
      for (const t of targets) {
        this.spawnEffect('spell_arc', member.x, member.y, t.x, t.y, '#62e5ff', 320);
        if (rollDie(20) + t.hitDice < 14) {
          t.heldRounds = 3;
          held += 1;
          this.spawnFloat(t.x, t.y, 'PARALYZED!', '#62e5ff');
        } else {
          this.spawnFloat(t.x, t.y, 'SAVED', '#9aa7b8');
        }
      }
      const msg = `${member.name} zaps the Wand of Paralyzation (${item.charges} charges left) — ${held}/${targets.length} foe(s) frozen solid!`;
      if (item.charges <= 0) this.state.pack.splice(idx, 1);
      this.addLog(msg, 'magic');
      if (this.state.combat.active && this.state.combat.activeMemberId === member.id) {
        this.markMemberActed(member);
        this.checkCombatEndOrAdvance();
      }
      this.emit();
      return { ok: true, message: msg, tone: 'magic' };
    }
    if (item.trait === 'healing_staff') {
      item.identified = true;
      item.charges = Math.max(0, (item.charges ?? 10) - 1);
      const heal = rollDie(6) + 2;
      const before = member.hp;
      member.hp = Math.min(member.maxHp, member.hp + heal);
      member.paralyzedRounds = 0;
      member.poisoned = false;
      sfx.play('heal');
      this.vfx.spawnHealCrosses(member.x, member.y);
      this.spawnFloat(member.x, member.y, `+${member.hp - before} HP`, '#58c96b');
      const msg = `${member.name} taps the Staff of Healing (+${member.hp - before} HP, ${item.charges} charges left)!`;
      if (item.charges <= 0) this.state.pack.splice(idx, 1);
      this.addLog(msg, 'good');
      if (this.state.combat.active && this.state.combat.activeMemberId === member.id) {
        this.markMemberActed(member);
        this.checkCombatEndOrAdvance();
      }
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }
    if (item.trait === 'enemy_detect') {
      item.identified = true;
      const floor = getCurrentFloor(this.state);
      if (!floor) return { ok: false, message: 'Use the Wand of Enemy Detection inside a dungeon!', tone: 'warn' };
      item.charges = Math.max(0, (item.charges ?? 9) - 1);
      let pinged = 0;
      for (const m of floor.monsters) {
        if (m.alive && Math.hypot(m.x - member.x, m.y - member.y) <= 12) {
          floor.explored[m.y][m.x] = true;
          this.spawnFloat(m.x, m.y, 'FOE!', '#ff6e59');
          pinged += 1;
        }
      }
      for (const t of floor.traps) {
        if (!t.triggered && !t.disarmed && Math.hypot(t.x - member.x, t.y - member.y) <= 10) {
          t.detected = true;
          this.spawnFloat(t.x, t.y, 'TRAP!', '#ffd859');
        }
      }
      sfx.play('magic');
      const msg = `Wand of Enemy Detection pulses (${item.charges} charges left) — senses ${pinged} living/undead foe(s) within 12 tiles!`;
      if (item.charges <= 0) this.state.pack.splice(idx, 1);
      this.addLog(msg, 'magic');
      this.emit();
      return { ok: true, message: msg, tone: 'magic' };
    }
    if (item.trait === 'fire_gland') {
      item.identified = true;
      this.state.pack.splice(idx, 1);
      this.state.supplies.lightSpellTurns = (this.state.supplies.lightSpellTurns ?? 0) + 45;
      sfx.play('magic');
      this.spawnFloat(member.x, member.y, '+45 LIGHT!', '#ff9447');
      const msg = `${member.name} cracks a glowing Fire Beetle Gland — bright red light illuminates the party for 45 turns (no offhand needed)!`;
      this.addLog(msg, 'gold');
      this.recomputeVisibility();
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    // Classic B1 Trick / Cursed Loot handlers!
    if (item.templateId === 'cursed_scroll_cha') {
      item.identified = true;
      this.state.pack.splice(idx, 1);
      member.abilities.cha = Math.max(3, member.abilities.cha - 1);
      sfx.play('trap');
      this.spawnFloat(member.x, member.y, 'CURSED -1 CHA!', '#b784ff');
      const msg = `CURSED SCROLL! Wicked runes sear ${member.name}'s brow — Charisma permanently reduced to ${member.abilities.cha}!`;
      this.addLog(msg, 'danger');
      this.emit();
      return { ok: true, message: msg, tone: 'warn' };
    }
    if (item.trait === 'fake_magic') {
      item.identified = true;
      sfx.play('miss');
      this.spawnFloat(member.x, member.y, 'FIZZLE...', '#9aa7b8');
      const msg = `${member.name} waves the ${item.name} — a pathetic puff of violet sparks sputters out. It's a worthless fake!`;
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: true, message: msg, tone: 'warn' };
    }
    if (item.trait === 'devouring') {
      item.identified = true;
      const bite = rollDie(4);
      const eaten = Math.min(25, this.state.carriedGp + this.state.treasuryGp);
      if (eaten > 0) this.spendDungeonGold(eaten);
      sfx.play('trap');
      this.spawnFloat(member.x, member.y, `CHOMP -${bite}!`, '#ff5c5c');
      this.damagePartyMember(member, bite, 'Bag of Devouring');
      const msg = `BAG OF DEVOURING! The sack snaps at ${member.name}'s hand (-${bite} HP)${eaten > 0 ? ` and gulps down ${eaten} GP` : ''}!`;
      this.addLog(msg, 'danger');
      this.emit();
      return { ok: true, message: msg, tone: 'warn' };
    }

    if (item.category === 'scroll' && item.spellId) {
      if (item.spellId === 'cure-light-wounds') {
        this.state.pack.splice(idx, 1);
        const celHeal = getCelestialAlignment(this.state.world.day)?.healBonus ?? 0;
    const heal = rollDie(6) + 1 + celHeal;
        const before = member.hp;
        member.hp = Math.min(member.maxHp, member.hp + heal);
        member.paralyzedRounds = 0;
        sfx.play('heal');
        this.vfx.spawnHealCrosses(member.x, member.y);
        this.spawnFloat(member.x, member.y, `+${member.hp - before} HP`, '#58c96b');
        const msg = `Read Scroll of Cure Light Wounds on ${member.name} (+${member.hp - before} HP)!`;
        this.addLog(msg, 'magic');
        this.emit();
        return { ok: true, message: msg, tone: 'magic' };
      } else {
        if (!isArcaneCaster(member)) {
          const msg = `${member.name} cannot use arcane scrolls (Magic-User or Elf only).`;
          this.addLog(msg, 'warn');
          this.emit();
          return { ok: false, message: msg, tone: 'warn' };
        }
        const cap = getScrollCaseCapacity(member);
        if (member.scrolls.length >= cap) {
          const msg = `${member.name}'s Scroll Case is full (${member.scrolls.length}/${cap}).`;
          this.addLog(msg, 'warn');
          this.emit();
          return { ok: false, message: msg, tone: 'warn' };
        }
        this.state.pack.splice(idx, 1);
        member.scrolls.push(item.spellId);
        const msg = `${member.name} tucks ${item.name} into their Scroll Case (${member.scrolls.length}/${cap}) — ready to cast OR copy into their Spellbook!`;
        this.addLog(msg, 'magic');
        this.emit();
        return { ok: true, message: msg, tone: 'magic' };
      }
    }

    // Equip Weapons, Armor, Shields, Rings
    if (member.kind !== 'hero' || !member.heroClass) {
      const msg = `${member.name} (Hireling) cannot attune to magic gear — pick a Hero tab above!`;
      this.addLog(msg, 'warn');
      this.emit();
      return { ok: false, message: msg, tone: 'warn' };
    }

    if (item.category === 'trinket') {
      item.identified = true;
      if (member.trinketDisplayName || member.trinketTrait) {
        const oldTpl = member.trinketTemplateId ?? 'boots_of_silence';
        this.state.pack.push({
          id: makeId('item'),
          category: 'trinket',
          templateId: oldTpl,
          name: member.trinketDisplayName ?? 'Utility Relic',
          identified: true,
          magicBonus: member.trinketBonusAc ?? 0,
          trait: member.trinketTrait,
          weightCn: member.trinketTrait === 'revealing' ? 20 : 10,
          valueGp: member.trinketTrait === 'revealing' ? 3200 : 2800,
        });
      }
      member.trinketDisplayName = item.name;
      member.trinketTrait = item.trait;
      member.trinketBonusAc = item.magicBonus ?? 0;
      member.trinketTemplateId = item.templateId;
      this.state.pack.splice(idx, 1);
      sfx.play('quest');
      const msg = `${member.name} equips ${item.name} in the Gear / Boots slot (AC now ${getMemberAc(member)})!`;
      this.addLog(msg, 'magic');
      this.emit();
      return { ok: true, message: msg, tone: 'magic' };
    }

    if (item.category === 'ring') {
      item.identified = true;
      // Return previously worn magic ring/utility relic to pack instead of overwriting it
      if ((member.ringBonusAc ?? 0) > 0 || member.ringTrait) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'ring',
          templateId: 'ring_prot_1',
          name: member.ringDisplayName ?? `Ring of Protection +${member.ringBonusAc ?? 1}`,
          identified: true,
          magicBonus: member.ringBonusAc,
          trait: member.ringTrait,
          weightCn: member.ringTrait === 'revealing' ? 20 : member.ringTrait === 'silent_step' ? 10 : 2,
          valueGp: (member.ringBonusAc ?? 1) >= 2 ? 7500 : 3200,
        });
      }
      member.ringBonusAc = item.magicBonus ?? 1;
      member.ringDisplayName = item.name;
      member.ringTrait = item.trait;
      this.state.pack.splice(idx, 1);
      sfx.play('quest');
      const msg = `${member.name} equips ${item.name} (AC now ${getMemberAc(member)})!`;
      this.addLog(msg, 'magic');
      this.emit();
      return { ok: true, message: msg, tone: 'magic' };
    }

    if (item.category === 'shield') {
      if (!CLASS_META[member.heroClass].canUseShield) {
        const msg = `${member.name} (${getRoleLabel(member)}) cannot wield a shield.`;
        this.addLog(msg, 'warn');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
      item.identified = true;
      if (member.hasShield) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'shield',
          templateId: (member.shieldMagicBonus ?? 0) > 0 ? 'shield_1' : 'shield',
          name:
            member.shieldDisplayName ??
            ((member.shieldMagicBonus ?? 0) > 0 ? `Shield +${member.shieldMagicBonus}` : 'Shield'),
          identified: true,
          magicBonus: member.shieldMagicBonus ?? 0,
          weightCn: 60,
          valueGp: (member.shieldMagicBonus ?? 0) >= 2 ? 4400 : (member.shieldMagicBonus ?? 0) > 0 ? 2200 : 10,
        });
      }
      member.hasShield = true;
      member.shieldMagicBonus = item.magicBonus ?? 0;
      member.shieldDisplayName = item.name;
      this.state.pack.splice(idx, 1);
      sfx.play('quest');
      const twoHanded = getMemberWeapon(member).twoHanded;
      const msg = twoHanded
        ? `${member.name} straps on ${item.name} — NOTE: Stowed while wielding a 2-handed weapon!`
        : `${member.name} equips ${item.name} (AC now ${getMemberAc(member)})!`;
      this.addLog(msg, twoHanded ? 'warn' : 'magic');
      this.emit();
      return { ok: true, message: msg, tone: twoHanded ? 'warn' : 'magic' };
    }

    if (item.category === 'armor') {
      const baseId = ARMORS[item.templateId]
        ? item.templateId
        : (NAMED_ITEMS[item.templateId]?.baseTemplateId ?? item.templateId);
      const def = ARMORS[baseId];
      if (!def || !def.allowedClasses.includes(member.heroClass)) {
        const allowed = def ? def.allowedClasses.map((c) => CLASS_META[c].shortLabel).join('/') : '';
        const msg = `${member.name} (${getRoleLabel(member)}) cannot wear ${item.name}${allowed ? ` (Allowed: ${allowed})` : ''}.`;
        this.addLog(msg, 'warn');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
      item.identified = true;
      if (member.armorId !== 'unarmored') {
        const oldDef = ARMORS[member.armorId];
        if (oldDef) {
          this.state.pack.push({
            id: makeId('item'),
            category: 'armor',
            templateId: oldDef.id,
            name:
              member.armorDisplayName ??
              `${oldDef.name}${member.armorMagicBonus ? ` +${member.armorMagicBonus}` : ''}`,
            identified: true,
            magicBonus: member.armorMagicBonus ?? 0,
            trait: member.armorTrait,
            weightCn: oldDef.weightCn,
            valueGp: (member.armorMagicBonus ?? 0) >= 2 ? 8000 : (member.armorMagicBonus ?? 0) > 0 ? 3500 : oldDef.costGp,
          });
        }
      }
      member.armorId = def.id;
      member.armorMagicBonus = item.magicBonus ?? 0;
      member.armorDisplayName = item.name;
      member.armorTrait = item.trait ?? def.trait;
      this.state.pack.splice(idx, 1);
      sfx.play('quest');
      const msg = `${member.name} dons ${item.name} (AC now ${getMemberAc(member)})!`;
      this.addLog(msg, 'magic');
      this.emit();
      return { ok: true, message: msg, tone: 'magic' };
    }

    if (item.category === 'weapon') {
      const baseId = WEAPONS[item.templateId]
        ? item.templateId
        : (NAMED_ITEMS[item.templateId]?.baseTemplateId ?? item.templateId);
      const def = WEAPONS[baseId];
      if (!def || !def.allowedClasses.includes(member.heroClass)) {
        const allowed = def ? def.allowedClasses.map((c) => CLASS_META[c].shortLabel).join('/') : '';
        const msg = `${member.name} (${getRoleLabel(member)}) cannot wield ${item.identified ? item.name : (item.unidentifiedName ?? 'that weapon')}${allowed ? ` — Allowed: ${allowed}` : ''}.`;
        this.addLog(msg, 'warn');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
      if (member.weaponCursed) {
        const msg = `CURSED! ${member.weaponDisplayName ?? 'The cursed blade'} clings to ${member.name}'s hand — visit the Chapel for Remove Curse first!`;
        this.addLog(msg, 'danger');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
      item.identified = true;
      // If hero already had a backup weapon, return the old backup weapon to Pack so nothing is ever lost!
      if (member.backupWeaponId) {
        const oldBk = WEAPONS[member.backupWeaponId];
        if (oldBk) {
          this.state.pack.push({
            id: makeId('item'),
            category: 'weapon',
            templateId: oldBk.id,
            name:
              member.backupWeaponDisplayName ??
              `${oldBk.name}${member.backupWeaponMagicBonus ? ` +${member.backupWeaponMagicBonus}` : ''}`,
            identified: true,
            magicBonus: member.backupWeaponMagicBonus ?? 0,
            trait: member.backupWeaponTrait,
            cursed: member.backupWeaponCursed,
            weightCn: oldBk.weightCn,
            valueGp: (member.backupWeaponMagicBonus ?? 0) >= 2 ? 6500 : (member.backupWeaponMagicBonus ?? 0) > 0 ? 2400 : oldBk.costGp,
          });
        }
      }
      member.backupWeaponId = member.weaponId;
      member.backupWeaponMagicBonus = member.weaponMagicBonus ?? 0;
      member.backupWeaponDisplayName = member.weaponDisplayName;
      member.backupWeaponTrait = member.weaponTrait;
      member.backupWeaponCursed = member.weaponCursed;

      member.weaponId = def.id;
      member.weaponMagicBonus = item.magicBonus ?? 0;
      member.weaponDisplayName = item.name;
      member.weaponTrait = item.trait ?? def.trait;
      member.weaponCursed = Boolean(item.cursed);

      this.state.pack.splice(idx, 1);
      sfx.play(item.cursed ? 'trap' : 'quest');
      const msg = item.cursed
        ? `CURSED! ${member.name}'s fingers lock around ${item.name} — cannot unequip until Chapel Remove Curse!`
        : `${member.name} equips ${item.name} (ATK ${getMemberAttackBonus(member) >= 0 ? '+' : ''}${getMemberAttackBonus(member)})!`;
      this.addLog(msg, item.cursed ? 'danger' : 'magic');
      this.emit();
      return { ok: true, message: msg, tone: item.cursed ? 'warn' : 'magic' };
    }

    return { ok: false, message: 'Cannot equip that item.', tone: 'warn' };
  }

  public unequipSlotToPack(
    memberId: string,
    slot: 'weapon' | 'backup' | 'shield' | 'armor' | 'ring' | 'trinket'
  ): { ok: boolean; message: string; tone: 'good' | 'warn' | 'magic' } {
    const member = this.state.party.find((m) => m.id === memberId && m.alive);
    if (!member) return { ok: false, message: 'Hero not found.', tone: 'warn' };

    if (slot === 'shield') {
      if (!member.hasShield) return { ok: false, message: 'No shield equipped.', tone: 'warn' };
      const bonus = member.shieldMagicBonus ?? 0;
      const name = member.shieldDisplayName ?? (bonus > 0 ? `Shield +${bonus}` : 'Shield');
      this.state.pack.push({
        id: makeId('item'),
        category: 'shield',
        templateId: bonus > 0 ? 'shield_1' : 'shield',
        name,
        identified: true,
        magicBonus: bonus,
        weightCn: 60,
        valueGp: bonus >= 2 ? 4400 : bonus > 0 ? 2200 : 10,
      });
      member.hasShield = false;
      member.shieldMagicBonus = 0;
      member.shieldDisplayName = undefined;
      const msg = `${member.name} stows ${name} into the Expedition Pack (AC now ${getMemberAc(member)}).`;
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    if (slot === 'armor') {
      if (member.armorId === 'unarmored') {
        return { ok: false, message: 'No armor worn.', tone: 'warn' };
      }
      const def = ARMORS[member.armorId];
      const bonus = member.armorMagicBonus ?? 0;
      const name =
        member.armorDisplayName ??
        `${def?.name ?? 'Armor'}${bonus > 0 ? ` +${bonus}` : ''}`;
      if (def) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'armor',
          templateId: def.id,
          name,
          identified: true,
          magicBonus: bonus,
          weightCn: def.weightCn,
          valueGp: bonus >= 2 ? 8000 : bonus > 0 ? 3500 : def.costGp,
        });
      }
      member.armorId = 'unarmored';
      member.armorMagicBonus = 0;
      member.armorDisplayName = undefined;
      member.armorTrait = undefined;
      const msg = `${member.name} removes ${name} into the Pack (AC now ${getMemberAc(member)}).`;
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    if (slot === 'trinket') {
      if (!member.trinketDisplayName && !member.trinketTrait) {
        return { ok: false, message: 'No utility gear or boots equipped.', tone: 'warn' };
      }
      const name = member.trinketDisplayName ?? 'Utility Relic';
      const tpl = member.trinketTemplateId ?? 'boots_of_silence';
      this.state.pack.push({
        id: makeId('item'),
        category: 'trinket',
        templateId: tpl,
        name,
        identified: true,
        magicBonus: member.trinketBonusAc ?? 0,
        trait: member.trinketTrait,
        weightCn: member.trinketTrait === 'revealing' ? 20 : 10,
        valueGp: member.trinketTrait === 'revealing' ? 3200 : 2800,
      });
      member.trinketDisplayName = undefined;
      member.trinketTrait = undefined;
      member.trinketBonusAc = 0;
      member.trinketTemplateId = undefined;
      const msg = `${member.name} removes ${name} into the Pack (AC now ${getMemberAc(member)}).`;
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    if (slot === 'ring') {
      if ((member.ringBonusAc ?? 0) <= 0 && !member.ringTrait) return { ok: false, message: 'No ring worn.', tone: 'warn' };
      const bonus = member.ringBonusAc ?? 1;
      const name = member.ringDisplayName ?? `Ring of Protection +${bonus}`;
      this.state.pack.push({
        id: makeId('item'),
        category: 'ring',
        templateId: 'ring_prot_1',
        name,
        identified: true,
        magicBonus: bonus,
        trait: member.ringTrait,
        weightCn: member.ringTrait === 'revealing' ? 20 : member.ringTrait === 'silent_step' ? 10 : 2,
        valueGp: bonus >= 2 ? 7500 : 3200,
      });
      member.ringBonusAc = 0;
      member.ringDisplayName = undefined;
      member.ringTrait = undefined;
      const msg = `${member.name} removes ${name} into the Pack (AC now ${getMemberAc(member)}).`;
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    if (slot === 'backup') {
      if (!member.backupWeaponId) return { ok: false, message: 'No backup weapon.', tone: 'warn' };
      const def = WEAPONS[member.backupWeaponId];
      const bonus = member.backupWeaponMagicBonus ?? 0;
      const name =
        member.backupWeaponDisplayName ??
        `${def?.name ?? 'Weapon'}${bonus > 0 ? ` +${bonus}` : ''}`;
      if (def) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'weapon',
          templateId: def.id,
          name,
          identified: true,
          magicBonus: bonus,
          weightCn: def.weightCn,
          valueGp: bonus >= 2 ? 6500 : bonus > 0 ? 2400 : def.costGp,
        });
      }
      member.backupWeaponId = undefined;
      member.backupWeaponMagicBonus = 0;
      member.backupWeaponDisplayName = undefined;
      const msg = `${member.name} places ${name} into the Expedition Pack.`;
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    if (slot === 'weapon') {
      if (member.weaponCursed) {
        const msg = `CURSED! ${member.name} cannot let go of ${member.weaponDisplayName ?? 'the weapon'} — visit the Chapel for Remove Curse!`;
        this.addLog(msg, 'danger');
        this.emit();
        return { ok: false, message: msg, tone: 'warn' };
      }
      if (!member.backupWeaponId) {
        return {
          ok: false,
          message: `${member.name} needs a backup weapon (or another weapon in Pack) before unequipping their main hand.`,
          tone: 'warn',
        };
      }
      const def = WEAPONS[member.weaponId];
      const bonus = member.weaponMagicBonus ?? 0;
      const name =
        member.weaponDisplayName ??
        `${def?.name ?? 'Weapon'}${bonus > 0 ? ` +${bonus}` : ''}`;
      if (def) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'weapon',
          templateId: def.id,
          name,
          identified: true,
          magicBonus: bonus,
          weightCn: def.weightCn,
          valueGp: bonus >= 2 ? 6500 : bonus > 0 ? 2400 : def.costGp,
        });
      }
      // Promote backup weapon into main hand
      member.weaponId = member.backupWeaponId;
      member.weaponMagicBonus = member.backupWeaponMagicBonus ?? 0;
      member.weaponDisplayName = member.backupWeaponDisplayName;
      member.backupWeaponId = undefined;
      member.backupWeaponMagicBonus = 0;
      member.backupWeaponDisplayName = undefined;
      const msg = `${member.name} puts ${name} into the Pack and draws ${getMemberWeapon(member).name}.`;
      this.addLog(msg, 'normal');
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
    }

    return { ok: false, message: 'Unknown slot.', tone: 'warn' };
  }

  public buySupply(
    kind:
      | 'torch'
      | 'oil'
      | 'holy_water'
      | 'spikes'
      | 'pole'
      | 'thieves_tools'
      | 'crowbar'
      | 'rations'
      | 'potion_heal'
      | 'antidote'
  ): void {
    const basePrices: Record<typeof kind, number> = {
      torch: 1,
      oil: 2,
      holy_water: 25,
      spikes: 1,
      pole: 1,
      thieves_tools: 25,
      crowbar: 5,
      rations: 2,
      potion_heal: this.getPotionBasePrice('potion_heal'),
      antidote: this.getPotionBasePrice('antidote'),
    };
    const rawCost =
      kind === 'potion_heal' || kind === 'antidote' || kind === 'holy_water'
        ? this.getEffectivePrice(basePrices[kind])
        : this.getOutfitterPrice(basePrices[kind]);
    const fest = getCalendarDate(this.state.world.day).activeFestival;
    const cost =
      fest?.holySupplyHalfPrice && (kind === 'torch' || kind === 'holy_water')
        ? Math.max(1, Math.floor(rawCost * 0.5))
        : rawCost;
    if (kind === 'torch') {
      const cap = getMaxTorchCapacity(this.state);
      if (this.state.supplies.torches >= cap) {
        this.addLog(
          `Torch bundle full (${this.state.supplies.torches}/${cap} max)! Hire a Torch-Bearer or Porter for +4 capacity, or sell excess torches.`,
          'warn'
        );
        this.emit();
        return;
      }
    }
    if (kind === 'pole' && this.state.supplies.hasTenFootPole) {
      this.addLog('You already carry a 10-foot pole.', 'normal');
      this.emit();
      return;
    }
    if (kind === 'thieves_tools' && this.state.supplies.hasThievesTools) {
      this.addLog("You already carry a set of Thieves' Tools.", 'normal');
      this.emit();
      return;
    }
    if (kind === 'crowbar' && this.state.supplies.hasCrowbar) {
      this.addLog('You already carry an Iron Crowbar.', 'normal');
      this.emit();
      return;
    }

    if (!this.spendTownGold(cost)) {
      this.addLog(`Not enough gold (need ${cost} GP).`, 'warn');
      this.emit();
      return;
    }

    if (kind === 'rations') {
      this.state.supplies.rations += 4;
      this.addLog(`Bought 4 Iron Rations (${cost} GP) for in-dungeon Field Camps.`, 'normal');
      this.emit();
      return;
    }

    if (kind === 'antidote') {
      this.state.pack.push({
        id: makeId('item'),
        category: 'potion',
        templateId: 'potion_antidote',
        name: 'Antidote Elixir',
        identified: true,
        weightCn: 10,
        valueGp: 40,
        potionEffect: 'antidote',
      });
      this.addLog(`Bought Antidote Elixir (${cost} GP) — stored in Expedition Pack.`, 'good');
      this.emit();
      return;
    }

    if (kind === 'potion_heal') {
      this.state.pack.push({
        id: `pot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        category: 'potion',
        templateId: 'potion_heal',
        name: 'Potion of Healing',
        identified: true,
        weightCn: 10,
        valueGp: 50,
        potionEffect: 'heal',
      });
      this.addLog(`Bought Potion of Healing (${cost} GP) — stored in Expedition Pack.`, 'good');
      this.emit();
      return;
    }

    if (kind === 'torch') {
      this.state.supplies.torches += 1;
      this.addLog(`Bought 1 Torch (${cost} GP).`, 'normal');
    } else if (kind === 'oil') {
      this.state.supplies.oilFlasks += 1;
      this.addLog(`Bought 1 Flask of Oil (${cost} GP).`, 'normal');
    } else if (kind === 'holy_water') {
      this.state.supplies.holyWaterVials = (this.state.supplies.holyWaterVials ?? 0) + 1;
      this.addLog(`Bought 1 Vial of Holy Water (${cost} GP) — 1d8 radiant damage vs Undead!`, 'good');
    } else if (kind === 'spikes') {
      this.state.supplies.ironSpikes += 2;
      this.addLog(`Bought 2 Iron Spikes (${cost} GP).`, 'normal');
    } else if (kind === 'pole') {
      this.state.supplies.hasTenFootPole = true;
      this.addLog(`Bought a 10-Foot Pole (${cost} GP).`, 'normal');
    } else if (kind === 'thieves_tools') {
      this.state.supplies.hasThievesTools = true;
      this.addLog(`Bought Thieves' Tools (${cost} GP) — +15% to Pick Locks & Disarm Traps!`, 'good');
    } else if (kind === 'crowbar') {
      this.state.supplies.hasCrowbar = true;
      this.addLog(`Bought an Iron Crowbar (${cost} GP) — +4 bonus to Force Locked Doors & Pry Chests!`, 'good');
    }
    this.emit();
  }

  public getSupplySellPrice(
    kind: 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water',
    qty = 1
  ): number {
    const unitResale: Record<typeof kind, number> = {
      torch: 0.5,
      rations: 0.25,
      oil: 1,
      spikes: 0.25,
      holy_water: 12,
    };
    const marketMult = this.getMarketSellBonusMult();
    return Math.max(1, Math.ceil(unitResale[kind] * qty * marketMult));
  }

  public sellSupply(
    kind: 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water',
    requestedQty = 1
  ): void {
    if (this.state.world.currentLocation.kind !== 'town') {
      this.addLog('Return to Town to sell excess supplies.', 'warn');
      this.emit();
      return;
    }
    const owned =
      kind === 'torch'
        ? this.state.supplies.torches
        : kind === 'rations'
          ? this.state.supplies.rations
          : kind === 'oil'
            ? this.state.supplies.oilFlasks
            : kind === 'spikes'
              ? this.state.supplies.ironSpikes
              : (this.state.supplies.holyWaterVials ?? 0);
    const qty = Math.min(owned, Math.max(1, requestedQty));
    if (qty <= 0) return;

    const payout = this.getSupplySellPrice(kind, qty);
    if (kind === 'torch') this.state.supplies.torches -= qty;
    else if (kind === 'rations') this.state.supplies.rations -= qty;
    else if (kind === 'oil') this.state.supplies.oilFlasks -= qty;
    else if (kind === 'spikes') this.state.supplies.ironSpikes -= qty;
    else this.state.supplies.holyWaterVials = Math.max(0, (this.state.supplies.holyWaterVials ?? 0) - qty);

    this.state.treasuryGp += payout;
    const labels: Record<typeof kind, string> = {
      torch: qty === 1 ? 'Torch' : 'Torches',
      rations: qty === 1 ? 'Iron Ration' : 'Iron Rations',
      oil: qty === 1 ? 'Oil Flask' : 'Oil Flasks',
      spikes: qty === 1 ? 'Iron Spike' : 'Iron Spikes',
      holy_water: qty === 1 ? 'Holy Water Vial' : 'Holy Water Vials',
    };
    sfx.play('chest');
    this.addLog(`Sold ${qty} ${labels[kind]} for +${payout} GP.`, 'gold');
    this.emit();
  }

  public dropSupply(
    kind: 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water',
    requestedQty = 1
  ): void {
    const owned =
      kind === 'torch'
        ? this.state.supplies.torches
        : kind === 'rations'
          ? this.state.supplies.rations
          : kind === 'oil'
            ? this.state.supplies.oilFlasks
            : kind === 'spikes'
              ? this.state.supplies.ironSpikes
              : (this.state.supplies.holyWaterVials ?? 0);
    const qty = Math.min(owned, Math.max(1, requestedQty));
    if (qty <= 0) return;

    if (kind === 'torch') this.state.supplies.torches -= qty;
    else if (kind === 'rations') this.state.supplies.rations -= qty;
    else if (kind === 'oil') this.state.supplies.oilFlasks -= qty;
    else if (kind === 'spikes') this.state.supplies.ironSpikes -= qty;
    else this.state.supplies.holyWaterVials = Math.max(0, (this.state.supplies.holyWaterVials ?? 0) - qty);

    const labels: Record<typeof kind, string> = {
      torch: qty === 1 ? 'Torch' : 'Torches',
      rations: qty === 1 ? 'Iron Ration' : 'Iron Rations',
      oil: qty === 1 ? 'Oil Flask' : 'Oil Flasks',
      spikes: qty === 1 ? 'Iron Spike' : 'Iron Spikes',
      holy_water: qty === 1 ? 'Holy Water Vial' : 'Holy Water Vials',
    };
    this.addLog(`Dropped ${qty} ${labels[kind]} to lighten your load.`, 'normal');
    this.emit();
  }

  private douseActiveTorch(reason: string): void {
    const floor = getCurrentFloor(this.state);
    if (!floor || this.isFloorSunlit(floor)) return;
    if (this.state.supplies.torchTurnsLeft <= 0) return;
    const leader = this.getLeader();
    if ((this.state.supplies.waterproofPitchCharges ?? 0) > 0) {
      this.state.supplies.waterproofPitchCharges = (this.state.supplies.waterproofPitchCharges ?? 1) - 1;
      if (leader) {
        this.spawnFloat(leader.x, leader.y, 'PITCH HELD!', '#f0c451');
      }
      this.addLog(
        `WATERPROOF PITCH! ${reason} fails to extinguish your pitch-coated torch (${this.state.supplies.waterproofPitchCharges} charge(s) left)!`,
        'good'
      );
      return;
    }
    this.state.supplies.torchTurnsLeft = 0;
    if (leader) {
      this.spawnFloat(leader.x, leader.y, 'TORCH DOUSED!', '#ff9d3b');
    }
    if (this.state.supplies.torches > 0) {
      this.state.supplies.torches -= 1;
      this.state.supplies.torchTurnsLeft = 60;
      this.addLog(
        `SPLASH! ${reason} douses your lit torch — you quickly strike a fresh torch from your bundle (${this.state.supplies.torches} left)!`,
        'warn'
      );
    } else {
      this.addLog(
        `PITCH DARKNESS! ${reason} douses your last lit torch — no spare torches left!`,
        'danger'
      );
    }
    this.recomputeVisibility();
  }

  public buyEquipmentForMember(
    memberId: string,
    slot: 'weapon' | 'armor' | 'shield',
    itemId: string
  ): void {
    const member = this.state.party.find((m) => m.id === memberId && m.alive && m.kind === 'hero');
    if (!member || !member.heroClass) return;

    if (slot === 'shield') {
      if (!CLASS_META[member.heroClass].canUseShield) {
        this.addLog(`${member.name}'s class cannot use a shield.`, 'warn');
        this.emit();
        return;
      }
      if (member.hasShield) return;
      const cost = this.getOutfitterPrice(10);
      if (!this.spendTownGold(cost)) {
        this.addLog(`Need ${cost} GP for a Shield.`, 'warn');
        this.emit();
        return;
      }
      member.hasShield = true;
      this.addLog(`${member.name} equips a Shield (${cost} GP, AC now ${getMemberAc(member)}).`, 'good');
      this.emit();
      return;
    }

    if (slot === 'weapon') {
      const w = WEAPONS[itemId];
      if (!w || !w.allowedClasses.includes(member.heroClass)) {
        this.addLog(`${member.name} cannot wield that weapon.`, 'warn');
        this.emit();
        return;
      }
      if (member.weaponId === w.id) return;
      const cost = this.getOutfitterPrice(w.costGp);
      if (!this.spendTownGold(cost)) {
        this.addLog(`Need ${cost} GP for ${w.name}.`, 'warn');
        this.emit();
        return;
      }
      if (member.weaponCursed) {
        this.addLog(
          `CURSED! ${member.name} cannot drop ${member.weaponDisplayName ?? 'their cursed weapon'} — visit the Chapel for Remove Curse!`,
          'danger'
        );
        this.emit();
        return;
      }
      member.backupWeaponId = member.weaponId;
      member.backupWeaponMagicBonus = member.weaponMagicBonus ?? 0;
      member.backupWeaponDisplayName = member.weaponDisplayName;
      member.backupWeaponTrait = member.weaponTrait;
      member.weaponId = w.id;
      member.weaponMagicBonus = 0;
      member.weaponDisplayName = undefined;
      member.weaponTrait = w.trait;
      this.addLog(`${member.name} equips ${w.name} (${cost} GP, previous moved to backup).`, 'good');
      this.emit();
      return;
    }

    if (slot === 'armor') {
      const a = ARMORS[itemId];
      if (!a || !a.allowedClasses.includes(member.heroClass)) {
        this.addLog(`${member.name} cannot wear that armor.`, 'warn');
        this.emit();
        return;
      }
      if (member.armorId === a.id) return;
      const cost = this.getOutfitterPrice(a.costGp);
      if (!this.spendTownGold(cost)) {
        this.addLog(`Need ${cost} GP for ${a.name}.`, 'warn');
        this.emit();
        return;
      }
      member.armorId = a.id;
      this.addLog(`${member.name} dons ${a.name} (${cost} GP, AC now ${getMemberAc(member)}).`, 'good');
      this.emit();
    }
  }

  // ---------------------------------------------------------------------------
  // Dungeon Entry, Stairs & Return to Town
  // ---------------------------------------------------------------------------

  public descendToDungeon(dungeonId = 'crypt_of_oakhaven', targetDepth = 1): void {
    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) {
      this.addLog('Recruit at least one adventurer in the Tavern before descending!', 'warn');
      this.emit();
      return;
    }

    this.townAutoPath = [];
    this.townPendingAction = null;
    // Stabilize any unconscious hero if departing from a Town; never silently delete [KO] heroes!
    if (this.state.world.currentLocation.kind === 'town') {
      for (const m of this.state.party) {
        if (!m.alive && m.unconscious) {
          m.alive = true;
          m.unconscious = false;
          m.hp = 1;
        }
      }
    }
    this.state.party = this.state.party.filter((m) => m.alive || m.unconscious);
    const dungeon = this.state.world.dungeons[dungeonId];
    if (!dungeon) return;

    const departTown = getCurrentTown(this.state);
    if ((departTown?.buildings.walls?.level ?? 0) >= 3) {
      let bolstered = 0;
      for (const m of this.state.party) {
        if (!m.alive || m.kind !== 'hireling') continue;
        m.fleeing = false;
        m.morale = Math.min(11, Math.max(9, (m.morale ?? 8) + 1));
        bolstered += 1;
      }
      if (bolstered > 0) {
        this.addLog(
          `Citadel Gatehouse Blessing (${departTown!.name}): Banner salutes bolster ${bolstered} hireling(s) (+1 Morale)!`,
          'gold'
        );
      }
    }

    const minDepth = DUNGEON_HEXES[dungeonId] ? 0 : 1;
    const clampedDepth = Math.max(minDepth, Math.min(dungeon.maxDepth, targetDepth));
    this.state.lastReturnSummary = null;
    this.state.delveStreak = 0;
    this.state.world.currentLocation = { kind: 'dungeon', dungeonId, depth: clampedDepth };
    const floor = getOrGenerateFloor(dungeon, clampedDepth);

    if (!floor.isExteriorClearing && this.state.supplies.torchTurnsLeft <= 0 && this.state.supplies.torches > 0) {
      this.state.supplies.torches -= 1;
      this.state.supplies.torchTurnsLeft = 60;
    }

    this.deployPartyNear(floor, floor.stairsUp.x, floor.stairsUp.y);
    this.resetCombatState();
    this.recomputeVisibility();

    if (floor.isExteriorClearing) {
      const cart = this.state.cart;
      const cartNote = cart?.attached
        ? ` Your ${CART_TIER_META[cart.tier].shortName} is parked at the eastern hitching pad — bump it or click Manage Cart to stash treasure & assign a Guard.`
        : ' Step through the northern archway to descend into Floor 1, or take the southern trail back to the Overworld.';
      this.addLog(`Arrived at the Staging Clearing outside ${dungeon.name}.${cartNote}`, 'gold');
      if (cart?.lastRaidNotice) {
        this.addLog(cart.lastRaidNotice, 'warn');
        cart.lastRaidNotice = null;
      }
      this.emit();
      return;
    }

    this.addLog(`Descended into ${dungeon.name} — Floor ${clampedDepth}. Watch for traps & locked vaults.`, 'gold');
    const eco = runDungeonEcologyOnEntry(dungeon, floor, this.state.world.day, this.state.fallen);
    for (const l of eco.logs) this.addLog(l.text, l.tone);
    const floorHasSecrets = floor.tiles.some(
      (row) => row.includes('door_secret') || row.includes('door_secret_oneway')
    );
    if (floorHasSecrets) {
      for (const h of this.getLivingHeroes()) {
        const wh = getSentientBladeWhisper(h.weaponDisplayName, 'secret');
        if (wh) {
          this.addLog(wh, 'magic');
          break;
        }
      }
    }
    this.checkRoomEntryNarration(floor);
    this.emit();
  }

  public getStairRetreatPreview(): StairRetreatPreview | null {
    const floor = getCurrentFloor(this.state);
    const dungeon = getCurrentDungeon(this.state);
    if (!floor || !dungeon) return null;

    const enc = computePartyEncumbrance(this.state);
    const overloaded = enc.tier === 'overloaded';
    const estDropGold =
      overloaded && this.state.carriedGp > 0
        ? Math.min(this.state.carriedGp, Math.max(10, Math.round(this.state.carriedGp * 0.2)))
        : 0;
    const partingMod = overloaded ? 0 : -2;
    const engaged = this.getEngagedMonsters(floor);
    const partingThreats: StairRetreatPreview['partingThreats'] = [];
    for (const m of engaged) {
      if (!m.alive || m.asleep || (m.heldRounds ?? 0) > 0) continue;
      const adj = this.getLivingParty().find(
        (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1
      );
      if (!adj) continue;
      partingThreats.push({
        monsterName: m.name,
        targetName: adj.name,
        targetHp: adj.hp,
        targetMaxHp: adj.maxHp,
        partingMod,
      });
    }

    const caveExitPortal = (floor.portals ?? []).find(
      (p) => p.kind === 'cave_mouth' && p.shortLabel === 'TO RAVINE'
    );
    const destinationLabel =
      dungeon.id === '__wilderness__'
        ? 'the Overworld'
        : caveExitPortal
          ? 'the Ravine outside'
          : floor.depth <= 1
            ? DUNGEON_HEXES[dungeon.id]
              ? `${dungeon.name} Staging Clearing`
              : this.state.world.towns[dungeon.connectedTownId]?.name ?? 'Town'
            : `${dungeon.name} — Floor ${floor.depth - 1}`;

    return {
      destinationLabel,
      overloaded,
      estDropGold,
      partingThreats,
    };
  }

  public useStairs(forcePrevFloor = false, confirmedCombatEscape = false): void {
    const leader = this.getLeader();
    const floor = getCurrentFloor(this.state);
    const dungeon = getCurrentDungeon(this.state);
    if (!leader || !floor || !dungeon) return;

    const caveExitPortal = (floor.portals ?? []).find(
      (p) => p.kind === 'cave_mouth' && p.shortLabel === 'TO RAVINE'
    );
    const anyHeroOnExit = this.getLivingHeroes().some(
      (h) =>
        floor.tiles[h.y]?.[h.x] === 'stairs_up' ||
        (caveExitPortal && h.x === caveExitPortal.x && h.y === caveExitPortal.y)
    );

    // Allow fighting retreat straight up Stairs Up or out a Cave Mouth during combat (adjacent foes take parting blows)!
    if (this.state.combat.active) {
      if (this.state.combat.phase !== 'party') return;
      if (!anyHeroOnExit) {
        this.addLog(
          'Move any hero onto the Entry Stairs / Cave Exit to flee out, or use [R] Retreat!',
          'warn'
        );
        this.emit();
        return;
      }

      if (!confirmedCombatEscape && this.onStairRetreatConfirm) {
        const preview = this.getStairRetreatPreview();
        if (preview && (preview.partingThreats.length > 0 || preview.estDropGold > 0)) {
          this.onStairRetreatConfirm(preview);
          return;
        }
      }

      const enc = computePartyEncumbrance(this.state);
      const overloaded = enc.tier === 'overloaded';
      const engaged = this.getEngagedMonsters(floor);
      const livingBeforeStairs = new Set(this.getLivingParty().map((p) => p.id));
      for (const m of engaged) {
        if (!m.alive || m.asleep || (m.heldRounds ?? 0) > 0) continue;
        const adj = this.getLivingParty().find(
          (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1
        );
        if (!adj) continue;
        const d20 = rollDie(20);
        const ac = getMemberAc(adj, m.large, enc.acPenalty, this.isMemberHoldingOffhandTorch(adj));
        const partingMod = overloaded ? 0 : -2;
        if (d20 === 20 || (d20 !== 1 && d20 + m.attackBonus + partingMod >= ac)) {
          const dmg = rollDie(m.damageSides);
          this.spawnFloat(adj.x, adj.y, `PARTING -${dmg}`, '#ff5c5c');
          this.addLog(
            `${m.name} lands a parting blow on ${adj.name} as you bolt up the stairs (${dmg} dmg)!`,
            'danger'
          );
          this.damagePartyMember(adj, dmg, m.name, true);
        }
      }

      if (this.isPartyWiped()) {
        this.resetCombatState();
        this.emit();
        return;
      }

      const slainOnStairs = this.state.party.filter(
        (p) => livingBeforeStairs.has(p.id) && !p.alive && !p.unconscious
      );
      const koOnStairs = this.state.party.filter(
        (p) => livingBeforeStairs.has(p.id) && !p.alive && Boolean(p.unconscious)
      );
      const notifyStairCasualties = (wentDirectlyToTown: boolean): void => {
        if (slainOnStairs.length === 0 && koOnStairs.length === 0) return;
        const effects: string[] = [];
        if (slainOnStairs.length > 0) {
          effects.push(
            `Slain holding the rear: ${slainOnStairs.map((p) => p.name).join(', ')} (recorded in Hall of the Fallen; recovered gear in Pack)`
          );
        }
        if (koOnStairs.length > 0) {
          effects.push(
            wentDirectlyToTown
              ? `Knocked Unconscious [KO] on the stairs & stabilized at 1 HP in Town: ${koOnStairs.map((p) => p.name).join(', ')}`
              : `Knocked Unconscious [KO] on the stairs: ${koOnStairs.map((p) => p.name).join(', ')} — return to Town to revive them!`
          );
        }
        this.onDiscoveryModal?.({
          icon: slainOnStairs.length > 0 ? '☠️' : '⚠️',
          eyebrow: 'FIGHTING STAIR RETREAT — CASUALTY REPORT',
          title:
            slainOnStairs.length > 0
              ? `${slainOnStairs.map((p) => p.name).join(', ')} Fell Holding the Rear`
              : `${koOnStairs.map((p) => p.name).join(', ')} Knocked Unconscious`,
          body:
            'As your band broke off combat up the stairs, adjacent pursuers landed parting blows on your rearguard.',
          effects,
          tone: 'warn',
        });
      };

      if (overloaded && this.state.carriedGp > 0) {
        const droppedGp = Math.min(this.state.carriedGp, Math.max(10, Math.round(this.state.carriedGp * 0.2)));
        this.state.carriedGp -= droppedGp;
        this.addLog(`Dropped ${droppedGp} GP on the stairwell to escape while Overloaded!`, 'warn');
      }

      for (const m of floor.monsters) m.alerted = false;
      this.resetCombatState();

      if (dungeon.id === '__wilderness__') {
        this.returnToOverworldFromSkirmish();
        notifyStairCasualties(false);
        return;
      }
      if (caveExitPortal && caveExitPortal.destinations[0]) {
        const dest = caveExitPortal.destinations[0];
        this.teleportPartyToFloor(
          dest.targetDepth,
          dest.targetX,
          dest.targetY,
          dest.targetPortalId,
          'Cave Mouth Exit'
        );
        this.addLog('Bolted out the cave mouth back into the Ravine of Chaos!', 'warn');
        notifyStairCasualties(false);
        this.emit();
        return;
      }
      const isB6SurfaceExit =
        floor.blueprintId === 'b6_streets_f2' || floor.blueprintId === 'b6_chambers_f3';
      if (floor.depth === 0) {
        this.exitDungeonToOverworld(dungeon.id);
        notifyStairCasualties(false);
      } else if (floor.depth === 1 || floor.scriptState?.collapseActive || isB6SurfaceExit) {
        if (DUNGEON_HEXES[dungeon.id]) {
          this.emergeToStagingClearing(dungeon, true);
          notifyStairCasualties(false);
        } else {
          this.returnToTown();
          notifyStairCasualties(true);
        }
      } else {
        const prevDepth = floor.depth - 1;
        this.state.world.currentLocation = {
          kind: 'dungeon',
          dungeonId: dungeon.id,
          depth: prevDepth,
        };
        const prevFloor = getOrGenerateFloor(dungeon, prevDepth);
        const anchor = prevFloor.stairsDown ?? prevFloor.stairsUp;
        this.deployPartyNear(prevFloor, anchor.x, anchor.y);
        this.recomputeVisibility();
        this.addLog(`Fled up the stairs to ${dungeon.name} — Floor ${prevDepth}!`, 'warn');
        notifyStairCasualties(false);
        this.emit();
      }
      return;
    }

    if (!this.state.combat.active && dungeon.id === '__wilderness__') {
      this.returnToOverworldFromSkirmish();
      return;
    }

    const tile = floor.tiles[leader.y][leader.x];
    // Standing on or adjacent to an interactive Portal / Tentacle Elevator triggers it on [E]!
    const portalHere = (floor.portals ?? []).find(
      (p) => Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1
    );
    if (portalHere && tile !== 'stairs_up' && tile !== 'stairs_down') {
      this.activatePortal(portalHere);
      return;
    }

    if (tile === 'stairs_up') {
      if (dungeon.id === '__wilderness__') {
        this.returnToOverworldFromSkirmish();
        return;
      }
      const ravineExitPortalByBp: Record<string, string> = {
        caves_of_chaos_f1: 'b2_ravine_mouth_ac',
        caves_of_chaos_f2: 'b2_ravine_mouth_df',
        caves_of_chaos_f3: 'b2_ravine_mouth_gj',
        caves_of_chaos_f4: 'b2_ravine_mouth_k',
      };
      const ravineExitPortal = floor.blueprintId ? ravineExitPortalByBp[floor.blueprintId] : undefined;
      if (ravineExitPortal && dungeon.id === 'caverns_of_chaos') {
        this.teleportPartyToFloor(1, undefined, undefined, ravineExitPortal, 'Cave Mouth Exit');
        this.emit();
        return;
      }
      const isB6DirectTownExit =
        floor.blueprintId === 'b6_streets_f2' || floor.blueprintId === 'b6_chambers_f3';
      if (floor.depth === 0) {
        this.exitDungeonToOverworld(dungeon.id);
      } else if (!forcePrevFloor && (floor.depth === 1 || floor.scriptState?.collapseActive || isB6DirectTownExit)) {
        if (DUNGEON_HEXES[dungeon.id]) {
          this.emergeToStagingClearing(dungeon, false);
        } else {
          this.returnToTown();
        }
      } else {
        const prevDepth = floor.depth - 1;
        this.state.world.currentLocation = {
          kind: 'dungeon',
          dungeonId: dungeon.id,
          depth: prevDepth,
        };
        const prevFloor = getOrGenerateFloor(dungeon, prevDepth);
        const anchor = prevFloor.stairsDown ?? prevFloor.stairsUp;
        this.deployPartyNear(prevFloor, anchor.x, anchor.y);
        this.recomputeVisibility();
        this.addLog(
          floor.blueprintId === 'b6_streets_f2'
            ? `Descended through the cellar hatch back into ${dungeon.name} — Act I: Specularum Cellars (Floor ${prevDepth}).`
            : `Ascended back to ${dungeon.name} — Floor ${prevDepth}.`,
          'good'
        );
        this.emit();
      }
      return;
    }

    if (tile === 'stairs_down' && floor.depth < dungeon.maxDepth) {
      const nextDepth = floor.depth + 1;
      const fromClearing = Boolean(floor.isExteriorClearing);
      this.state.world.currentLocation = {
        kind: 'dungeon',
        dungeonId: dungeon.id,
        depth: nextDepth,
      };
      const nextFloor = getOrGenerateFloor(dungeon, nextDepth);
      if (fromClearing && !this.isFloorSunlit(nextFloor) && this.state.supplies.torchTurnsLeft <= 0 && this.state.supplies.torches > 0) {
        this.state.supplies.torches -= 1;
        this.state.supplies.torchTurnsLeft = 60;
      }
      this.deployPartyNear(nextFloor, nextFloor.stairsUp.x, nextFloor.stairsUp.y);
      if (!fromClearing) {
        this.state.delveStreak = (this.state.delveStreak ?? 0) + 2;
      }
      const mom = getDelveMomentum(this.state.delveStreak ?? 0);
      this.recomputeVisibility();
      if (fromClearing) {
        const cart = this.state.cart;
        const guard = this.getCartGuard();
        if (cart?.attached && guard) {
          this.addLog(
            `${guard.name} stays on watch beside your ${CART_TIER_META[cart.tier].shortName} outside while the band descends into ${dungeon.name} — Floor 1!`,
            'gold'
          );
        } else if (cart?.attached && (cart.haulGp + cart.goldGp > 0 || cart.items.length > 0)) {
          this.addLog(
            `Descended into ${dungeon.name} — Floor 1! (Warning: your loaded ${CART_TIER_META[cart.tier].shortName} sits unguarded outside — assign a Hireling or Warhound to prevent bandit raids!)`,
            'warn'
          );
        } else {
          this.addLog(`Descended through the entrance into ${dungeon.name} — Floor 1. Watch for traps & locked vaults.`, 'gold');
        }
      } else {
        this.addLog(
          floor.blueprintId === 'b6_cellars_f1'
            ? `Climbed the cellar stairs UP into ${dungeon.name} — Act II: Streets of Specularum! Delve Momentum rises to ${mom.label}!`
            : `Descended into ${dungeon.name} — Floor ${nextDepth}! Delve Momentum rises to ${mom.label}!`,
          'gold'
        );
      }
      const ecoNext = runDungeonEcologyOnEntry(dungeon, nextFloor, this.state.world.day, this.state.fallen);
      for (const l of ecoNext.logs) this.addLog(l.text, l.tone);
      this.checkRoomEntryNarration(nextFloor);
      this.emit();
      return;
    }

    // Pressing [E] next to your parked Cart on the Staging Clearing opens the Cart Manifest!
    if (
      floor.isExteriorClearing &&
      floor.cartPad &&
      this.state.cart?.attached &&
      Math.abs(leader.x - floor.cartPad.x) + Math.abs(leader.y - floor.cartPad.y) <= 1
    ) {
      this.onOpenCartManifest?.();
      return;
    }

    this.addLog('Move your party leader onto stairs or a portal to travel.', 'normal');
    this.emit();
  }

  /** Surface from Floor 1 of an overland dungeon back onto the sunlit Floor 0 Exterior Staging Clearing. */
  public emergeToStagingClearing(dungeon: DungeonState, fledCombat = false): void {
    this.dungeonAutoPath = [];
    this.resetCombatState();
    this.state.supplies.floatingDiscActive = false;
    this.state.world.currentLocation = {
      kind: 'dungeon',
      dungeonId: dungeon.id,
      depth: 0,
    };
    const clearing = getOrGenerateFloor(dungeon, 0);
    const anchor = clearing.stairsDown ?? clearing.stairsUp;
    this.deployPartyNear(clearing, anchor.x, anchor.y);
    this.recomputeVisibility();

    const cart = this.state.cart;
    if (cart?.attached) {
      cart.unguardedTurns = 0;
    }
    const guard = this.getCartGuard();
    sfx.play('door');
    this.addLog(
      fledCombat
        ? `Bolted out into the sunlit Staging Clearing outside ${dungeon.name}!${guard ? ` ${guard.name} greets you beside the cart!` : ''}`
        : `Emerged into the Staging Clearing outside ${dungeon.name}.${cart?.attached ? ` Offload your haul (${this.state.carriedGp} GP) into your ${CART_TIER_META[cart.tier].shortName}, camp, or take the southern trail back to the Overworld.` : ' Take the southern trail back to the Borderlands Overworld.'}`,
      'gold'
    );
    if (cart?.lastRaidNotice) {
      this.addLog(cart.lastRaidNotice, 'danger');
      cart.lastRaidNotice = null;
    }
    this.emit();
  }

  public activatePortal(portal: PortalEntity): void {
    if (this.state.combat.active) {
      this.addLog('Cannot activate portals while locked in combat!', 'warn');
      this.emit();
      return;
    }
    if (portal.requiredKeyId && !(this.state.keys ?? []).some((k) => k.id === portal.requiredKeyId)) {
      this.addLog(
        `${portal.name} stays inert — requires ${portal.requiredKeyName ?? 'a cult talisman or key'}!`,
        'warn'
      );
      this.emit();
      return;
    }
    const available = portal.destinations.filter(
      (d) => !d.requiredFlag || Boolean(this.getWorldFlag(d.requiredFlag))
    );
    if (available.length === 0) {
      this.addLog(`${portal.name} has no reachable destination yet.`, 'warn');
      this.emit();
      return;
    }
    if (available.length === 1) {
      const d = available[0];
      if (d.requiredKeyId && !(this.state.keys ?? []).some((k) => k.id === d.requiredKeyId)) {
        this.addLog(`${portal.name} requires a cult talisman to reach ${d.label}!`, 'warn');
        this.emit();
        return;
      }
      this.teleportPartyToFloor(d.targetDepth, d.targetX, d.targetY, d.targetPortalId, portal.name);
      this.emit();
      return;
    }
    this.openPortalPrompt(portal);
  }

  public teleportPartyToFloor(
    targetDepth: number,
    targetX?: number,
    targetY?: number,
    targetPortalId?: string,
    viaName?: string
  ): void {
    const dungeon = getCurrentDungeon(this.state);
    if (!dungeon) return;

    const prevDepth = this.state.world.currentLocation.kind === 'dungeon' ? this.state.world.currentLocation.depth : 1;
    this.state.world.currentLocation = {
      kind: 'dungeon',
      dungeonId: dungeon.id,
      depth: targetDepth,
    };
    const destFloor = getOrGenerateFloor(dungeon, targetDepth);
    let ax = targetX ?? destFloor.stairsUp.x;
    let ay = targetY ?? destFloor.stairsUp.y;
    if (targetPortalId && destFloor.portals) {
      const targetPortal = destFloor.portals.find((p) => p.id === targetPortalId);
      if (targetPortal) {
        ax = targetPortal.x;
        ay = targetPortal.y;
      }
    }
    this.deployPartyNear(destFloor, ax, ay);
    const ecoDest = runDungeonEcologyOnEntry(dungeon, destFloor, this.state.world.day, this.state.fallen);
    for (const l of ecoDest.logs) this.addLog(l.text, l.tone);
    if (targetDepth > prevDepth) {
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 1;
    }
    sfx.play('magic');
    this.vfx.spawnHolyWave(ax, ay);
    this.spawnFloat(ax, ay, 'WARPED!', '#62e5ff');
    this.recomputeVisibility();
    this.addLog(
      `${viaName ? `${viaName}: ` : ''}Transported to ${dungeon.name} — Floor ${targetDepth}!`,
      'magic'
    );
    if (!this.isPartyWiped()) {
      this.checkRoomEntryNarration(destFloor);
      this.checkForCombatTrigger();
    }
  }

  public returnToTown(afterWipe = false, spawnMode: 'auto' | 'square' = 'auto'): void {
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
      this.monsterTurnTimer = null;
    }
    const prevLoc = this.state.world.currentLocation;
    const exitDepth = prevLoc.kind === 'dungeon' ? prevLoc.depth : undefined;
    const dungeon = getCurrentDungeon(this.state);
    const townId = dungeon?.connectedTownId ?? 'oakhaven';
    this.state.world.currentLocation = { kind: 'town', townId };
    const owRet = this.getOverworldState();
    owRet.activeSkirmish = null;
    owRet.pendingEncounter = null;
    if (TOWN_HEXES[townId]) {
      owRet.partyHex = { q: TOWN_HEXES[townId].q, r: TOWN_HEXES[townId].r };
    }
    this.activeDialogue = null;
    this.dungeonAutoPath = [];
    this.townAutoPath = [];
    this.overworldAutoPath = [];
    this.resetCombatState();

    // Place the party right where they actually emerged:
    // - Matching in-building dungeon portal (e.g. Tavern Wine Cellar Trapdoor -> emerge right inside the building!)
    // - Matching in-town street portal (e.g. Specularum Cellar Trapdoor / Vinter's Lane / Mead Hall, Kota-Hutan Temple Gate)
    // - Otherwise just inside the Town Gate when returning from an overland dungeon
    // - Town Square on Party Wipe or explicit Plaza escape trapdoor!
    let arrivalPos: { x: number; y: number } | undefined;
    let emergedInterior: { buildingId: BuildingId; standX: number; standY: number; doorX: number; doorY: number } | null = null;
    if (!afterWipe && spawnMode !== 'square') {
      if (dungeon) {
        const streetPortalPos = this.findTownPortalArrivalTile(townId, dungeon.id, exitDepth);
        if (streetPortalPos) {
          arrivalPos = streetPortalPos;
        } else {
          emergedInterior = this.findInteriorPortalForDungeon(townId, dungeon.id);
          if (emergedInterior) {
            arrivalPos = { x: emergedInterior.doorX, y: emergedInterior.doorY };
          } else {
            arrivalPos = this.findTownGateArrivalTile(townId);
          }
        }
      } else {
        arrivalPos = this.findTownGateArrivalTile(townId);
      }
    }
    this.ensureTownPartyPositions(true, arrivalPos);
    if (emergedInterior) {
      this.state.world.currentLocation = {
        kind: 'town',
        townId,
        buildingId: emergedInterior.buildingId,
      };
      this.activeInteriorStationId = null;
      this.state.townInteriorPos = {
        townId,
        buildingId: emergedInterior.buildingId,
        x: emergedInterior.standX,
        y: emergedInterior.standY,
      };
      const living = this.getLivingParty();
      for (const m of living) {
        m.x = emergedInterior.standX;
        m.y = emergedInterior.standY;
      }
    }

    if (!afterWipe) {
      const revived: string[] = [];
      for (const m of this.state.party) {
        if (!m.alive && m.unconscious) {
          m.alive = true;
          m.unconscious = false;
          m.hp = 1;
          revived.push(m.name);
        }
      }
      if (revived.length > 0) {
        this.addLog(
          `RECOVERED FROM DEATH’S DOOR! Town healers stabilize ${revived.join(', ')} at 1 HP — rest at the Inn!`,
          'good'
        );
      }
    }
    this.state.party = this.state.party.filter((m) => m.alive);
    this.state.partyDisguise = null;
    for (const m of this.state.party) {
      m.fleeing = false;
      m.guarding = false;
      m.paralyzedRounds = 0;
      m.petrified = false;
      m.blindedRounds = 0;
      m.silencedRounds = 0;
      m.stenchedRounds = 0;
      m.laughingRounds = 0;
      m.snaredRounds = 0;
      m.diminishedRounds = 0;
      m.shieldBuffRounds = 0;
      m.protEvilRounds = 0;
      m.mirrorImages = 0;
      m.invisible = false;
      m.stealthed = false;
      m.blessCombatRounds = 0;
      m.fearWardRounds = 0;
      m.blessedDelve = false;
    }
    this.state.supplies.floatingDiscActive = false;

    let delveSpentDay = afterWipe;
    if (afterWipe) {
      this.state.carriedGp = 0;
      this.state.delveMonsterXp = 0;
      const wipeCart = this.state.cart;
      if (wipeCart?.attached && dungeon && DUNGEON_HEXES[dungeon.id]) {
        const guard = this.getCartGuard();
        if (guard) {
          this.addLog(
            `${guard.name} drove your ${CART_TIER_META[wipeCart.tier].shortName} safely back to ${this.state.world.towns[townId]?.name ?? 'Town'} after the expedition failed!`,
            'gold'
          );
          wipeCart.unguardedTurns = 0;
        } else {
          wipeCart.attached = false;
          wipeCart.parkedHex = { ...DUNGEON_HEXES[dungeon.id] };
          wipeCart.parkedTownId = null;
          this.addLog(
            `Your ${CART_TIER_META[wipeCart.tier].shortName} remains parked outside ${dungeon.name} — reclaim it on the Overworld or summon it at the Stables (25 GP)!`,
            'warn'
          );
        }
      }
      if (this.getLivingHeroes().some((h) => canLevelUp(h))) {
        this.triggerOnboardingTip('first_level_ready');
      }
      if (this.state.pack.some((i) => !i.identified)) {
        this.triggerOnboardingTip('first_unidentified');
      }
      this.state.lastReturnSummary = null;
      this.addLog('No heroes returned from the dark. Recruit a fresh band at The Rusty Torch.', 'danger');
    } else {
      const livingHeroes = this.getLivingHeroes();
      const retCart = this.state.cart;
      const cartHaul = retCart?.attached ? Math.max(0, retCart.haulGp) : 0;
      if (retCart?.attached) {
        retCart.unguardedTurns = 0;
        if (retCart.haulGp > 0) retCart.haulGp = 0;
        if (retCart.goldGp > 0) {
          this.state.treasuryGp += retCart.goldGp;
          retCart.goldGp = 0;
        }
      }
      const goldBanked = this.state.carriedGp + cartHaul;
      const monsterXpBanked = this.state.delveMonsterXp;
      if (goldBanked > 0 || monsterXpBanked > 0) {
        delveSpentDay = true;
        // Increment survived delve count for every returning survivor; flag newly Veteran Retainers!
        for (const m of this.state.party) {
          if (!m.alive) continue;
          const prevDelves = m.delvesSurvived ?? 0;
          m.delvesSurvived = prevDelves + 1;
          if (m.kind === 'hireling' && prevDelves < 3 && m.delvesSurvived >= 3) {
            this.addLog(
              `VETERAN RETAINER!! ${m.name} has survived 3 delves beside your band — visit the Tavern to promote them into a full Level 1 Hero!`,
              'gold'
            );
          }
        }
      }
      const momentum = getDelveMomentum(this.state.delveStreak ?? 0);
      const rawXpPool = goldBanked + monsterXpBanked;
      const totalXpPool = Math.round(rawXpPool * momentum.xpMult);
      this.state.treasuryGp += goldBanked;

      let baseXpEach = 0;
      if (livingHeroes.length > 0 && totalXpPool > 0) {
        baseXpEach = Math.max(1, Math.floor(totalXpPool / livingHeroes.length));
        for (const h of livingHeroes) {
          const mult = getPrimeReqXpMultiplier(h);
          const gained = Math.max(1, Math.round(baseXpEach * mult));
          h.xp += gained;
        }
      }

      if (this.getLivingHeroes().some((h) => canLevelUp(h))) {
        this.triggerOnboardingTip('first_level_ready');
      }
      if (this.state.pack.some((i) => !i.identified)) {
        this.triggerOnboardingTip('first_unidentified');
      }
      this.state.lastReturnSummary =
        totalXpPool > 0
          ? {
              goldBanked,
              monsterXpBanked,
              momentumLabel: momentum.tier > 1 ? momentum.label : undefined,
              xpPerHero: baseXpEach,
              survivorCount: livingHeroes.length,
            }
          : null;

      const destTownName = this.state.world.towns[townId]?.name ?? 'Town';
      if (totalXpPool > 0) {
        const parts: string[] = [];
        if (goldBanked > 0) parts.push(`+${goldBanked} GP`);
        if (monsterXpBanked > 0) parts.push(`+${monsterXpBanked} Kill XP`);
        const streakNote = momentum.tier > 1 ? ` [${momentum.label} STREAK BONUS!]` : '';
        this.addLog(
          `Returned safely to ${destTownName}! Delve tally: ${parts.join(' & ')}${streakNote} -> +${baseXpEach} XP per survivor!`,
          'gold'
        );
      } else {
        this.addLog(`Returned safely to ${destTownName}.`, 'gold');
      }
      this.state.carriedGp = 0;
      this.state.delveMonsterXp = 0;
      this.state.delveStreak = 0;
    }

    const town = this.state.world.towns[townId];
    const phaseOrder: TimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];
    const prevPhase = this.getTimeOfDay();
    const nextPhase = phaseOrder[(phaseOrder.indexOf(prevPhase) + 1) % phaseOrder.length];
    this.state.world.timeOfDay = nextPhase;

    const wrappedToDawn = prevPhase === 'night' && nextPhase === 'dawn';
    if (delveSpentDay || wrappedToDawn || (town && town.tavernRecruits.length < 4)) {
      this.state.world.day += 1;
      this.tickTownConstruction();
      this.tickBankInterest();
      if (town && town.tavernRecruits.length < 4) {
        town.tavernRecruits = rollTavernRecruits(
          hashSeed(this.state.world.seed, `tavern:${town.id}:day${this.state.world.day}`),
          6,
          town.buildings.tavern.level
        );
      }
    }

    this.recomputeVisibility();
    // After a Total Party Wipe, automatically open the Tavern Recruit Table with fresh adventurers so players are never stuck!
    if (afterWipe && town) {
      if (town.tavernRecruits.length < 4) {
        town.tavernRecruits = rollTavernRecruits(
          hashSeed(this.state.world.seed, `tavern_wipe:${town.id}:d${this.state.world.day}:${Date.now()}`),
          6,
          town.buildings.tavern.level
        );
      }
      this.state.world.currentLocation = { kind: 'town', townId: town.id, buildingId: 'tavern' };
      this.activeInteriorStationId = 'tavern_recruits';
      this.emit();
      this.onTownPanelAction?.({ kind: 'building', buildingId: 'tavern', stationId: 'tavern_recruits' });
      return;
    }
    this.emit();
    if (emergedInterior) {
      this.onTownPanelAction?.({ kind: 'building', buildingId: emergedInterior.buildingId });
    }
    if (!afterWipe) this.snapshotSafeTownBackup();
  }

  private deployPartyNear(floor: DungeonFloor, anchorX: number, anchorY: number): void {
    const living = this.getLivingParty();
    if (living.length === 0) return;

    const visited = new Set<string>([`${anchorX},${anchorY}`]);
    const queue: Array<{ x: number; y: number }> = [{ x: anchorX, y: anchorY }];
    const spots: Array<{ x: number; y: number }> = [];

    while (queue.length > 0 && spots.length < living.length) {
      const curr = queue.shift()!;
      const hasMonster = floor.monsters.some((m) => m.alive && m.x === curr.x && m.y === curr.y);
      if (!hasMonster) spots.push(curr);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile || !isWalkableTile(tile)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny });
      }
    }

    for (let i = 0; i < living.length; i++) {
      const spot = spots[i] ?? spots[0] ?? { x: anchorX, y: anchorY };
      living[i].x = spot.x;
      living[i].y = spot.y;
    }
    // Keep any unconscious [KO] party members synced to the anchor coordinates so they never stay stranded on old tiles
    for (const m of this.state.party) {
      if (!m.alive && m.unconscious) {
        m.x = anchorX;
        m.y = anchorY;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Exploration Mode (Marching Order, Locks, Secret Doors, Wandering Monsters)
  // ---------------------------------------------------------------------------

  public cancelDungeonAutoWalk(): void {
    this.dungeonAutoPath = [];
  }

  private findDungeonAutoPath(
    floor: DungeonFloor,
    startX: number,
    startY: number,
    goalX: number,
    goalY: number
  ): Array<{ x: number; y: number }> {
    if (startX === goalX && startY === goalY) return [];
    if (!floor.explored[goalY]?.[goalX]) return [];

    const armedTraps = new Set(
      floor.traps
        .filter((t) => t.detected && !t.triggered && !t.disarmed)
        .map((t) => `${t.x},${t.y}`)
    );
    const activeHazards = new Set((floor.hazards ?? []).map((h) => `${h.x},${h.y}`));
    const blockingProps = new Set(
      (floor.props ?? [])
        .filter((p) => !p.used && (p.kind === 'oil_barrel' || p.kind === 'lever' || p.kind === 'shrine' || p.kind === 'library' || p.kind === 'toan_egg' || p.kind === 'obstacle'))
        .map((p) => `${p.x},${p.y}`)
    );
    const closedChests = new Set(floor.chests.filter((c) => !c.opened).map((c) => `${c.x},${c.y}`));
    const blockingMonsters = new Set(
      floor.monsters
        .filter((m) => m.alive && m.disposition !== 'truce' && m.disposition !== 'surrendered')
        .map((m) => `${m.x},${m.y}`)
    );
    const untalkedNpcs = new Set(
      (floor.npcs ?? []).filter((n) => !n.removed && !n.talked).map((n) => `${n.x},${n.y}`)
    );

    const startKey = `${startX},${startY}`;
    const goalKey = `${goalX},${goalY}`;
    const parent = new Map<string, string | null>([[startKey, null]]);
    const queue: Array<{ x: number; y: number; dist: number }> = [{ x: startX, y: startY, dist: 0 }];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.dist >= 42) continue;

      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (parent.has(key)) continue;
        if (!floor.explored[ny]?.[nx]) continue;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile) continue;

        const isGoal = key === goalKey;
        if (!isWalkableTile(tile)) {
          if (isGoal && (tile === 'door_closed' || tile === 'door_locked')) {
            // Allow walking up to and bumping a clicked closed/locked door
            parent.set(key, `${curr.x},${curr.y}`);
            queue.length = 0;
            break;
          }
          continue;
        }
        if (!isGoal) {
          if (
            armedTraps.has(key) ||
            activeHazards.has(key) ||
            blockingProps.has(key) ||
            closedChests.has(key) ||
            blockingMonsters.has(key) ||
            untalkedNpcs.has(key)
          ) {
            continue;
          }
        }
        parent.set(key, `${curr.x},${curr.y}`);
        if (isGoal) {
          queue.length = 0;
          break;
        }
        queue.push({ x: nx, y: ny, dist: curr.dist + 1 });
      }
    }

    if (!parent.has(goalKey)) return [];
    const path: Array<{ x: number; y: number }> = [];
    let cur: string | null = goalKey;
    while (cur && cur !== startKey) {
      const [px, py] = cur.split(',').map(Number);
      path.push({ x: px, y: py });
      cur = parent.get(cur) ?? null;
    }
    path.reverse();
    return path;
  }

  public tickDungeonAutoWalk(now: number, immediate = false): void {
    if (
      this.state.world.currentLocation.kind !== 'dungeon' ||
      this.state.combat.active ||
      this.activeDialogue ||
      this.isPartyWiped()
    ) {
      this.dungeonAutoPath = [];
      return;
    }
    if (this.dungeonAutoPath.length === 0) return;
    if (!immediate && now - this.lastDungeonStepAt < 125) return;
    this.lastDungeonStepAt = now;

    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) {
      this.dungeonAutoPath = [];
      return;
    }

    // Halt immediately if any hostile/wary monster is currently visible (prevents walking blindly into danger)
    const visibleHostile = floor.monsters.some(
      (m) =>
        m.alive &&
        m.disposition !== 'truce' &&
        m.disposition !== 'surrendered' &&
        !m.fleeing &&
        this.visibility.visible.has(`${m.x},${m.y}`)
    );
    if (!immediate && visibleHostile) {
      this.dungeonAutoPath = [];
      return;
    }

    const next = this.dungeonAutoPath.shift()!;
    const dx = next.x - leader.x;
    const dy = next.y - leader.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) {
      this.dungeonAutoPath = [];
      return;
    }

    const prevX = leader.x;
    const prevY = leader.y;
    this.moveInput(dx, dy, true);

    // If the step was blocked (e.g. opened a door, triggered dialogue, entered combat, or hit a wall/trap), stop auto-walking!
    if (
      this.state.combat.active ||
      this.activeDialogue ||
      this.state.world.currentLocation.kind !== 'dungeon' ||
      (leader.x === prevX && leader.y === prevY)
    ) {
      this.dungeonAutoPath = [];
    }
  }

  public moveInput(dx: number, dy: number, fromAutoWalk = false): void {
    if (!fromAutoWalk) {
      this.dungeonAutoPath = [];
    }
    if (this.state.world.currentLocation.kind !== 'dungeon') return;
    if (this.isPartyWiped()) return;

    if (this.state.combat.active) {
      this.handleCombatDirectionalInput(dx, dy);
      return;
    }

    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;

    const nx = leader.x + dx;
    const ny = leader.y + dy;
    const tile = floor.tiles[ny]?.[nx];
    if (!tile) return;

    // Bump false door (B1 classic trick!) -> reveals solid masonry behind painted woodwork!
    if (tile === 'door_false') {
      floor.tiles[ny][nx] = 'wall';
      sfx.play('miss');
      this.spawnFloat(nx, ny, 'FALSE DOOR!', '#d9a441');
      this.addLog(
        `${leader.name} shoves the wooden door — it doesn't budge an inch! Just timber bolted straight onto solid black slate!`,
        'warn'
      );
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.emit();
      return;
    }

    // Bump one-way secret door -> opens from the interior/alcove push side (2+ solid neighbors around leader)
    if (tile === 'door_secret_oneway') {
      const solidNeighbors = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([ox, oy]) => {
        const nt = floor.tiles[leader.y + oy]?.[leader.x + ox];
        return !nt || nt === 'wall' || nt === 'void' || nt === 'door_secret_oneway' || nt === 'door_secret';
      }).length;
      if (solidNeighbors >= 2) {
        floor.tiles[ny][nx] = 'door_secret_open';
        floor.explored[ny][nx] = true;
        sfx.play('door');
        this.spawnFloat(nx, ny, 'ONE-WAY OPEN!', '#62e5ff');
        this.addLog(`${leader.name} depresses a recessed latch on this side — a hidden one-way stone panel swings silently open!`, 'gold');
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        this.checkForCombatTrigger();
        this.emit();
        return;
      }
      return;
    }

    // Bump closed door -> open
    if (tile === 'door_closed') {
      floor.tiles[ny][nx] = 'door_open';
      sfx.play('door');
      this.addLog(`${leader.name} pushes open the creaking wooden door.`, 'normal');
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
      this.emit();
      return;
    }

    // Bump locked door -> open Option B Lock Action Card (Pick / Key / Knock / Pry or Bash)!
    if (tile === 'door_locked') {
      if (this.onLockInteraction) {
        this.onLockInteraction(this.buildLockInteractionInfo(floor, { kind: 'door', x: nx, y: ny }));
        return;
      }
      this.attemptUnlockDoor(floor, nx, ny);
      this.emit();
      return;
    }

    // Bump barred iron portcullis -> hint to find linked wall lever!
    if (tile === 'gate_closed') {
      this.addLog(
        'A heavy iron portcullis bars the way — you can peer through the bars, but you must pull a wall lever to raise it!',
        'warn'
      );
      this.emit();
      return;
    }

    // Bump destructible bricked-up / cracked masonry wall!
    if (tile === 'rubble_wall') {
      const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
      const strongest = [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
      const bestStr = strongest ? abilityMod(strongest.abilities.str) : 0;
      const roll = rollDie(6) + bestStr + (hasCrowbar ? 4 : 0);
      if (hasCrowbar || roll >= 4) {
        floor.tiles[ny][nx] = 'floor';
        sfx.play('door');
        this.vfx.triggerShake(5, 210);
        this.spawnFloat(nx, ny, 'BREACHED!', '#ffd859');
        const codex = this.getCodex();
        codex.stats.crackedWallsBreached += 1;
        this.state.delveMonsterXp += 35;
        this.addLog(
          hasCrowbar
            ? `${strongest?.name ?? leader.name} pries down the crumbling mortared wall with the Iron Crowbar! (+35 Delve XP · radius 5 noise)`
            : `${strongest?.name ?? leader.name} smashes through the weakened brick wall (${roll} vs 4)! (+35 Delve XP · loud crash alerts nearby rooms!)`,
          'gold'
        );
        this.emitDungeonNoise(floor, nx, ny, hasCrowbar ? 5 : 8, !hasCrowbar);
        floor.turnClock = (floor.turnClock ?? 0) + (hasCrowbar ? 2 : 4);
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        this.checkForCombatTrigger();
      } else {
        sfx.play('miss');
        this.emitDungeonNoise(floor, nx, ny, 7, true);
        floor.turnClock = (floor.turnClock ?? 0) + 3;
        this.addLog(
          `THUD! The mortared brick wall holds firm (${roll} vs 4) — the hammering echoes down the hall! Bring an Iron Crowbar or try again.`,
          'warn'
        );
        this.advanceExplorationTurn(floor);
      }
      this.emit();
      return;
    }

    // Bump retracted drawbridge / chasm gap -> open adjacent OSR obstacle choice if present!
    if (tile === 'bridge_closed') {
      const obs = (floor.props ?? []).find(
        (p) => p.kind === 'obstacle' && !p.used && Math.abs(p.x - nx) + Math.abs(p.y - ny) <= 1
      );
      if (obs?.dialogueNpcId) {
        this.startNpcDialogue(obs.dialogueNpcId, { propId: obs.id });
        return;
      }
      this.addLog('A yawning mist-filled chasm gap bars the way — find a way to bridge or lower the drawbridge!', 'warn');
      this.emit();
      return;
    }

    // Bump spiked door -> pry spike loose
    if (tile === 'door_spiked') {
      floor.tiles[ny][nx] = 'door_open';
      this.addLog(`${leader.name} pries loose the iron spike and opens the door.`, 'warn');
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
      this.emit();
      return;
    }

    // Bumping your parked Expedition Cart on the Floor 0 Staging Clearing opens the Cart Manifest!
    if (
      floor.isExteriorClearing &&
      floor.cartPad &&
      this.state.cart?.attached &&
      nx === floor.cartPad.x &&
      ny === floor.cartPad.y
    ) {
      this.onOpenCartManifest?.();
      return;
    }

    // Bump friendly Dungeon NPC: first bump opens conversation; once spoken to, step cleanly past them (talk anytime with [E] or click)!
    const npcAtTarget = (floor.npcs ?? []).find((n) => !n.removed && n.x === nx && n.y === ny);
    if (npcAtTarget && !npcAtTarget.talked) {
      npcAtTarget.talked = true;
      this.startNpcDialogue(npcAtTarget.npcId, { dungeonNpcId: npcAtTarget.id });
      return;
    }

    // Interactive POI prop on target tile:
    // Only un-used Oil Barrels physically block walking; notes & key caches are walkable floor items!
    const propAtTarget = (floor.props ?? []).find((p) => p.x === nx && p.y === ny && !p.used);
    if (propAtTarget) {
      if (propAtTarget.kind === 'oil_barrel') {
        this.addLog(
          'Volatile Oil Cask blocks the tile — click it from 2-4 tiles away (or attack/throw oil in combat) to detonate a 3x3 fire blast!',
          'warn'
        );
        this.emit();
        return;
      }
      if (
        propAtTarget.kind === 'lever' ||
        propAtTarget.kind === 'shrine' ||
        propAtTarget.kind === 'library' ||
        propAtTarget.kind === 'toan_egg' ||
        propAtTarget.kind === 'obstacle' ||
        propAtTarget.kind === 'vault_seal' ||
        propAtTarget.kind === 'shortcut_shaft' ||
        propAtTarget.kind === 'oddity'
      ) {
        this.interactWithAdjacentProp(nx, ny);
        return;
      }
      // Notes & Key Caches trigger on step AND allow walking straight onto the tile!
      if (propAtTarget.kind === 'note' || propAtTarget.kind === 'key_cache') {
        this.interactWithAdjacentProp(nx, ny);
      }
    }

    // Bump unopened chest -> show Option B Chest Action Card if locked or has detected armed trap!
    const chestAtTarget = floor.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
    if (chestAtTarget) {
      const needsChoice =
        Boolean(chestAtTarget.locked) ||
        Boolean(chestAtTarget.trapped && chestAtTarget.trapDetected && !chestAtTarget.trapDisarmed);
      if (needsChoice && this.onLockInteraction) {
        this.onLockInteraction(this.buildLockInteractionInfo(floor, { kind: 'chest', chest: chestAtTarget }));
        return;
      }
      this.tryOpenChest(floor, chestAtTarget);
      this.emit();
      return;
    }

    if (!isWalkableTile(tile)) return;

    // Bumping a hostile/wary monster engages it; Truce & Surrendered monsters let you walk straight through!
    const monsterAtTarget = floor.monsters.find(
      (m) =>
        m.alive &&
        m.x === nx &&
        m.y === ny &&
        m.disposition !== 'truce' &&
        m.disposition !== 'surrendered'
    );
    if (monsterAtTarget) {
      this.engageMonster(monsterAtTarget);
      this.emit();
      return;
    }

    // Advance party in Marching Order
    this.pendingBarrelConfirmId = null;
    sfx.play('step');
    const living = this.getLivingParty();
    const prevPositions = living.map((m) => ({ x: m.x, y: m.y }));
    living[0].facing = this.computeFacing(living[0].x, living[0].y, nx, ny, living[0].facing);
    living[0].x = nx;
    living[0].y = ny;

    for (let i = 1; i < living.length; i++) {
      living[i].facing = this.computeFacing(living[i].x, living[i].y, prevPositions[i - 1].x, prevPositions[i - 1].y, living[i].facing);
      living[i].x = prevPositions[i - 1].x;
      living[i].y = prevPositions[i - 1].y;
    }

    // B6 Heroic Escort: Simion Torenescu actively trails behind your vanguard through Lantern Alley!
    if (
      floor.blueprintId === 'b6_streets_f2' &&
      this.getWorldFlag('b6_escorting_simion') &&
      !this.getWorldFlag('b6_simion_assassinated') &&
      !this.getWorldFlag('b6_flaviare_slain')
    ) {
      const simion = (floor.npcs ?? []).find((n) => n.npcId === 'b6_simion_wharf' && !n.removed);
      const tailPos = prevPositions[living.length - 1];
      if (simion && tailPos) {
        const occupiedByParty = living.some((m) => m.x === tailPos.x && m.y === tailPos.y);
        const occupiedByMonster = floor.monsters.some((m) => m.alive && m.x === tailPos.x && m.y === tailPos.y);
        if (!occupiedByParty && !occupiedByMonster) {
          simion.x = tailPos.x;
          simion.y = tailPos.y;
        }
      }
    }

    // Trap checks across ALL moving party members BEFORE passive senses on the newly stepped tile
    // (so passive senses warn about nearby traps ahead, rather than retroactively cancelling a trap you just stepped onto!)
    for (let i = 0; i < living.length; i++) {
      const m = living[i];
      if (!m.alive) continue;
      this.checkAndTriggerPartyTrap(floor, m, i === 0);
    }

    // Passive Elf Secret Door Sense & Dwarf Stonework Trap Sense!
    this.runPassiveClassSenses(floor, nx, ny);

    // EX-3 Environmental Storytelling: stepping onto floor tracks, telegraphed weakness clues, or a fallen comrade's memorial!
    const clueHere = (floor.clues ?? []).find((c) => !c.observed && c.x === nx && c.y === ny);
    if (clueHere && (clueHere.kind === 'fallen_hero' || !this.isPartyInDarkness())) {
      clueHere.observed = true;
      if (clueHere.kind === 'fallen_hero') {
        sfx.play('heal');
        this.vfx.spawnGoldSparkle(nx, ny);
        this.state.delveMonsterXp += 15;
        for (const h of this.getLivingHeroes()) {
          h.fearWardRounds = Math.max(h.fearWardRounds ?? 0, 10);
        }
        this.spawnFloat(nx, ny, 'IN MEMORIAM · +15 XP', '#ffe98a');
        this.addLog(clueHere.observation, 'gold');
      } else if (clueHere.monsterKind && clueHere.revealsWeakness && clueHere.weaknessHint) {
        sfx.play('quest');
        this.state.delveMonsterXp += 15;
        this.spawnFloat(nx, ny, 'WEAKNESS CLUE! +15 XP', '#62e5ff');
        this.addLog(`🔍 ${clueHere.title}: ${clueHere.observation}`, 'magic');
        this.recordBestiaryWeaknessObserved(clueHere.monsterKind, clueHere.weaknessHint);
        this.recordCodexLore({
          id: `clue_${floor.seed}_${clueHere.x}_${clueHere.y}`,
          category: 'note',
          title: clueHere.title,
          body: clueHere.observation,
          locationLabel: this.getCurrentCodexLocationLabel(),
        });
      } else {
        this.spawnFloat(nx, ny, 'TRACKS!', '#ffd859');
        this.addLog(`🔍 ${clueHere.title}: ${clueHere.observation}`, 'gold');
        if (clueHere.monsterKind) {
          this.recordBestiarySighting(clueHere.monsterKind, this.getCurrentCodexLocationLabel());
        }
      }
    }

    const chestHere = floor.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
    if (chestHere) {
      const needsChoice =
        Boolean(chestHere.locked) ||
        Boolean(chestHere.trapped && chestHere.trapDetected && !chestHere.trapDisarmed);
      if (needsChoice && this.onLockInteraction) {
        this.onLockInteraction(this.buildLockInteractionInfo(floor, { kind: 'chest', chest: chestHere }));
      } else {
        this.tryOpenChest(floor, chestHere);
      }
    }

    if (tile === 'stairs_up') {
      this.addLog(
        floor.depth === 1
          ? 'At the stairs back to town. Press [E] to return & tally all XP!'
          : floor.scriptState?.collapseActive
            ? 'SUNLIT ESCAPE SHAFT! Press [E] to scramble out of the collapsing Pit to Town!'
            : floor.blueprintId === 'b6_streets_f2'
              ? 'At the cellar hatch down to Act I: Specularum Cellars. Press [E] to descend back into the cellars.'
              : `At stairs up to Floor ${floor.depth - 1}. Press [E] to ascend.`,
        'gold'
      );
    } else if (tile === 'stairs_down') {
      this.addLog(
        floor.blueprintId === 'b6_cellars_f1'
          ? 'Cellar stairs lead UP to Specularum Street Level (Act II). Press [E] to climb up to the streets!'
          : `Stone stairs descend to Floor ${floor.depth + 1}. Press [E] to descend.`,
        floor.blueprintId === 'b6_cellars_f1' ? 'gold' : 'warn'
      );
    }

    // Hazardous terrain effects (Acid Pool of Purity, Elemental Quickcrete, Looping Maze!)
    if (tile === 'acid') {
      if (this.getWorldFlag('pit_silvery_ward')) {
        this.addLog('Your Silvery Elixir film repels the caustic muck of the Pool of Purity!', 'magic');
      } else {
        const burn = rollDie(3);
        sfx.play('trap');
        this.spawnFloat(nx, ny, `ACID -${burn}`, '#7dff8e');
        this.addLog(`Caustic acid burns ${leader.name} for ${burn} dmg! (Drink the Silvery Elixir from Area 2-10 to cross safely!)`, 'danger');
        this.damagePartyMember(leader, burn, 'Pool of Purity Acid');
      }
    } else if (tile === 'quickcrete') {
      const save = this.rollSavingThrow(leader, 'breath');
      if (!save.passed) {
        const crush = rollDie(6);
        sfx.play('trap');
        this.spawnFloat(nx, ny, `SINK -${crush}!`, '#d9a441');
        this.addLog(`Quickcrete drags ${leader.name} under (${save.roll} vs ${save.target}) for ${crush} crushing dmg!`, 'danger');
        this.damagePartyMember(leader, crush, 'Elemental Quickcrete');
      } else {
        this.addLog(`${leader.name} keeps footing across the shifting Quickcrete (${save.roll} vs ${save.target}).`, 'warn');
      }
    } else if (tile === 'maze_black' && !floor.mazeSolved) {
      const shock = rollDie(4);
      floor.mazeVisited = [];
      sfx.play('trap');
      this.spawnFloat(nx, ny, `SHOCK -${shock}!`, '#b784ff');
      this.addLog(`LOOPING MAZE: Stepping on black marble triggers an entropic shock (-${shock} HP to ${leader.name}) and resets the pattern! Stay on WHITE tiles without backtracking!`, 'danger');
      this.damagePartyMember(leader, shock, 'Looping Maze Shock');
    } else if (tile === 'maze_white' && !floor.mazeSolved) {
      if (!Array.isArray(floor.mazeVisited)) floor.mazeVisited = [];
      const mKey = `${nx},${ny}`;
      if (floor.mazeVisited.includes(mKey)) {
        const shock = rollDie(4);
        floor.mazeVisited = [mKey];
        sfx.play('trap');
        this.spawnFloat(nx, ny, `BACKTRACK -${shock}!`, '#b784ff');
        this.addLog(`LOOPING MAZE: Backtracking across visited marble shocks ${leader.name} (-${shock} HP) and resets the pattern!`, 'warn');
        this.damagePartyMember(leader, shock, 'Looping Maze Backtrack');
      } else {
        floor.mazeVisited.push(mKey);
        const totalWhite = floor.tiles.reduce(
          (acc, row) => acc + row.filter((t) => t === 'maze_white').length,
          0
        );
        if (floor.mazeVisited.length >= Math.max(6, totalWhite - 1)) {
          floor.mazeSolved = true;
          this.setWorldFlag('pit_maze_blessing', true);
          for (let my = 0; my < floor.height; my++) {
            for (let mx = 0; mx < floor.width; mx++) {
              if (floor.tiles[my][mx] === 'gate_closed' && Math.hypot(mx - nx, my - ny) <= 8) {
                floor.tiles[my][mx] = 'gate_open';
                floor.explored[my][mx] = true;
                this.spawnFloat(mx, my, 'MAZE SOLVED!', '#62e5ff');
              }
            }
          }
          sfx.play('levelup');
          this.vfx.spawnHolyWave(nx, ny);
          this.addLog(
            'LOOPING MAZE MASTERED! The hidden double doors grind open, and sacred insight grants Clerics +1 Turn vs Pit Cultists & Toans!',
            'gold'
          );
        } else {
          this.addLog(`Looping Maze pattern glows beneath your boots (${floor.mazeVisited.length}/${Math.max(6, totalWhite - 1)} white tiles traced — do not step on black or backtrack!).`, 'magic');
        }
      }
    }

    // Hint if standing on a Portal / Tentacle Elevator
    const portalHere = (floor.portals ?? []).find((p) => p.x === nx && p.y === ny);
    if (portalHere) {
      this.addLog(`${portalHere.name}: Press [E] or click it to activate!`, 'magic');
    }

    // Shallow/deep underground water check (B1 Area L Water Pit & torch-dousing hazard!)
    if (tile === 'water_shallow') {
      const encWater = computePartyEncumbrance(this.state);
      if (encWater.tier === 'overloaded') {
        const save = this.rollSavingThrow(leader, 'breath');
        if (!save.passed) {
          const dmg = rollDie(3);
          this.spawnFloat(nx, ny, `UNDERTOW -${dmg}`, '#5ea6ff');
          this.addLog(`Overloaded gear drags ${leader.name} down in the icy underground pool (-${dmg} HP)! Drop weight or wade carefully.`, 'danger');
          this.damagePartyMember(leader, dmg, 'Deep Underground Pool');
        }
      }
      if (!this.isFloorSunlit(floor) && this.state.supplies.torchTurnsLeft > 0 && rollDie(5) === 1) {
        this.douseActiveTorch('Wading through icy water');
      }
    }

    // Fire any reusable corridor/room triggers (Magic Mouths, Wind Corridor, Portcullis Trap, Silent Teleporters, Cross-Floor Pit, Bat Cavern!)
    const triggerHandledMove = this.checkFloorTriggers(floor, nx, ny);
    if (triggerHandledMove) {
      this.emit();
      return;
    }

    this.advanceExplorationTurn(floor);
    this.recomputeVisibility();
    if (!this.isPartyWiped()) {
      this.checkRoomEntryNarration(floor);
      this.checkForCombatTrigger();
    }
    this.emit();
  }

  public getCurrentRoomNarration(): RoomNarration | null {
    const dungeon = getCurrentDungeon(this.state);
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!dungeon || !floor || !leader || dungeon.id === '__wilderness__' || floor.isExteriorClearing) {
      return null;
    }
    const idx = getRoomIndexAt(floor, leader.x, leader.y);
    if (idx === -1) return null;
    return getRoomNarration(dungeon, floor, idx);
  }

  private checkRoomEntryNarration(floor: DungeonFloor): void {
    const dungeon = getCurrentDungeon(this.state);
    const leader = this.getLeader();
    if (!dungeon || !leader || dungeon.id === '__wilderness__' || floor.isExteriorClearing) return;
    if (this.isPartyInDarkness()) return;

    const roomIdx = getRoomIndexAt(floor, leader.x, leader.y);
    if (roomIdx === -1) return;
    if (!Array.isArray(floor.visitedRooms)) floor.visitedRooms = [];
    if (floor.visitedRooms.includes(roomIdx)) return;

    floor.visitedRooms.push(roomIdx);
    const narration = getRoomNarration(dungeon, floor, roomIdx);
    if (narration) {
      this.onRoomNarration?.(narration);
    }
  }

  private checkAndTriggerPartyTrap(
    floor: DungeonFloor,
    member: PartyMember,
    allowInstinctDodge = false
  ): void {
    if (!member.alive) return;
    const trap = floor.traps.find(
      (t) => !t.disarmed && (t.kind === 'pit' || !t.triggered) && t.x === member.x && t.y === member.y
    );
    if (!trap) return;

    // Pit traps remain an open physical hazard until disarmed/bridged — stepping onto one ALWAYS deals fall damage!
    if (trap.kind !== 'pit') {
      if (trap.detected) {
        if (allowInstinctDodge) {
          const hasThief = this.getLivingHeroes().some((m) => m.heroClass === 'thief');
          this.addLog(
            hasThief
              ? 'Carefully skirted past the armed trap — press [R] or click it with your Thief to disarm!'
              : 'The party carefully skirts past the marked trap.',
            'good'
          );
        }
        return;
      }

      if (
        allowInstinctDodge &&
        !this.isPartyInDarkness() &&
        (member.heroClass === 'thief' || member.heroClass === 'dwarf') &&
        Math.random() < 0.55
      ) {
        trap.detected = true;
        this.spawnFloat(trap.x, trap.y, 'TRAP!', '#f5c542');
        this.addLog(`${member.name}'s instincts spot a hidden trap just in time!`, 'gold');
        return;
      }
    }

    const wasAlreadyOpen = Boolean(trap.triggered);
    trap.detected = true;
    trap.triggered = true;
    sfx.play('trap');
    const tx = trap.x;
    const ty = trap.y;

    if (trap.kind === 'gas_vent') {
      this.spawnGasCloud(floor, tx, ty);
      if (this.isMemberPoisonImmune(member)) {
        this.spawnFloat(tx, ty, 'VENOMWARD!', '#7dffb2');
        this.addLog(`HISSS! ${member.name}'s Venomward armor neutralizes the toxic vent fumes!`, 'good');
      } else {
        const save = this.rollSavingThrow(member, 'deathPoison');
        const dmg = rollDie(4);
        if (save.passed) {
          this.spawnFloat(tx, ty, `GAS -${dmg}`, '#7dff8e');
          this.addLog(
            `HISSS! ${member.name} trips a Gas Vent (${dmg} dmg, saved vs Poison) — toxic green fumes flood the hall!`,
            'warn'
          );
          this.damagePartyMember(member, dmg, 'Gas Vent Trap');
        } else {
          member.poisoned = true;
          const total = dmg + rollDie(4);
          this.spawnFloat(tx, ty, `TOXIC -${total}!`, '#6be04c');
          this.addLog(
            `HISSS! ${member.name} inhales toxic vent fumes (failed Save ${save.roll} vs ${save.target}) — ${total} dmg & POISONED!`,
            'danger'
          );
          this.damagePartyMember(member, total, 'Gas Vent Trap');
        }
      }
    } else if (trap.kind === 'poison_needle') {
      this.vfx.spawnPoisonBurst(tx, ty);
      if (this.isMemberPoisonImmune(member)) {
        this.spawnFloat(tx, ty, 'VENOMWARD!', '#7dffb2');
        this.addLog(`SNAP! ${member.name}'s Venomward gear shrugs off the poison dart!`, 'good');
      } else {
        const save = this.rollSavingThrow(member, 'deathPoison');
        const dmg = rollDie(4);
        this.spawnEffect('hit_flash', tx, ty, tx, ty, '#58c96b');
        if (save.passed) {
          this.spawnFloat(tx, ty, `DART -${dmg}`, '#ff9447');
          this.addLog(
            `SNAP! ${member.name} triggers a poison dart (${dmg} dmg) — SAVED vs Poison (${save.roll} vs ${save.target})!`,
            'warn'
          );
          this.damagePartyMember(member, dmg, 'Poison Dart Trap', true);
        } else {
          member.poisoned = true;
          const total = dmg + rollDie(4);
          this.spawnFloat(tx, ty, `POISON -${total}!`, '#6be04c');
          this.addLog(
            `SNAP! ${member.name} fails Save vs Poison (${save.roll} vs ${save.target}) — ${total} dmg & POISONED!`,
            'danger'
          );
          this.damagePartyMember(member, total, 'Poison Trap');
        }
      }
    } else {
      const dmg = rollDie(trap.damageSides);
      this.vfx.triggerShake(5, 180);
      this.vfx.spawnBurst(tx, ty, 14, ['#ff5c5c', '#966338', '#4c5973'], 95, 380);
      this.spawnFloat(tx, ty, `PIT -${dmg}`, '#ff5c5c');
      this.spawnEffect('hit_flash', tx, ty, tx, ty, '#ff5c5c');
      this.addLog(
        wasAlreadyOpen
          ? `WHOA! ${member.name} falls into the open pit trap for ${dmg} damage! (Disarm with a Thief to remove it.)`
          : `CLICK! ${member.name} plunges into a concealed pit trap for ${dmg} damage!`,
        'danger'
      );
      this.damagePartyMember(member, dmg, 'Pit Trap', true);
      if (this.state.supplies.torchTurnsLeft > 0 && rollDie(3) === 1) {
        this.douseActiveTorch('Tumbling into the pit trap');
      }
    }
  }

  private runPassiveClassSenses(floor: DungeonFloor, x: number, y: number): void {
    const leader = this.getLeader();

    // Lantern of Revealing / Red Glass Wand: automatically exposes hidden traps & secret doors within 3 tiles!
    if (this.hasPartyTrait('revealing') || this.hasPartyTrait('divination_wand')) {
      const relicLabel = this.hasPartyTrait('divination_wand') ? 'Red Glass Wand' : 'Lantern of Revealing';
      for (const trap of floor.traps) {
        if (trap.detected || trap.triggered || trap.disarmed) continue;
        if (Math.hypot(trap.x - x, trap.y - y) <= 3.2) {
          trap.detected = true;
          this.spawnFloat(trap.x, trap.y, 'REVEALED!', '#62e5ff');
          this.addLog(`The ${relicLabel} exposes a hidden trap in the stonework!`, 'magic');
        }
      }
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if (floor.tiles[sy]?.[sx] === 'door_secret' || floor.tiles[sy]?.[sx] === 'door_secret_oneway') {
            floor.tiles[sy][sx] = 'door_secret_open';
            floor.explored[sy][sx] = true;
            this.getCodex().stats.secretDoorsFound += 1;
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'REVEALED!', '#62e5ff');
            this.addLog(`The ${relicLabel} illuminates a hidden SECRET DOOR!`, 'magic');
          } else if (floor.tiles[sy]?.[sx] === 'wall_cracked') {
            floor.tiles[sy][sx] = 'rubble_wall';
            floor.explored[sy][sx] = true;
            this.vfx.spawnArcaneImpact(sx, sy, '255, 216, 89');
            this.spawnFloat(sx, sy, 'CRACKED WALL!', '#ffd859');
            this.addLog(`The ${relicLabel} highlights hollow, crumbling masonry — bump to breach it!`, 'magic');
          }
        }
      }
    }

    // OSR Thief Passive Scouting: works from ANY slot (with an extra bonus when leading on Point!)
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    if (thief) {
      const onPoint = leader?.id === thief.id;
      const skills = getThiefSkills(thief, Boolean(this.state.supplies.hasThievesTools), onPoint);
      const trapSpotChance = Math.min(0.88, (onPoint ? 0.58 : 0.42) + (thief.level - 1) * 0.06);
      for (const trap of floor.traps) {
        if (trap.detected || trap.triggered || trap.disarmed) continue;
        if (Math.abs(trap.x - x) + Math.abs(trap.y - y) <= 2 && Math.random() < trapSpotChance) {
          trap.detected = true;
          this.spawnFloat(trap.x, trap.y, 'TRAP SPOTTED!', '#ffd859');
          this.addLog(
            `${thief.name} ${onPoint ? 'scouts ahead on point and ' : ''}marks a hidden floor trap! Press [R] or click it to Disarm (${skills.findRemoveTrapsPct}%).`,
            'gold'
          );
        }
      }

      // Spot trapped treasure chests nearby!
      for (const chest of floor.chests) {
        if (chest.opened || !chest.trapped || chest.trapDisarmed || chest.trapDetected) continue;
        if (Math.abs(chest.x - x) + Math.abs(chest.y - y) <= 2 && Math.random() < trapSpotChance) {
          chest.trapDetected = true;
          this.spawnFloat(chest.x, chest.y, 'TRAPPED CHEST!', '#ff9447');
          this.addLog(
            `${thief.name} spots a hairline lock-trap wire on the nearby chest! Bump to disarm & pick (${skills.findRemoveTrapsPct}%).`,
            'gold'
          );
        }
      }

      const secretSpotChance = Math.min(0.78, (onPoint ? 0.45 : 0.3) + (thief.level - 1) * 0.05);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if ((floor.tiles[sy]?.[sx] === 'door_secret' || floor.tiles[sy]?.[sx] === 'door_secret_oneway') && Math.random() < secretSpotChance) {
            floor.tiles[sy][sx] = 'door_secret_open';
            floor.explored[sy][sx] = true;
            this.getCodex().stats.secretDoorsFound += 1;
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'SECRET DOOR!', '#62e5ff');
            this.addLog(`${thief.name} spots a hidden SECRET DOOR in the masonry!`, 'gold');
          }
        }
      }
    }

    const elf = this.getLivingHeroes().find((m) => m.heroClass === 'elf');
    if (elf) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if ((floor.tiles[sy]?.[sx] === 'door_secret' || floor.tiles[sy]?.[sx] === 'door_secret_oneway') && Math.random() < 0.5) {
            floor.tiles[sy][sx] = 'door_secret_open';
            floor.explored[sy][sx] = true;
            this.getCodex().stats.secretDoorsFound += 1;
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'SECRET DOOR!', '#62e5ff');
            this.addLog(`${elf.name}'s elven eyes spot a hidden SECRET DOOR in the masonry!`, 'gold');
          }
        }
      }
    }

    const dwarf = this.getLivingHeroes().find((m) => m.heroClass === 'dwarf');
    const stoneSenseHero =
      dwarf ??
      this.getLivingHeroes().find(
        (m) => m.backstoryId && getBackstoryDef(m.backstoryId)?.perkId === 'stone_sense'
      );
    if (dwarf) {
      for (const trap of floor.traps) {
        if (trap.detected || trap.triggered || trap.disarmed) continue;
        if (Math.abs(trap.x - x) + Math.abs(trap.y - y) <= 2 && Math.random() < 0.55) {
          trap.detected = true;
          this.spawnFloat(trap.x, trap.y, 'TRAP!', '#ffd859');
          this.addLog(`${dwarf.name} spots telltale dwarven stonework — hidden trap marked!`, 'gold');
        }
      }
    }
    if (stoneSenseHero) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if (floor.tiles[sy]?.[sx] === 'wall_cracked' && Math.random() < 0.78) {
            floor.tiles[sy][sx] = 'rubble_wall';
            floor.explored[sy][sx] = true;
            this.vfx.spawnArcaneImpact(sx, sy, '255, 216, 89');
            this.spawnFloat(sx, sy, 'CRACKED WALL!', '#ffd859');
            this.addLog(
              `${stoneSenseHero.name}'s stone-sense detects hollow, weakened masonry! Bump to pry with a Crowbar or smash open!`,
              'gold'
            );
          }
        }
      }
    }
  }

  public buildLockInteractionInfo(
    floor: DungeonFloor,
    target: { kind: 'door'; x: number; y: number } | { kind: 'chest'; chest: ChestEntity }
  ): LockInteractionInfo {
    const living = this.getLivingHeroes();
    const thief = living.find((m) => m.heroClass === 'thief');
    const leader = this.getLeader();
    const hasTools = Boolean(this.state.supplies.hasThievesTools);
    const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
    const strongest = [...living].sort((a, b) => b.abilities.str - a.abilities.str)[0];
    const strMod = strongest ? abilityMod(strongest.abilities.str) : 0;
    const forceBonus = strMod + (hasCrowbar ? 4 : 0);
    const forceNeed = Math.max(2, Math.min(20, 13 - forceBonus));
    const forcePct = Math.max(5, Math.min(95, (21 - forceNeed) * 5));
    const knockCaster = living.find(
      (h) => h.spellsRemaining.includes('knock') || h.scrolls.includes('knock')
    );
    const key = this.state.keys?.[0];
    const warnings: string[] = [];
    const options: LockActionOption[] = [];

    if (target.kind === 'door') {
      const doorKey = `${target.x},${target.y}`;
      const jammed = Boolean(floor.jammedDoors?.includes(doorKey));
      if (jammed) {
        warnings.push('⚠ Lock tumbler is JAMMED — cannot be picked again (use Key, Knock, or Pry/Bash).');
      } else if (!thief) {
        warnings.push('No living Thief in the band — unlock via Key, Knock, or loud Brute Force.');
      } else if (!hasTools) {
        warnings.push("Thief has no Thieves' Tools (-15% Open Locks — buy a replacement kit in Town).");
      }

      if (key) {
        options.push({
          method: 'key',
          label: `Unlock with ${key.name}`,
          tag: '100% · Silent',
          detail: 'Unlocks the iron door cleanly with zero noise.',
          tone: 'gold',
        });
      }
      if (knockCaster) {
        const isScroll = !knockCaster.spellsRemaining.includes('knock');
        options.push({
          method: 'knock',
          label: `Cast Knock (${knockCaster.name}${isScroll ? ' · Scroll' : ''})`,
          tag: '100% · Silent',
          detail: 'Magically unbars even jammed locks silently.',
          tone: 'magic',
        });
      }
      if (thief) {
        const skills = getThiefSkills(thief, hasTools, leader?.id === thief.id);
        if (!jammed) {
          options.push({
            method: 'pick',
            label: `Pick Lock (${thief.name})`,
            tag: `${skills.openLocksPct}% · Silent · 1 Try`,
            detail: hasTools
              ? '1 silent attempt (+15 XP). Failure jams the lock; roll 95+ jams & snaps Thieves’ Tools!'
              : '1 silent attempt (+15 XP). Failure jams the lock permanently (no tools to snap).',
            tone: 'gold',
          });
        } else {
          options.push({
            method: 'pick',
            label: `Pick Lock (${thief.name}) — Jammed`,
            tag: 'JAMMED',
            detail: 'Broken/jammed tumbler cannot be picked.',
            tone: 'normal',
            disabled: true,
          });
        }
      }
      options.push({
        method: 'force',
        label: hasCrowbar
          ? `Pry Open with Crowbar (${strongest?.name ?? 'Party'})`
          : `Bash Door Open (${strongest?.name ?? 'Party'})`,
        tag: hasCrowbar ? `${forcePct}% (STR+4) · Noisy` : `${forcePct}% (STR) · Very Loud`,
        detail: hasCrowbar
          ? 'Pries lock open (radius 6 noise, +3T clock, 1-in-6 wandering patrol risk).'
          : 'Loud crash (radius 9 alerts nearby rooms, +5T clock, 1-in-6 patrol check!).',
        tone: 'danger',
      });

      return {
        targetKind: 'door',
        x: target.x,
        y: target.y,
        title: 'Locked Iron-Bound Door',
        subtitle: jammed
          ? 'The keyhole is jammed solid — choose how to get through.'
          : 'A heavy iron lock bars the passage — choose your approach.',
        statusWarnings: warnings,
        options,
      };
    }

    // Chest interaction card
    const chest = target.chest;
    const armedTrap = Boolean(chest.trapped && !chest.trapDisarmed);
    const detectedTrap = Boolean(armedTrap && chest.trapDetected);
    const trapJammed = Boolean(chest.trapDisarmFailed);
    const trapLabel =
      chest.trapped === 'poison_needle'
        ? 'Poison Needle'
        : chest.trapped === 'gas_blister'
          ? 'Gas Blister'
          : 'Spring Dart';

    if (detectedTrap && !trapJammed) {
      warnings.push(`⚠ ARMED TRAP DETECTED: ${trapLabel} — Disarm before picking or forcing!`);
    } else if (detectedTrap && trapJammed) {
      warnings.push(
        `⚠ TRAP JAMMED ARMED (${trapLabel}) — Cannot be disarmed! Opening or smashing will spring it (-2 Save if smashed)!`
      );
    }
    if (chest.locked && chest.jammed) {
      warnings.push('⚠ Padlock is JAMMED — cannot be picked again (use Key, Knock, or Pry/Smash).');
    } else if (chest.locked && thief && !hasTools) {
      warnings.push("Thief has no Thieves' Tools (-15% Open Locks — buy a replacement kit in Town).");
    }

    if (detectedTrap && thief) {
      const disarmPct = this.getThiefDisarmChance(thief);
      if (!trapJammed) {
        options.push({
          method: 'disarm',
          label: `Disarm ${trapLabel} (${thief.name})`,
          tag: `${disarmPct}% · 1 Try`,
          detail: `Success: +35 XP & +15 GP. Narrow miss locks trap armed; roll >${Math.min(100, disarmPct + 15)}% springs it!`,
          tone: 'gold',
        });
      } else {
        options.push({
          method: 'disarm',
          label: `Disarm ${trapLabel} — Jammed`,
          tag: 'JAMMED',
          detail: 'Trap pins locked up armed — any further tampering will detonate it.',
          tone: 'normal',
          disabled: true,
        });
      }
    }

    if (chest.locked) {
      if (key) {
        options.push({
          method: 'key',
          label: `Unlock Padlock with ${key.name}`,
          tag: '100% · Silent',
          detail: 'Unlocks cleanly with zero loot damage.',
          tone: 'gold',
        });
      }
      if (knockCaster) {
        const isScroll = !knockCaster.spellsRemaining.includes('knock');
        options.push({
          method: 'knock',
          label: `Cast Knock (${knockCaster.name}${isScroll ? ' · Scroll' : ''})`,
          tag: '100% · Silent',
          detail: 'Magically opens even jammed padlocks with zero loot damage.',
          tone: 'magic',
        });
      }
      if (thief) {
        const skills = getThiefSkills(thief, hasTools, leader?.id === thief.id);
        if (!chest.jammed) {
          options.push({
            method: 'pick',
            label: `Pick Padlock (${thief.name})`,
            tag: `${skills.openLocksPct}% · Silent · 1 Try`,
            detail:
              (hasTools
                ? '1 silent attempt (+15 XP). Failure jams padlock; roll 95+ jams & snaps Thieves’ Tools!'
                : '1 silent attempt (+15 XP). Failure jams padlock permanently.') +
              (detectedTrap ? ' Will spring armed trap!' : ''),
            tone: detectedTrap ? 'danger' : 'gold',
          });
        } else {
          options.push({
            method: 'pick',
            label: `Pick Padlock (${thief.name}) — Jammed`,
            tag: 'JAMMED',
            detail: 'Jammed padlock cannot be picked again.',
            tone: 'normal',
            disabled: true,
          });
        }
      }
      options.push({
        method: 'force',
        label: hasCrowbar
          ? `Pry Chest with Crowbar (${strongest?.name ?? 'Party'})`
          : `Smash Chest Open (${strongest?.name ?? 'Party'})`,
        tag: hasCrowbar ? `${forcePct}% (STR+4) · 20% Smash` : `${forcePct}% (STR) · 50% Smash`,
        detail:
          (hasCrowbar
            ? 'Noisy (radius 6, +3T), 20% chance to ruin fragile potions/scrolls/wands (relics & magic gear safe).'
            : 'Very loud crash (radius 9, +5T, patrol check), 50% ruin fragile items & 15% gold scatter (relics safe).') +
          (detectedTrap ? ' DETONATES TRAP (-2 Save)!' : ''),
        tone: 'danger',
      });
    } else {
      options.push({
        method: 'open',
        label: detectedTrap ? 'Open Lid Anyway (Spring Trap)' : 'Open Chest',
        tag: detectedTrap ? 'DANGER' : 'Safe',
        detail: detectedTrap
          ? `Forces open the unlocked lid — the armed ${trapLabel} will fire!`
          : 'Open the unlocked chest.',
        tone: detectedTrap ? 'danger' : 'gold',
      });
    }

    return {
      targetKind: 'chest',
      x: chest.x,
      y: chest.y,
      chestId: chest.id,
      title: chest.locked ? 'Locked Treasure Chest' : 'Trapped Treasure Chest',
      subtitle: detectedTrap
        ? 'An armed trap and/or heavy lock guards the spoils inside.'
        : 'A stout padlock secures this chest — choose how to open it.',
      statusWarnings: warnings,
      options,
    };
  }

  public resolveLockAction(info: LockInteractionInfo, method: LockActionMethod): void {
    if (this.state.combat.active) return;
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    if (info.targetKind === 'door') {
      if (floor.tiles[info.y]?.[info.x] !== 'door_locked') return;
      this.attemptUnlockDoor(floor, info.x, info.y, method);
      this.emit();
      return;
    }

    const chest = floor.chests.find((c) => !c.opened && c.id === info.chestId);
    if (!chest) return;

    if (method === 'disarm') {
      this.disarmAdjacentTrap(chest.x, chest.y);
      if (!chest.opened && chest.locked && chest.trapDisarmed && this.onLockInteraction) {
        this.onLockInteraction(this.buildLockInteractionInfo(floor, { kind: 'chest', chest }));
      }
      return;
    }

    if (method === 'key') {
      if (!this.state.keys || this.state.keys.length === 0) return;
      const key = this.state.keys[0];
      chest.locked = false;
      chest.jammed = false;
      sfx.play('lockpick');
      this.spawnFloat(chest.x, chest.y - 0.35, 'KEY UNLOCK!', '#ffd859');
      this.addLog(`Unlocked the chest padlock silently using ${key.name}!`, 'good');
      this.advanceExplorationTurn(floor);
      this.tryOpenChest(floor, chest);
      this.emit();
      return;
    }

    if (method === 'knock') {
      const caster = this.getLivingHeroes().find(
        (h) => h.spellsRemaining.includes('knock') || h.scrolls.includes('knock')
      );
      if (!caster) return;
      const src = this.consumeSpellOrScroll(caster, 'knock');
      if (!src) return;
      chest.locked = false;
      chest.jammed = false;
      sfx.play('magic');
      this.vfx.spawnArcaneImpact(chest.x, chest.y, '130, 220, 255');
      this.spawnFloat(chest.x, chest.y - 0.35, 'KNOCK!', '#7ce2ff');
      this.addLog(
        `${caster.name} casts KNOCK${src === 'scroll' ? ' (Scroll)' : ''} — the chest padlock springs open silently with a puff of blue sparks!`,
        'magic'
      );
      this.tryOpenChest(floor, chest);
      this.emit();
      return;
    }

    if (method === 'pick') {
      const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
      if (!thief || chest.jammed) return;
      if (chest.trapped && !chest.trapDisarmed) {
        this.triggerChestLockTrap(chest, thief, 0);
        if (!thief.alive) {
          this.emit();
          return;
        }
      }
      const hasTools = Boolean(this.state.supplies.hasThievesTools);
      const leader = this.getLeader();
      const skills = getThiefSkills(thief, hasTools, leader?.id === thief.id);
      const roll = rollDie(100);
      if (roll <= skills.openLocksPct) {
        chest.locked = false;
        this.state.delveMonsterXp += 15;
        sfx.play('lockpick');
        this.vfx.spawnBurst(chest.x, chest.y, 10, ['#ffd859', '#62e5ff', '#ffffff'], 65, 240);
        this.spawnFloat(chest.x, chest.y - 0.35, `LOCK PICKED (${skills.openLocksPct}%)!`, '#62e5ff');
        this.addLog(
          `CLICK! ${thief.name} picks the chest padlock cleanly${hasTools ? " with Thieves' Tools" : ''} (${roll} vs ${skills.openLocksPct}%, +15 XP)!`,
          'good'
        );
        this.tryOpenChest(floor, chest);
        this.emit();
        return;
      }
      chest.jammed = true;
      sfx.play('miss');
      if (roll >= 95 && hasTools) {
        this.state.supplies.hasThievesTools = false;
        this.spawnFloat(chest.x, chest.y, 'TOOLS SNAPPED!', '#ff5c5c');
        this.addLog(
          `SNAP!! ${thief.name} suffers a catastrophic lockpick fumble (${roll} vs ${skills.openLocksPct}%) — the pick breaks off inside the padlock! Chest lock is JAMMED and your Thieves’ Tools are ruined (buy a replacement kit in Town).`,
          'danger'
        );
      } else {
        this.spawnFloat(chest.x, chest.y, 'LOCK JAMMED!', '#ff9447');
        this.addLog(
          `JAMMED! ${thief.name} fumbles the chest padlock (${roll} vs ${skills.openLocksPct}%) — the tumbler jams shut and cannot be picked again! (Use a Key, Knock, or Pry/Smash it open.)`,
          'warn'
        );
      }
      this.advanceExplorationTurn(floor);
      this.emit();
      return;
    }

    if (method === 'force') {
      const forcer = [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
      const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
      if (chest.trapped && !chest.trapDisarmed && forcer) {
        this.addLog(
          `Forcing the trapped chest springs the concealed mechanism right in ${forcer.name}’s face (-2 Save)!`,
          'danger'
        );
        this.triggerChestLockTrap(chest, forcer, 2);
        if (!forcer.alive) {
          this.emit();
          return;
        }
      }
      const crowbarBonus = hasCrowbar ? 4 : 0;
      const roll = rollDie(20) + (forcer ? abilityMod(forcer.abilities.str) : 0) + crowbarBonus;
      floor.turnClock = (floor.turnClock ?? 0) + (hasCrowbar ? 3 : 5);
      this.emitDungeonNoise(floor, chest.x, chest.y, hasCrowbar ? 6 : 9, false, true);
      if (roll >= 13) {
        chest.locked = false;
        chest.jammed = false;
        sfx.play('door');
        this.vfx.triggerShake(hasCrowbar ? 3 : 5, 160);
        this.spawnFloat(chest.x, chest.y - 0.35, hasCrowbar ? 'PRIED OPEN!' : 'SMASHED!', '#ff9447');
        this.addLog(
          hasCrowbar
            ? `${forcer?.name ?? 'Party'} leverages the Crowbar to pry the chest padlock apart (roll ${roll} vs 13, noisy!).`
            : `${forcer?.name ?? 'Party'} smashes the chest lid open with a thunderous crash (roll ${roll} vs 13)!`,
          'warn'
        );
        this.tryOpenChest(floor, chest, undefined, hasCrowbar ? 'crowbar' : 'smash');
        this.emit();
        return;
      }
      sfx.play('miss');
      this.vfx.triggerShake(3, 120);
      this.spawnFloat(chest.x, chest.y, 'HELD FAST!', '#ff9447');
      this.addLog(
        `${forcer?.name ?? 'Party'} fails to force the chest padlock (roll ${roll} vs 13${hasCrowbar ? ', incl. +4 Crowbar' : ''}) — the loud banging echoes through nearby chambers!`,
        'warn'
      );
      this.advanceExplorationTurn(floor);
      this.emit();
      return;
    }

    if (method === 'open') {
      this.tryOpenChest(floor, chest);
      this.emit();
    }
  }

  private attemptUnlockDoor(
    floor: DungeonFloor,
    nx: number,
    ny: number,
    explicitMethod?: LockActionMethod
  ): void {
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const leader = this.getLeader();
    const doorKey = `${nx},${ny}`;
    const isJammed = Boolean(floor.jammedDoors?.includes(doorKey));

    if (explicitMethod === 'knock') {
      const caster = this.getLivingHeroes().find(
        (h) => h.spellsRemaining.includes('knock') || h.scrolls.includes('knock')
      );
      if (!caster) return;
      const src = this.consumeSpellOrScroll(caster, 'knock');
      if (!src) return;
      floor.tiles[ny][nx] = 'door_open';
      if (floor.jammedDoors) floor.jammedDoors = floor.jammedDoors.filter((k) => k !== doorKey);
      sfx.play('magic');
      this.vfx.spawnArcaneImpact(nx, ny, '130, 220, 255');
      this.spawnFloat(nx, ny, 'KNOCK!', '#7ce2ff');
      this.addLog(
        `${caster.name} casts KNOCK${src === 'scroll' ? ' (Scroll)' : ''} — the iron bolt slides back silently!`,
        'magic'
      );
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
      return;
    }

    if (
      (explicitMethod === 'key' || (!explicitMethod && (!thief || isJammed))) &&
      this.state.keys &&
      this.state.keys.length > 0
    ) {
      const key = this.state.keys[0];
      floor.tiles[ny][nx] = 'door_open';
      if (floor.jammedDoors) floor.jammedDoors = floor.jammedDoors.filter((k) => k !== doorKey);
      sfx.play('lockpick');
      this.spawnFloat(nx, ny, 'KEY UNLOCK!', '#ffd859');
      this.addLog(`Unlocked the iron-bound door silently using ${key.name}!`, 'good');
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
      return;
    }

    if ((explicitMethod === 'pick' || (!explicitMethod && thief && !isJammed)) && thief && !isJammed) {
      const hasTools = Boolean(this.state.supplies.hasThievesTools);
      const skills = getThiefSkills(thief, hasTools, leader?.id === thief.id);
      const roll = rollDie(100);
      if (roll <= skills.openLocksPct) {
        floor.tiles[ny][nx] = 'door_open';
        this.state.delveMonsterXp += 15;
        sfx.play('lockpick');
        this.vfx.spawnBurst(nx, ny, 12, ['#ffd859', '#62e5ff', '#ffffff'], 70, 260);
        this.spawnFloat(nx, ny, `LOCK PICKED (${skills.openLocksPct}%)!`, '#62e5ff');
        this.addLog(
          `CLICK! ${thief.name} deftly picks the iron door lock${hasTools ? " with Thieves' Tools" : ''} (${roll} vs ${skills.openLocksPct}%, +15 XP)!`,
          'gold'
        );
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        this.checkForCombatTrigger();
        return;
      }
      if (!floor.jammedDoors) floor.jammedDoors = [];
      if (!floor.jammedDoors.includes(doorKey)) floor.jammedDoors.push(doorKey);
      sfx.play('miss');
      if (roll >= 95 && hasTools) {
        this.state.supplies.hasThievesTools = false;
        this.spawnFloat(nx, ny, 'TOOLS SNAPPED!', '#ff5c5c');
        this.addLog(
          `SNAP!! ${thief.name} suffers a catastrophic lockpick fumble (${roll} vs ${skills.openLocksPct}%) — the pick shears off inside the keyhole! The door lock is JAMMED and your Thieves’ Tools are broken (buy a new set in Town).`,
          'danger'
        );
      } else {
        this.spawnFloat(nx, ny, 'LOCK JAMMED!', '#ff9447');
        this.addLog(
          `JAMMED! ${thief.name}’s pick binds the tumblers (${roll} vs ${skills.openLocksPct}%) — the door lock is JAMMED and cannot be picked again! (Force with Crowbar/STR, use a Key, or cast Knock.)`,
          'warn'
        );
      }
      this.advanceExplorationTurn(floor);
      return;
    }

    const strongest = [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
    const strMod = strongest ? abilityMod(strongest.abilities.str) : 0;
    const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
    const crowbarBonus = hasCrowbar ? 4 : 0;
    const roll = rollDie(20) + strMod + crowbarBonus;
    floor.turnClock = (floor.turnClock ?? 0) + (hasCrowbar ? 3 : 5);
    if (roll >= 13) {
      floor.tiles[ny][nx] = 'door_open';
      if (floor.jammedDoors) floor.jammedDoors = floor.jammedDoors.filter((k) => k !== doorKey);
      sfx.play('door');
      this.vfx.triggerShake(hasCrowbar ? 3 : 5, 160);
      this.spawnFloat(nx, ny, hasCrowbar ? 'PRIED!' : 'SMASHED!', '#ff9447');
      this.addLog(
        hasCrowbar
          ? `${strongest?.name ?? 'Party'} leverages the Crowbar to pry the locked door open (roll ${roll} vs 13, noisy)!`
          : `${strongest?.name ?? 'Party'} smashes the locked door open with a thunderous crash (roll ${roll} vs 13)!`,
        'warn'
      );
      this.emitDungeonNoise(floor, nx, ny, hasCrowbar ? 6 : 9, false, true);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
    } else {
      sfx.play('miss');
      this.vfx.triggerShake(3, 120);
      this.spawnFloat(nx, ny, 'HELD FAST!', '#ff9447');
      this.addLog(
        `The iron-bound door holds fast (STR roll ${roll} vs 13${hasCrowbar ? ', incl. +4 Crowbar' : ''}) — the loud crash echoes down the hall!`,
        'warn'
      );
      this.emitDungeonNoise(floor, nx, ny, hasCrowbar ? 6 : 9, false, true);
      this.advanceExplorationTurn(floor);
    }
  }

  private triggerChestLockTrap(
    chest: DungeonFloor['chests'][number],
    victim: PartyMember,
    savePenalty = 0
  ): void {
    const trapKind = chest.trapped;
    if (!trapKind || chest.trapDisarmed) return;
    chest.trapDetected = true;
    chest.trapDisarmed = true;
    sfx.play('trap');
    this.vfx.triggerShake(5, 220);

    if (trapKind === 'poison_needle') {
      this.vfx.spawnPoisonBurst(chest.x, chest.y);
      if (this.isMemberPoisonImmune(victim)) {
        this.spawnFloat(victim.x, victim.y, 'VENOMWARD!', '#7dffb2');
        this.addLog(`SNAP! ${victim.name}'s Venomward gear shrugs off the chest poison needle!`, 'good');
      } else {
        const dmg = rollDie(4);
        const save = this.rollSavingThrow(victim, 'deathPoison');
        const adjRoll = save.roll - savePenalty;
        const passed = adjRoll >= save.target;
        if (!passed) victim.poisoned = true;
        this.spawnFloat(victim.x, victim.y, passed ? `NEEDLE -${dmg}` : `POISON NEEDLE -${dmg}!`, '#a6e84f');
        this.addLog(
          passed
            ? `SNAP! A spring-loaded Poison Needle pricks ${victim.name} for ${dmg} dmg (Saved vs Poison ${adjRoll} vs ${save.target})!`
            : `SNAP! A concealed Poison Needle stabs ${victim.name} for ${dmg} dmg (failed Save ${adjRoll} vs ${save.target}${savePenalty > 0 ? ', -2 smash' : ''}) — VENOM courses through their veins!`,
          'danger'
        );
        this.damagePartyMember(victim, dmg, 'Chest Poison Needle Trap', passed);
      }
    } else if (trapKind === 'gas_blister') {
      this.vfx.spawnPoisonBurst(chest.x, chest.y);
      this.spawnFloat(chest.x, chest.y, 'TOXIC GAS!', '#9ee64f');
      for (const m of this.getLivingParty()) {
        if (Math.hypot(m.x - chest.x, m.y - chest.y) <= 2.5) {
          if (this.isMemberPoisonImmune(m)) continue;
          const save = this.rollSavingThrow(m, 'deathPoison');
          const adjRoll = save.roll - (m.id === victim.id ? savePenalty : 0);
          const passed = adjRoll >= save.target;
          const dmg = passed ? rollDie(3) : rollDice(2, 4);
          if (!passed) m.stenchedRounds = Math.max(m.stenchedRounds ?? 0, 3);
          this.spawnFloat(m.x, m.y, `GAS -${dmg}`, '#a6e84f');
          this.damagePartyMember(m, dmg, 'Chest Gas Blister Trap', passed);
        }
      }
      this.addLog(
        `HISS!! A glass gas blister bursts inside the chest lock, choking nearby delvers in caustic fumes!`,
        'danger'
      );
    } else {
      const dmg = rollDie(6) + 1;
      this.spawnFloat(victim.x, victim.y, `DART -${dmg}!`, '#ff6b4a');
      this.addLog(
        `TWANG! A recessed Spring Dart fires from the chest clasp into ${victim.name} for ${dmg} damage!`,
        'danger'
      );
      this.damagePartyMember(victim, dmg, 'Chest Spring Dart Trap');
    }
  }

  private tryOpenChest(
    floor: DungeonFloor,
    chest: DungeonFloor['chests'][number],
    combatActor?: PartyMember,
    forceMode?: 'crowbar' | 'smash'
  ): void {
    let forcedKind: 'crowbar' | 'smash' | null = forceMode ?? null;
    const thief = combatActor
      ? combatActor.heroClass === 'thief'
        ? combatActor
        : undefined
      : this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const leader = this.getLeader();

    // Step A: Classic B/X Chest Lock Trap Check!
    if (chest.trapped && !chest.trapDisarmed) {
      const trapLabel =
        chest.trapped === 'poison_needle'
          ? 'Poison Needle'
          : chest.trapped === 'gas_blister'
            ? 'Gas Blister'
            : 'Spring Dart';
      if (thief && !chest.trapDisarmFailed && !forceMode) {
        chest.trapDetected = true;
        const hasTools = Boolean(this.state.supplies.hasThievesTools);
        const skills = getThiefSkills(thief, hasTools, leader?.id === thief.id);
        const roll = rollDie(100);
        if (roll <= skills.findRemoveTrapsPct) {
          chest.trapDisarmed = true;
          this.state.delveMonsterXp += 35;
          this.state.carriedGp += 15;
          sfx.play('lockpick');
          this.vfx.spawnBurst(chest.x, chest.y, 12, ['#62e5ff', '#ffd859', '#ffffff'], 75, 280);
          this.spawnFloat(chest.x, chest.y - 0.55, `TRAP DISARMED (${skills.findRemoveTrapsPct}%)!`, '#62e5ff');
          this.addLog(
            `CLICK-SNIP! ${thief.name} spots and disarms a ${trapLabel} lock trap (${roll} vs ${skills.findRemoveTrapsPct}%) — +35 XP & +15 GP salvaged!`,
            'gold'
          );
        } else {
          this.addLog(
            `${thief.name}'s pick slips on the ${trapLabel} lock trap (${roll} vs ${skills.findRemoveTrapsPct}%)!`,
            'danger'
          );
          this.triggerChestLockTrap(chest, thief, 0);
          if (!thief.alive) {
            this.emit();
            return;
          }
        }
      } else {
        const victim =
          combatActor ??
          [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
        if (victim) {
          this.triggerChestLockTrap(chest, victim, forceMode ? 2 : 0);
          if (!victim.alive) {
            this.emit();
            return;
          }
        }
      }
    }

    // Step B: Chest Lockpicking vs Loud Brute Force (for combat / direct calls)
    if (chest.locked) {
      if (thief && !chest.jammed && !forceMode) {
        const hasTools = Boolean(this.state.supplies.hasThievesTools);
        const skills = getThiefSkills(thief, hasTools, leader?.id === thief.id);
        const roll = rollDie(100);
        if (roll <= skills.openLocksPct) {
          chest.locked = false;
          this.state.delveMonsterXp += 15;
          sfx.play('lockpick');
          this.vfx.spawnBurst(chest.x, chest.y, 10, ['#ffd859', '#62e5ff', '#ffffff'], 65, 240);
          this.spawnFloat(chest.x, chest.y - 0.35, `LOCK PICKED (${skills.openLocksPct}%)!`, '#62e5ff');
          this.addLog(
            `CLICK! ${thief.name} picks the chest padlock cleanly${hasTools ? " with Thieves' Tools" : ''} (${roll} vs ${skills.openLocksPct}%, +15 XP)!`,
            'good'
          );
        } else {
          chest.jammed = true;
          sfx.play('miss');
          if (roll >= 95 && hasTools) {
            this.state.supplies.hasThievesTools = false;
            this.spawnFloat(chest.x, chest.y, 'TOOLS SNAPPED!', '#ff5c5c');
            this.addLog(
              `SNAP!! ${thief.name} snaps their lockpick inside the padlock (${roll} vs ${skills.openLocksPct}%) — chest is JAMMED and Thieves’ Tools are ruined!`,
              'danger'
            );
          } else {
            this.spawnFloat(chest.x, chest.y, 'LOCK JAMMED!', '#ff9447');
            this.addLog(
              `JAMMED! ${thief.name} fumbles the chest padlock (${roll} vs ${skills.openLocksPct}%) — lock is jammed and must be forced, keyed, or opened with Knock!`,
              'warn'
            );
          }
          if (!combatActor) this.advanceExplorationTurn(floor);
          return;
        }
      } else {
        const forcer =
          combatActor ??
          [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
        const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
        const crowbarBonus = hasCrowbar ? 4 : 0;
        const roll = rollDie(20) + (forcer ? abilityMod(forcer.abilities.str) : 0) + crowbarBonus;
        floor.turnClock = (floor.turnClock ?? 0) + (hasCrowbar ? 3 : 5);
        this.emitDungeonNoise(floor, chest.x, chest.y, hasCrowbar ? 6 : 9, false, true);
        if (roll >= 13) {
          chest.locked = false;
          chest.jammed = false;
          forcedKind = hasCrowbar ? 'crowbar' : 'smash';
          this.spawnFloat(chest.x, chest.y - 0.35, hasCrowbar ? 'PRIED OPEN!' : 'SMASHED!', '#ff9447');
          this.addLog(
            hasCrowbar
              ? `${forcer?.name ?? 'Party'} pries the padlock off with the Crowbar (noisy!)!`
              : `${forcer?.name ?? 'Party'} smashes open the padlock with a loud crash!`,
            'warn'
          );
        } else {
          sfx.play('miss');
          this.spawnFloat(chest.x, chest.y, 'HELD FAST!', '#ff9447');
          this.addLog(
            `${forcer?.name ?? 'Party'} fails to force the locked chest (roll ${roll} vs 13${hasCrowbar ? ', incl. +4 Crowbar' : ''}) — noise echoes down the corridor!`,
            'warn'
          );
          if (!combatActor) this.advanceExplorationTurn(floor);
          return;
        }
      }
    }

    // B1 Area VII: Illusionary Treasure Hoard vanishes the instant it's touched!
    if (chest.illusionary) {
      chest.opened = true;
      sfx.play('magic');
      this.vfx.spawnBurst(chest.x, chest.y, 16, ['#ffd859', '#62e5ff', '#ffffff'], 85, 360);
      this.spawnFloat(chest.x, chest.y, 'ILLUSION!', '#62e5ff');
      this.addLog(
        'POOF!! The glittering mounds of gold and jewels dissolve into harmless smoke the moment your fingers touch them — Zelligar’s illusionary hoax!',
        'magic'
      );
      return;
    }

    // B1 Area LIV: Animated guardians awaken the moment the treasure hoard is disturbed!
    if (chest.guardSpawn) {
      const gs = chest.guardSpawn;
      chest.guardSpawn = undefined;
      const spawned = this.spawnMonstersAround(floor, gs.kind, gs.count, chest.x, chest.y, gs.name);
      if (spawned.length > 0) {
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        this.addLog(
          `AMBUSH! The moment you touch the hoard, ${spawned.length} lifelike ${gs.name ?? 'statue guardian'}(s) jerk to life and lunge with raised axes!`,
          'danger'
        );
        if (!this.state.combat.active) {
          this.engageMonster(spawned[0]);
        }
      }
    }

    chest.opened = true;
    // B3 Palace Honor / Anti-Looting Tracker: looting Princess Argenta's personal furnishings forfeits Honor Medal!
    if (chest.royalFurnishing) {
      this.setWorldFlag('b3_palace_looted', true);
      this.addLog(
        'PALACE HONOR STAINED: You pocket Princess Argenta’s personal royal heirlooms... a sad silver sigh drifts from the Protectors overhead.',
        'warn'
      );
    }
    this.state.delveStreak = (this.state.delveStreak ?? 0) + 1;
    const mom = getDelveMomentum(this.state.delveStreak);
    let boostedGold = Math.round(chest.gold * mom.goldMult);
    const fragileBreakChance = forcedKind === 'smash' ? 0.5 : forcedKind === 'crowbar' ? 0.2 : 0;
    if (forcedKind === 'smash' && boostedGold > 5) {
      const lostGp = Math.max(1, Math.round(boostedGold * 0.15));
      boostedGold = Math.max(1, boostedGold - lostGp);
      this.addLog(
        `SCATTERED COINS! Smashing the chest spilled ${lostGp} GP into dark floor cracks.`,
        'warn'
      );
    }
    this.state.carriedGp += boostedGold;
    sfx.play('chest');
    this.vfx.spawnGoldSparkle(chest.x, chest.y);
    this.spawnFloat(chest.x, chest.y, `+${boostedGold} GP`, '#ffd859');
    const extras: string[] = [];

    if (chest.bonusItem === 'oil') {
      if (fragileBreakChance > 0 && Math.random() < fragileBreakChance) {
        this.spawnFloat(chest.x, chest.y - 0.65, 'OIL SHATTERED!', '#ff6b6b');
        this.addLog('CRACK! Forcing the chest shattered a glass Flask of Oil inside!', 'danger');
        chest.bonusItem = undefined;
      } else {
        this.state.supplies.oilFlasks += 1;
        extras.push('1 Flask of Oil');
      }
    } else if (chest.bonusItem === 'torch') {
      this.state.supplies.torches += 2;
      extras.push('2 Torches');
    }

    // High Delve Momentum can reveal bonus loot in chests (permanent magic items stay rare!)
    if (!chest.lootItem && mom.rareBonus > 0 && Math.random() < mom.rareBonus) {
      chest.lootItem = createLootItem(
        new SeededRng((Date.now() ^ chest.gold) >>> 0),
        mom.tier >= 4 && Math.random() < 0.25 ? 'rare' : 'minor'
      );
    }

    if (chest.lootItem && fragileBreakChance > 0 && !chest.lootItem.questId) {
      const cat = chest.lootItem.category;
      const isChargedWand = cat === 'trinket' && typeof chest.lootItem.charges === 'number';
      if ((cat === 'potion' || cat === 'scroll') && Math.random() < fragileBreakChance) {
        const ruinVerb = cat === 'potion' ? 'shattered' : 'tore and ruined';
        this.spawnFloat(chest.x, chest.y - 0.7, cat === 'potion' ? 'POTION SHATTERED!' : 'SCROLL TORN!', '#ff6b6b');
        this.addLog(
          `CRACK! Forcing the locked chest ${ruinVerb} a fragile ${chest.lootItem.name} inside!`,
          'danger'
        );
        chest.lootItem = undefined;
      } else if (isChargedWand && Math.random() < fragileBreakChance) {
        const oldCh = chest.lootItem.charges ?? 1;
        if (oldCh > 2) {
          const newCh = Math.max(1, Math.floor(oldCh / 2));
          chest.lootItem.charges = newCh;
          this.spawnFloat(chest.x, chest.y - 0.7, 'WAND CRACKED!', '#ff9447');
          this.addLog(
            `CRACK! Forcing the chest splintered ${chest.lootItem.name}, draining half its charges (${oldCh} → ${newCh})!`,
            'warn'
          );
        } else {
          this.spawnFloat(chest.x, chest.y - 0.7, 'WAND SNAPPED!', '#ff6b6b');
          this.addLog(
            `SNAP! Forcing the locked chest snapped ${chest.lootItem.name} clean in two!`,
            'danger'
          );
          chest.lootItem = undefined;
        }
      }
    }

    const completedQuestTitles: string[] = [];
    if (chest.lootItem) {
      this.state.pack.push(chest.lootItem);
      const label = chest.lootItem.identified
        ? chest.lootItem.name
        : `${chest.lootItem.unidentifiedName ?? 'Mysterious Relic'} (Unidentified)`;
      extras.push(label);

      // Update retrieve_relic quests if this item is a quest relic!
      for (const q of Object.values(this.state.world.quests)) {
        if (
          (q.status === 'active' || q.status === 'available') &&
          q.objectiveType === 'retrieve_relic' &&
          (q.targetId === chest.lootItem.templateId || q.id === chest.lootItem.questId)
        ) {
          q.progress = q.targetCount;
          if (q.status === 'active') {
            q.status = 'completed';
            completedQuestTitles.push(q.title);
            this.addLog(`QUEST OBJECTIVE COMPLETE: Recovered ${chest.lootItem.name}! Return to turn it in.`, 'gold');
          }
        }
      }
    }

    const extraStr = extras.length > 0 ? ` and ${extras.join(', ')}` : '';
    const streakStr = mom.tier > 1 ? ` [${mom.label} Streak!]` : '';
    this.addLog(`Opened treasure chest: found ${boostedGold} GP${extraStr}!${streakStr}`, 'gold');

    // Only show the Treasure Acquired modal for notable chests (item/relic/quest) — plain gold chests stay snappy!
    if (chest.lootItem || completedQuestTitles.length > 0) {
      const supplyList: string[] = [];
      if (chest.bonusItem === 'oil') supplyList.push('1 Flask of Oil');
      else if (chest.bonusItem === 'torch') supplyList.push('2 Torches');
      if (this.state.combat.active) {
        this.pendingBattleSpoils ??= {
          bossNames: [],
          xpGained: 0,
          items: [],
          gold: 0,
          supplies: [],
          questCompletedTitles: [],
        };
        this.pendingBattleSpoils.gold += boostedGold;
        this.pendingBattleSpoils.supplies.push(...supplyList);
        if (chest.lootItem) this.pendingBattleSpoils.items.push(chest.lootItem);
        this.pendingBattleSpoils.questCompletedTitles.push(...completedQuestTitles);
      } else {
        this.onLootAcquired?.({
          kind: 'chest',
          title: chest.lootItem?.questId
            ? 'Quest Relic Discovered!'
            : chest.lootItem && !chest.lootItem.identified
              ? 'Mysterious Treasure Found!'
              : 'Treasure Chest Spoils!',
          subtitle: 'Recovered from dungeon vault',
          gold: boostedGold,
          streakLabel: mom.tier > 1 ? mom.label : undefined,
          supplies: supplyList,
          items: chest.lootItem ? [chest.lootItem] : [],
          questCompletedTitles: completedQuestTitles,
        });
      }
    }

    // Classic OSR consequence: looting a chest watched by Truce/Wary monsters shatters the truce!
    const chestRoom = floor.rooms.find(
      (r) => chest.x >= r.x && chest.x < r.x + r.w && chest.y >= r.y && chest.y < r.y + r.h
    );
    const witnesses = floor.monsters.filter((m) => {
      if (!m.alive || m.asleep || m.fleeing) return false;
      if (m.disposition !== 'truce' && m.disposition !== 'wary') return false;
      const inSameRoom =
        chestRoom !== undefined &&
        m.x >= chestRoom.x &&
        m.x < chestRoom.x + chestRoom.w &&
        m.y >= chestRoom.y &&
        m.y < chestRoom.y + chestRoom.h;
      const seesTheft =
        Math.hypot(m.x - chest.x, m.y - chest.y) <= 6.5 &&
        hasLineOfSight(floor, m.x, m.y, chest.x, chest.y);
      return inSameRoom || seesTheft;
    });
    if (witnesses.length > 0) {
      const leadWitness = witnesses[0];
      for (const w of witnesses) {
        this.breakTruceWithGroup(floor, w, 'THIEF!!');
      }
      this.addLog(
        `THIEF!! ${leadWitness.name}'s band catches you plundering their hoard — the truce is shattered and they attack!`,
        'danger'
      );
      if (!this.state.combat.active) {
        this.checkForCombatTrigger(leadWitness);
      }
    }

    const enc = computePartyEncumbrance(this.state);
    if (enc.tier === 'overloaded') {
      this.addLog(
        `OVERLOADED (${enc.loadCn}/${enc.capacityCn} cn)! 2x Torch burn & wandering checks, -2 MV, -1 Init, -1 AC — drop excess gold in [I] Pack or head for the stairs!`,
        'danger'
      );
    }
  }

  public dropExcessCarriedGold(): void {
    if (this.state.world.currentLocation.kind !== 'dungeon') return;
    const enc = computePartyEncumbrance(this.state);
    const excess = Math.max(0, enc.loadCn - enc.capacityCn);
    const totalCoins = this.state.carriedGp + this.state.treasuryGp;
    if (excess <= 0 || totalCoins <= 0) {
      this.addLog('No excess coins to shed.', 'normal');
      this.emit();
      return;
    }
    const fromHaul = Math.min(this.state.carriedGp, excess);
    this.state.carriedGp -= fromHaul;
    const rem = excess - fromHaul;
    const fromPurse = Math.min(this.state.treasuryGp, rem);
    this.state.treasuryGp -= fromPurse;
    const dropped = fromHaul + fromPurse;
    const after = computePartyEncumbrance(this.state);
    this.addLog(
      `Left ${dropped} heavy GP behind to lighten the load (${after.loadCn}/${after.capacityCn} cn — ${after.tier.toUpperCase()}).`,
      'warn'
    );
    this.emit();
  }

  public probeTenFootPole(): void {
    if (this.state.combat.active) {
      this.addLog('No time to probe with the 10-foot pole mid-fight!', 'warn');
      this.emit();
      return;
    }
    if (!this.state.supplies.hasTenFootPole) {
      this.addLog('You have no 10-foot pole. Buy one at the Outfitter.', 'warn');
      this.emit();
      return;
    }
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;

    let found = 0;
    for (const trap of floor.traps) {
      if (trap.detected || trap.triggered) continue;
      const dist = Math.abs(trap.x - leader.x) + Math.abs(trap.y - leader.y);
      if (dist <= 3 && hasLineOfSight(floor, leader.x, leader.y, trap.x, trap.y)) {
        trap.detected = true;
        found += 1;
        this.spawnFloat(trap.x, trap.y, 'TRAP FOUND!', '#ffd859');
      }
    }

    this.advanceExplorationTurn(floor);
    if (found > 0) {
      this.addLog(`Tapped the flagstones with the 10' pole — detected ${found} hidden trap!`, 'gold');
    } else {
      const adjTrap = floor.traps.find(
        (t) =>
          t.detected &&
          !t.triggered &&
          !t.disarmed &&
          Math.abs(t.x - leader.x) + Math.abs(t.y - leader.y) === 1
      );
      if (adjTrap) {
        adjTrap.triggered = true;
        sfx.play('trap');
        if (adjTrap.kind === 'gas_vent') {
          this.spawnGasCloud(floor, adjTrap.x, adjTrap.y);
        }
        this.spawnFloat(adjTrap.x, adjTrap.y, 'POLE SPRUNG!', '#ffd859');
        const tLabel =
          adjTrap.kind === 'gas_vent'
            ? 'Gas Vent'
            : adjTrap.kind === 'poison_needle'
              ? 'Poison Needle'
              : 'Pit Trap';
        this.addLog(
          adjTrap.kind === 'pit'
            ? `10' POLE TRICK! ${leader.name} collapses the Pit Trap lid from a safe distance — the pit now gapes open (go around it or Disarm with a Thief to remove it)!`
            : `10' POLE TRICK! ${leader.name} prods the ${tLabel} from a safe distance and springs it harmlessly (noisy)!`,
          'good'
        );
        this.emitDungeonNoise(floor, adjTrap.x, adjTrap.y, 6, false, false);
        this.emit();
        return;
      }
      this.addLog(`Probed nearby flagstones with the 10' pole. All solid ahead.`, 'normal');
    }
    this.emit();
  }

  public searchArea(): void {
    if (this.state.combat.active) return;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;
    if (this.isPartyInDarkness()) {
      this.addLog('Too dark to search the stonework — light a torch [T] or cast Light first!', 'danger');
      this.emit();
      return;
    }

    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const thiefOnPoint = leader.heroClass === 'thief';
    const hasThief = Boolean(thief);
    const hasDwarf = this.getLivingHeroes().some((m) => m.heroClass === 'dwarf');
    const hasElf = this.getLivingHeroes().some((m) => m.heroClass === 'elf');

    // A living Thief excels at active searching from ANY slot (and peaks when leading on Point!)
    const minerBonus = this.hasPartyBackstoryPerk('stone_sense') ? 0.17 : 0;
    const trapChance = Math.min(0.98, (thiefOnPoint ? 0.96 : hasThief ? 0.86 : hasDwarf ? 0.78 : 0.45) + minerBonus);
    const trapRadius = hasThief ? 5 : 4;
    const secretChance = Math.min(0.98, (thiefOnPoint ? 0.9 : hasElf ? 0.88 : hasThief ? 0.76 : 0.4) + minerBonus);

    let foundTraps = 0;
    let foundSecrets = 0;
    let foundCracked = 0;
    const crackedChance = Math.min(0.98, (hasDwarf ? 0.92 : hasThief ? 0.78 : 0.52) + minerBonus);

    for (const trap of floor.traps) {
      if (trap.detected || trap.triggered || trap.disarmed) continue;
      if (Math.hypot(trap.x - leader.x, trap.y - leader.y) <= trapRadius && Math.random() < trapChance) {
        trap.detected = true;
        foundTraps += 1;
        this.spawnFloat(trap.x, trap.y, 'TRAP!', '#ffd859');
      }
    }

    for (const chest of floor.chests) {
      if (chest.opened || !chest.trapped || chest.trapDisarmed || chest.trapDetected) continue;
      if (Math.hypot(chest.x - leader.x, chest.y - leader.y) <= trapRadius && Math.random() < trapChance) {
        chest.trapDetected = true;
        foundTraps += 1;
        this.spawnFloat(chest.x, chest.y, 'TRAPPED CHEST!', '#ff9447');
      }
    }

    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const sx = leader.x + dx;
        const sy = leader.y + dy;
        if ((floor.tiles[sy]?.[sx] === 'door_secret' || floor.tiles[sy]?.[sx] === 'door_secret_oneway') && Math.random() < secretChance) {
          floor.tiles[sy][sx] = 'door_secret_open';
          floor.explored[sy][sx] = true;
          this.getCodex().stats.secretDoorsFound += 1;
          foundSecrets += 1;
          this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
          this.spawnFloat(sx, sy, 'SECRET DOOR!', '#62e5ff');
        } else if (floor.tiles[sy]?.[sx] === 'wall_cracked' && Math.random() < crackedChance) {
          floor.tiles[sy][sx] = 'rubble_wall';
          floor.explored[sy][sx] = true;
          foundCracked += 1;
          this.vfx.spawnArcaneImpact(sx, sy, '255, 216, 89');
          this.spawnFloat(sx, sy, 'CRACKED WALL!', '#ffd859');
        }
      }
    }

    this.advanceExplorationTurn(floor);
    this.recomputeVisibility();

    if (foundTraps > 0 || foundSecrets > 0 || foundCracked > 0) {
      const parts: string[] = [];
      if (foundTraps > 0) parts.push(`${foundTraps} trap(s)`);
      if (foundSecrets > 0) parts.push(`${foundSecrets} secret door(s)`);
      if (foundCracked > 0) parts.push(`${foundCracked} weakened masonry wall(s)`);
      this.addLog(
        `Careful search reveals ${parts.join(', ')}!${foundTraps > 0 && hasThief ? ' Press [R] or click an adjacent trap to Disarm.' : ''}${foundCracked > 0 ? ' Bump the cracked brickwork to breach it!' : ''}`,
        'gold'
      );
    } else {
      this.addLog('Searched the nearby masonry — nothing hidden found.', 'normal');
    }
    this.emit();
  }

  public getThiefDisarmChance(thief: PartyMember): number {
    return getThiefSkills(
      thief,
      Boolean(this.state.supplies.hasThievesTools),
      this.getLeader()?.id === thief.id
    ).findRemoveTrapsPct;
  }

  public toggleThiefStealth(): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    if (this.state.combat.active) {
      const actor = this.getActiveCombatMember();
      if (!actor || !actor.alive || actor.heroClass !== 'thief' || actor.hasActed) {
        this.addLog('Select your living Thief on their turn to Hide in Shadows [X]!', 'warn');
        this.emit();
        return;
      }
      if (actor.stealthed) {
        actor.stealthed = false;
        this.addLog(`${actor.name} steps out from the shadows.`, 'normal');
        this.emit();
        return;
      }
      const adjFoe = floor.monsters.some(
        (m) =>
          m.alive &&
          m.disposition !== 'truce' &&
          m.disposition !== 'surrendered' &&
          !m.asleep &&
          Math.abs(m.x - actor.x) + Math.abs(m.y - actor.y) <= 1
      );
      if (adjFoe) {
        this.addLog(`${actor.name} cannot Hide in Shadows while locked nose-to-nose with an alert enemy — step back first!`, 'warn');
        this.emit();
        return;
      }
      const skills = getThiefSkills(actor, Boolean(this.state.supplies.hasThievesTools), false);
      const roll = rollDie(100);
      this.markMemberActed(actor);
      if (roll <= skills.stealthPct) {
        actor.stealthed = true;
        sfx.play('step');
        this.vfx.spawnBurst(actor.x, actor.y, 10, ['#7f89b5', '#b784ff', '#2a2f45'], 55, 260);
        this.spawnFloat(actor.x, actor.y, `HIDDEN (${skills.stealthPct}%)!`, '#b784ff');
        this.addLog(
          `${actor.name} melts into the shadows (${roll} vs ${skills.stealthPct}%) — unseen by foes; next melee strike is a BACKSTAB ×${skills.backstabMult}!`,
          'magic'
        );
      } else {
        sfx.play('miss');
        this.spawnFloat(actor.x, actor.y, 'SPOTTED!', '#ff9447');
        this.addLog(`${actor.name} fails to blend into the shadows (${roll} vs ${skills.stealthPct}%).`, 'warn');
      }
      this.checkCombatEndOrAdvance();
      this.emit();
      return;
    }

    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    if (!thief) {
      this.addLog('Recruit a Thief to use Hide in Shadows / Move Silently [X]!', 'warn');
      this.emit();
      return;
    }
    if (thief.stealthed) {
      thief.stealthed = false;
      this.spawnFloat(thief.x, thief.y, 'VISIBLE', '#9aa7b8');
      this.addLog(`${thief.name} emerges from the shadows.`, 'normal');
      this.emit();
      return;
    }
    const leader = this.getLeader();
    const skills = getThiefSkills(thief, Boolean(this.state.supplies.hasThievesTools), leader?.id === thief.id);
    const roll = rollDie(100);
    this.advanceExplorationTurn(floor);
    if (roll <= skills.stealthPct) {
      thief.stealthed = true;
      sfx.play('step');
      this.vfx.spawnBurst(thief.x, thief.y, 10, ['#7f89b5', '#b784ff', '#2a2f45'], 55, 260);
      this.spawnFloat(thief.x, thief.y, `STEALTH (${skills.stealthPct}%)!`, '#b784ff');
      this.addLog(
        `${thief.name} slips into Stealth (${roll} vs ${skills.stealthPct}%) — enemy detection shrinks to 2 tiles, enabling scouting, Pick Pocket & opening Backstab ×${skills.backstabMult}!`,
        'magic'
      );
    } else {
      sfx.play('miss');
      this.spawnFloat(thief.x, thief.y, 'CLATTER!', '#ff9447');
      this.addLog(`${thief.name}'s boot scrapes loose grit (${roll} vs ${skills.stealthPct}%) — try again!`, 'warn');
    }
    this.emit();
  }

  public getPickPocketCandidate(): MonsterEntity | null {
    if (this.state.combat.active) return null;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    if (!floor || !leader || !thief) return null;

    const anchors = thief.id === leader.id ? [leader] : [leader, thief];
    return (
      floor.monsters.find((m) => {
        if (!m.alive || m.pickpocketed || m.undead || m.kind === 'giant_spider' || m.kind === 'gelatinous_cube') {
          return false;
        }
        const near = anchors.some((a) => Math.abs(m.x - a.x) + Math.abs(m.y - a.y) <= 2);
        if (!near) return false;
        return m.disposition === 'truce' || m.disposition === 'surrendered' || Boolean(thief.stealthed);
      }) ?? null
    );
  }

  public attemptPickPocket(explicitTarget?: MonsterEntity): void {
    const floor = getCurrentFloor(this.state);
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    if (!floor || !thief) {
      this.addLog('Need a living Thief to attempt Pick Pocket [V]!', 'warn');
      this.emit();
      return;
    }
    const target = explicitTarget ?? this.getPickPocketCandidate();
    if (!target || !target.alive) {
      this.addLog('Move within 2 tiles of a Truce/Surrendered foe (or sneak up in Stealth [X]) to Pick Pocket!', 'warn');
      this.emit();
      return;
    }
    if (target.pickpocketed) {
      this.addLog(`${target.name}'s pockets have already been picked clean!`, 'normal');
      this.emit();
      return;
    }

    const skills = getThiefSkills(thief, Boolean(this.state.supplies.hasThievesTools), this.getLeader()?.id === thief.id);
    const roll = rollDie(100);
    target.pickpocketed = true;
    this.advanceExplorationTurn(floor);

    if (roll <= skills.pickPocketsPct) {
      const stolenGp = Math.max(15, Math.min(85, Math.round((target.xpValue || 20) * 0.65) + rollDie(15)));
      this.state.carriedGp += stolenGp;
      this.state.delveMonsterXp += 25;
      let bonusStr = '';
      if (Math.random() < 0.28) {
        this.state.pack.push({
          id: makeId('item'),
          category: 'potion',
          templateId: 'potion_healing',
          name: 'Potion of Healing',
          identified: true,
          weightCn: 10,
          valueGp: 50,
          potionEffect: 'heal',
        });
        bonusStr = ' + a Potion of Healing';
      } else if (Math.random() < 0.35) {
        this.state.supplies.oilFlasks += 1;
        bonusStr = ' + 1 Oil Flask';
      }
      sfx.play('lockpick');
      this.vfx.spawnGoldSparkle(target.x, target.y);
      this.spawnFloat(target.x, target.y, `PILFERED +${stolenGp} GP!`, '#ffd859');
      this.addLog(
        `SLEIGHT OF HAND! ${thief.name} deftly pick-pockets ${target.name} (${roll} vs ${skills.pickPocketsPct}%) — lifted ${stolenGp} GP${bonusStr} & +25 XP unnoticed!`,
        'gold'
      );
      this.emit();
      return;
    }

    // Caught red-handed! Breaks stealth & shatters any truce on this faction!
    thief.stealthed = false;
    sfx.play('alarm');
    this.spawnFloat(target.x, target.y, 'CAUGHT!', '#ff4d4d');
    const fac = this.getMonsterFaction(target);
    for (const m of floor.monsters) {
      if (m.alive && this.getMonsterFaction(m) === fac && Math.hypot(m.x - target.x, m.y - target.y) <= 8) {
        m.disposition = 'hostile';
        m.alerted = true;
      }
    }
    this.addLog(
      `CAUGHT RED-HANDED! ${target.name} grabs ${thief.name}'s wrist (${roll} vs ${skills.pickPocketsPct}%) and roars for blood!`,
      'danger'
    );
    this.engageMonster(target);
    this.emit();
  }

  public getNearbyDisarmableTrap(targetX?: number, targetY?: number): TrapEntity | null {
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return null;
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const anchors = thief && thief.id !== leader.id ? [leader, thief] : [leader];

    return (
      floor.traps.find((t) => {
        if (!t.detected || t.disarmed || t.disarmFailed) return false;
        if (t.triggered && t.kind !== 'pit') return false;
        if (targetX !== undefined && targetY !== undefined && (t.x !== targetX || t.y !== targetY)) {
          return false;
        }
        return anchors.some((a) => Math.max(Math.abs(t.x - a.x), Math.abs(t.y - a.y)) <= 1);
      }) ?? null
    );
  }

  public getNearbyTrappedChest(targetX?: number, targetY?: number): ChestEntity | null {
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return null;
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const anchors = thief && thief.id !== leader.id ? [leader, thief] : [leader];

    return (
      floor.chests.find((c) => {
        if (c.opened || !c.trapped || !c.trapDetected || c.trapDisarmed || c.trapDisarmFailed) return false;
        if (targetX !== undefined && targetY !== undefined && (c.x !== targetX || c.y !== targetY)) {
          return false;
        }
        return anchors.some((a) => Math.max(Math.abs(c.x - a.x), Math.abs(c.y - a.y)) <= 1);
      }) ?? null
    );
  }

  public disarmAdjacentTrap(targetX?: number, targetY?: number): void {
    if (this.state.combat.active) {
      this.addLog('Too frantic to disarm traps in combat!', 'warn');
      this.emit();
      return;
    }
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    if (!thief) {
      this.addLog("Need a living Thief with Thieves' Tools to disarm traps!", 'warn');
      this.emit();
      return;
    }

    const trap = this.getNearbyDisarmableTrap(targetX, targetY);
    const trappedChest = trap ? null : this.getNearbyTrappedChest(targetX, targetY);
    if (!trap && !trappedChest) {
      this.addLog('Stand next to a detected, armed floor trap or trapped chest to disarm it (use [F] Search or [P] 10\' Pole first).', 'normal');
      this.emit();
      return;
    }

    if (trappedChest) {
      this.advanceExplorationTurn(floor);
      const chance = this.getThiefDisarmChance(thief);
      const roll = rollDie(100);
      const chestTrapLabel =
        trappedChest.trapped === 'poison_needle'
          ? 'Poison Needle'
          : trappedChest.trapped === 'gas_blister'
            ? 'Gas Blister'
            : 'Spring Dart';

      if (roll <= chance) {
        trappedChest.trapDisarmed = true;
        this.state.delveMonsterXp += 35;
        this.state.carriedGp += 15;
        sfx.play('lockpick');
        this.vfx.spawnBurst(trappedChest.x, trappedChest.y, 12, ['#62e5ff', '#ffd859', '#ffffff'], 75, 280);
        this.spawnFloat(trappedChest.x, trappedChest.y - 0.55, 'CHEST DISARMED!', '#58c96b');
        this.addLog(
          `CLICK-SNIP! ${thief.name} disarms the ${chestTrapLabel} lock trap (${roll} <= ${chance}%)! +35 Delve XP & salvaged 15 GP — safe to open!`,
          'gold'
        );
        this.emit();
        return;
      }

      if (roll > chance + 15) {
        this.addLog(
          `${thief.name} fumbles on the ${chestTrapLabel} lock trap (${roll} vs ${chance}%) and springs the mechanism!`,
          'danger'
        );
        this.triggerChestLockTrap(trappedChest, thief, 0);
        this.emit();
        return;
      }

      trappedChest.trapDisarmFailed = true;
      sfx.play('miss');
      this.spawnFloat(trappedChest.x, trappedChest.y, 'TRAP JAMMED!', '#ff9447');
      this.addLog(
        `JAMMED ARMED! ${thief.name} fails to unhook the ${chestTrapLabel} (${roll} vs ${chance}%) — the pins lock up and cannot be disarmed safely!`,
        'warn'
      );
      this.emit();
      return;
    }

    if (!trap) return;

    this.advanceExplorationTurn(floor);
    const chance = this.getThiefDisarmChance(thief);
    const roll = rollDie(100);
    const trapLabel =
      trap.kind === 'poison_needle'
        ? 'Poison Needle Trap'
        : trap.kind === 'gas_vent'
          ? 'Gas Vent Trap'
          : 'Pit Trap';

    if (roll <= chance) {
      trap.disarmed = true;
      const xpGain = trap.kind === 'pit' ? 25 : 35;
      this.state.delveMonsterXp += xpGain;
      this.state.carriedGp += 15;
      if (trap.kind === 'poison_needle') {
        this.state.supplies.ironSpikes += 1;
      }
      sfx.play('quest');
      this.vfx.spawnGoldSparkle(trap.x, trap.y);
      this.spawnFloat(trap.x, trap.y, 'DISARMED!', '#58c96b');
      this.addLog(
        `${thief.name} disarms the ${trapLabel} (${roll} <= ${chance}%)! +${xpGain} Delve XP & salvaged 15 GP${trap.kind === 'poison_needle' ? ' + 1 Iron Spike' : ''}.`,
        'good'
      );
      this.emit();
      return;
    }

    // Classic B/X tension: narrow miss locks trap armed (no retry!); bad fumble (>15% over) springs it!
    if (roll > chance + 15) {
      trap.triggered = true;
      sfx.play('trap');
      if (trap.kind === 'gas_vent') {
        this.spawnGasCloud(floor, trap.x, trap.y);
        const dmg = rollDie(4);
        this.spawnFloat(thief.x, thief.y, `GAS -${dmg}`, '#7dff8e');
        this.addLog(
          `HISSS! ${thief.name} fumbles (${roll} vs ${chance}%) and ruptures the Gas Vent (-${dmg} HP)!`,
          'danger'
        );
        this.damagePartyMember(thief, dmg, 'Gas Vent Trap');
      } else if (trap.kind === 'poison_needle') {
        this.vfx.spawnPoisonBurst(trap.x, trap.y);
        const save = this.rollSavingThrow(thief, 'deathPoison');
        const dmg = rollDie(4);
        if (save.passed) {
          this.spawnFloat(thief.x, thief.y, `DART -${dmg}`, '#ff9447');
          this.addLog(
            `SNAP! ${thief.name} slips (${roll} vs ${chance}%) and springs the Poison Needle (${dmg} dmg, saved vs poison)!`,
            'warn'
          );
          this.damagePartyMember(thief, dmg, 'Poison Dart Trap', true);
        } else {
          thief.poisoned = true;
          const total = dmg + rollDie(4);
          this.spawnFloat(thief.x, thief.y, `POISON -${total}!`, '#6be04c');
          this.addLog(
            `SNAP! ${thief.name} fumbles (${roll} vs ${chance}%) & fails Save vs Poison — ${total} dmg & POISONED!`,
            'danger'
          );
          this.damagePartyMember(thief, total, 'Poison Trap');
        }
      } else {
        const dmg = rollDie(trap.damageSides);
        this.vfx.triggerShake(5, 180);
        this.spawnFloat(thief.x, thief.y, `PIT -${dmg}`, '#ff5c5c');
        this.addLog(
          `CLICK! ${thief.name} fumbles (${roll} vs ${chance}%) and triggers the Pit Trap for ${dmg} damage!`,
          'danger'
        );
        this.damagePartyMember(thief, dmg, 'Pit Trap', true);
      }
    } else {
      trap.disarmFailed = true;
      sfx.play('miss');
      this.spawnFloat(trap.x, trap.y, 'TRAP JAMMED!', '#ff9447');
      this.addLog(
        `JAMMED ARMED! ${thief.name} fails to unhook the ${trapLabel} (${roll} vs ${chance}%) — cannot disarm again! Bypass it or spring it safely with a 10' Pole [P].`,
        'warn'
      );
    }
    this.emit();
  }

  private spawnGasCloud(floor: DungeonFloor, cx: number, cy: number): void {
    if (!floor.hazards) floor.hazards = [];
    this.vfx.spawnPoisonBurst(cx, cy);
    const coords = [
      [cx, cy],
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ];
    for (const [gx, gy] of coords) {
      const tile = floor.tiles[gy]?.[gx];
      if (!tile || !isWalkableTile(tile)) continue;
      const existing = floor.hazards.find((h) => h.x === gx && h.y === gy && h.kind === 'gas');
      if (existing) {
        existing.roundsLeft = Math.max(existing.roundsLeft, 3);
      } else {
        floor.hazards.push({ x: gx, y: gy, kind: 'gas', roundsLeft: 3 });
      }
    }
  }

  public getNearbyInteractiveProp(targetX?: number, targetY?: number): PropEntity | null {
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return null;
    const props = floor.props ?? [];
    const matching = props.filter((p) => {
      if (p.used && p.kind !== 'note') return false;
      if (targetX !== undefined && targetY !== undefined && (p.x !== targetX || p.y !== targetY)) {
        return false;
      }
      const dist = Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y);
      return dist <= 1;
    });
    // Prefer unused interactive props; only show already-read notes if explicitly targeted by click
    return (
      matching.find((p) => !p.used) ??
      (targetX !== undefined && targetY !== undefined ? matching[0] : null) ??
      null
    );
  }

  public interactWithAdjacentProp(targetX?: number, targetY?: number): void {
    if (this.state.combat.active) return;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;

    // Allow igniting a visible oil barrel from 1..4 tiles away in exploration!
    if (targetX !== undefined && targetY !== undefined) {
      const remoteBarrel = (floor.props ?? []).find(
        (p) =>
          p.kind === 'oil_barrel' &&
          !p.used &&
          p.x === targetX &&
          p.y === targetY &&
          Math.hypot(p.x - leader.x, p.y - leader.y) <= 4.2 &&
          this.visibility.visible.has(`${p.x},${p.y}`) &&
          hasLineOfSight(floor, leader.x, leader.y, p.x, p.y)
      );
      if (remoteBarrel) {
        if (!this.confirmSafeOilBarrelDetonation(floor, remoteBarrel)) return;
        this.detonateOilBarrel(floor, remoteBarrel, leader.name);
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        if (!this.isPartyWiped()) this.checkForCombatTrigger();
        this.emit();
        return;
      }
    }

    const prop = this.getNearbyInteractiveProp(targetX, targetY);
    if (!prop) {
      this.addLog('No interactive object adjacent — move beside a Note, Lever, Shrine, Key, or Oil Cask.', 'normal');
      this.emit();
      return;
    }

    if (prop.kind === 'oddity') {
      const info = this.buildOddityInteractionInfo(prop);
      if (info && this.onOddityInteraction) {
        this.onOddityInteraction(info);
      } else {
        this.addLog(`${prop.name}: ${prop.text ?? 'A curious dungeon fixture.'}`, 'normal');
        this.emit();
      }
      return;
    }

    if (prop.kind === 'note') {
      if (this.isPartyInDarkness()) {
        this.addLog('Too dark to decipher the scrawled parchment — light a torch [T] or cast Light!', 'danger');
        this.emit();
        return;
      }
      prop.used = true;
      sfx.play('quest');
      this.spawnFloat(prop.x, prop.y, 'CLUE!', '#ffd859');
      const noteBody = prop.text ?? 'Watch the stones ahead.';
      const locLabel = this.getCurrentCodexLocationLabel();
      this.recordCodexLore({
        id: `note_${floor.seed}_${prop.x}_${prop.y}`,
        category: prop.codexCategory ?? 'note',
        title: prop.name,
        body: noteBody,
        locationLabel: locLabel,
      });
      this.addLog(`${prop.name}: "${noteBody}"`, 'gold');
      this.onDiscoveryModal?.({
        icon: '📜',
        eyebrow: 'INSCRIPTION & CLUE EXAMINED',
        title: prop.name,
        body: `“${noteBody}”`,
        effects: ['Recorded in your Field Codex [B] & Dungeon Log'],
        tone: 'gold',
      });
      this.emit();
      return;
    }

    if (prop.kind === 'key_cache') {
      prop.used = true;
      if (!this.state.keys) this.state.keys = [];
      const keyId = prop.keyId ?? `key_${prop.id}`;
      const keyName = prop.keyName ?? 'Rusted Iron Key';
      if (!this.state.keys.some((k) => k.id === keyId)) {
        this.state.keys.push({ id: keyId, name: keyName });
      }
      sfx.play('chest');
      this.vfx.spawnGoldSparkle(prop.x, prop.y);
      this.spawnFloat(prop.x, prop.y, 'KEY FOUND!', '#ffd859');
      this.addLog(`Recovered ${keyName}! Locked doors on this floor now open silently with 0 noise.`, 'gold');
      this.emit();
      return;
    }

    if (prop.kind === 'lever') {
      prop.used = true;
      sfx.play('door');
      this.vfx.triggerShake(5, 220);
      this.spawnFloat(prop.x, prop.y, prop.leverLabel ? `${prop.leverLabel} PULLED!` : 'PULLED!', '#ffd859');

      // Reusable Multi-Lever Gate Puzzle (e.g., B3 Gatehouse "A+B ↑" twin portcullis!)
      if (prop.leverGroupId) {
        const groupLevers = (floor.props ?? []).filter(
          (p) => p.kind === 'lever' && p.leverGroupId === prop.leverGroupId
        );
        const remaining = groupLevers.filter((p) => !p.used);
        if (remaining.length > 0) {
          const remNames = remaining.map((p) => p.leverLabel ?? p.name).join(' & ');
          this.addLog(
            `CLUNK! ${prop.leverLabel ?? prop.name} locks upward — the twin portcullis rattles, but ${remNames} must ALSO be thrown to raise the iron bars!`,
            'gold'
          );
          this.advanceExplorationTurn(floor);
          this.recomputeVisibility();
          this.emit();
          return;
        }
        // All levers in the group are now pulled — open all gates bound to the group!
        const openedKeys = new Set<string>();
        for (const gl of groupLevers) {
          if (gl.targetGate) {
            const gk = `${gl.targetGate.x},${gl.targetGate.y}`;
            if (!openedKeys.has(gk)) {
              openedKeys.add(gk);
              floor.tiles[gl.targetGate.y][gl.targetGate.x] = 'gate_open';
              floor.explored[gl.targetGate.y][gl.targetGate.x] = true;
              this.spawnFloat(gl.targetGate.x, gl.targetGate.y, 'GATE OPEN!', '#62e5ff');
            }
          }
        }
        this.addLog(
          'GRIND!! Both counterweights engage together — the heavy twin portcullis rises into the ceiling, opening the inner Palace!',
          'gold'
        );
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        this.emit();
        return;
      }

      if (prop.targetGate) {
        floor.tiles[prop.targetGate.y][prop.targetGate.x] = 'gate_open';
        floor.explored[prop.targetGate.y][prop.targetGate.x] = true;
        this.spawnFloat(prop.targetGate.x, prop.targetGate.y, 'GATE OPEN!', '#62e5ff');
      }
      this.addLog(
        'GRIND! Heavy chains rumble in the stonework — the barred iron portcullis rises, permanently unlocking a shortcut!',
        'gold'
      );
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (prop.kind === 'vault_seal') {
      prop.used = true;
      sfx.play('magic');
      this.vfx.spawnArcaneImpact(prop.x, prop.y, '255, 216, 89');
      const groupSeals = prop.leverGroupId
        ? (floor.props ?? []).filter((p) => p.kind === 'vault_seal' && p.leverGroupId === prop.leverGroupId)
        : [prop];
      const litCount = groupSeals.filter((p) => p.used).length;
      const remaining = groupSeals.filter((p) => !p.used);
      if (remaining.length > 0) {
        const remHint = remaining.map((p) => p.leverLabel ?? p.name).join(' & ');
        this.spawnFloat(prop.x, prop.y, `SEAL ${litCount}/${groupSeals.length}!`, '#ffd859');
        this.addLog(
          `✦ ${prop.leverLabel ?? prop.name} flares with golden light (${litCount}/${groupSeals.length})! Seek ${remHint} to unbar the sealed reliquary!`,
          'gold'
        );
      } else {
        const openedGates = new Set<string>();
        for (const s of groupSeals) {
          if (s.targetGate) {
            const gk = `${s.targetGate.x},${s.targetGate.y}`;
            if (!openedGates.has(gk)) {
              openedGates.add(gk);
              floor.tiles[s.targetGate.y][s.targetGate.x] = 'gate_open';
              floor.explored[s.targetGate.y][s.targetGate.x] = true;
              this.spawnFloat(s.targetGate.x, s.targetGate.y, 'VAULT UNSEALED!', '#62e5ff');
            }
          }
        }
        sfx.play('levelup');
        this.vfx.triggerShake(6, 260);
        this.spawnFloat(prop.x, prop.y, 'VAULT OPEN! +50 XP', '#62e5ff');
        const codex = this.getCodex();
        codex.stats.secretVaultsUnlocked += 1;
        this.state.delveMonsterXp += 50;
        const locLabel = this.getCurrentCodexLocationLabel();
        this.recordCodexLore({
          id: `vault_${floor.seed}_${prop.leverGroupId ?? prop.id}`,
          category: 'vault',
          title: 'Sealed Reliquary Unbarred',
          body: `Triggered all ${groupSeals.length} runic plinths on ${locLabel}, retracting the ancient vault portcullis.`,
          locationLabel: locLabel,
        });
        this.addLog(
          `✦ HARMONIC CHIME! All ${groupSeals.length} Rune Seals resonate together — the sealed reliquary gate grinds open! (+50 Delve XP · Recorded in Codex [B])`,
          'gold'
        );
      }
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (prop.kind === 'shortcut_shaft') {
      const dungeon = getCurrentDungeon(this.state);
      const targetDepth = prop.shortcutTargetDepth ?? floor.depth;
      prop.used = true;
      if (dungeon) {
        if (!dungeon.unlockedShortcutDepths) dungeon.unlockedShortcutDepths = [];
        if (!dungeon.unlockedShortcutDepths.includes(targetDepth)) {
          dungeon.unlockedShortcutDepths.push(targetDepth);
        }
      }
      sfx.play('door');
      this.vfx.triggerShake(5, 220);
      this.spawnFloat(prop.x, prop.y, 'SHORTCUT OPEN! +35 XP', '#62e5ff');
      const codex = this.getCodex();
      codex.stats.shortcutsOpened += 1;
      this.state.delveMonsterXp += 35;
      const locLabel = this.getCurrentCodexLocationLabel();
      this.recordCodexLore({
        id: `shortcut_${dungeon?.id ?? 'dun'}_${targetDepth}`,
        category: 'vault',
        title: `Vertical Rope-Shaft → Floor ${targetDepth}`,
        body: `Unbolted the iron service grate on ${locLabel}, lowering a permanent rope-ladder shortcut directly from Floor 1 / Clearing to Floor ${targetDepth}.`,
        locationLabel: locLabel,
      });
      this.addLog(
        `⛓ SHORTCUT UNLOCKED! Unbolted the iron rope-shaft to Floor ${targetDepth} (+35 Delve XP). On future delves, fast-descend straight from Floor 1 or the Staging Clearing!`,
        'gold'
      );
      this.onDiscoveryModal?.({
        icon: '⛓️',
        eyebrow: 'VERTICAL SHORTCUT UNLOCKED',
        title: `Rope-Shaft → Floor ${targetDepth}`,
        body: `You throw back the rusted iron bolts and lower a knotted rope-ladder shaft. On return delves, your party can rappel straight from the Staging Clearing or Floor 1 down to Floor ${targetDepth} (-5T torchlight).`,
        effects: ['+35 Delve XP', `Fast-descent to Floor ${targetDepth} permanently unlocked`, 'Recorded in Field Codex [B]'],
        tone: 'good',
      });
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (prop.kind === 'library') {
      if (this.isPartyInDarkness()) {
        this.addLog('Too dark to read the dusty arcane tomes! Light a torch or cast Light first.', 'warn');
        this.emit();
        return;
      }
      const casters = this.getLivingHeroes().filter((h) => isArcaneCaster(h));
      const floorKinds = Array.from(new Set(floor.monsters.map((m) => m.kind))).filter(
        (k) => (this.getCodex().bestiary[k]?.tier ?? 0) < 3
      );
      const studyKinds = floorKinds.slice(0, 2);
      const codex = this.getCodex();
      const locLabel = this.getCurrentCodexLocationLabel();

      if (casters.length === 0) {
        prop.used = true;
        codex.stats.librariesStudied += 1;
        this.advanceExplorationTurn(floor);
        this.advanceExplorationTurn(floor);
        const studiedNames: string[] = [];
        for (const k of studyKinds) {
          this.recordBestiarySighting(k, locLabel);
          const entry = codex.bestiary[k]!;
          entry.tier = 3;
          entry.weaknessesKnown = true;
          studiedNames.push(MONSTER_TEMPLATES[k]?.name ?? k);
        }
        this.recordCodexLore({
          id: `lib_${floor.seed}_${prop.x}_${prop.y}`,
          category: 'library',
          title: prop.name,
          body:
            studiedNames.length > 0
              ? `Examined illustrated field treatises on ${studiedNames.join(' & ')} tucked among arcane folios.`
              : 'Examined weathered historical annals and dungeon blueprints shelved here.',
          locationLabel: locLabel,
        });
        if (studiedNames.length > 0) {
          sfx.play('quest');
          this.spawnFloat(prop.x, prop.y, 'BESTIARY +2!', '#62e5ff');
          this.addLog(
            `${prop.name} (2T study): Though no arcane caster can copy spells here, your band studies illustrated monster treatises — mastered ${studiedNames.join(' & ')} in Field Codex [B]!`,
            'magic'
          );
        } else {
          this.addLog(`${prop.name}: Rows of dense arcane sigils — only a Magic-User or Elf can decipher these grimoires!`, 'normal');
        }
        this.emit();
        return;
      }
      prop.used = true;
      codex.stats.librariesStudied += 1;
      const studiedNames: string[] = [];
      for (const k of studyKinds) {
        this.recordBestiarySighting(k, locLabel);
        const entry = codex.bestiary[k]!;
        entry.tier = 3;
        entry.weaknessesKnown = true;
        studiedNames.push(MONSTER_TEMPLATES[k]?.name ?? k);
      }
      this.recordCodexLore({
        id: `lib_${floor.seed}_${prop.x}_${prop.y}`,
        category: 'library',
        title: prop.name,
        body:
          studiedNames.length > 0
            ? `Researched arcane shelves and cross-referenced monster lore on ${studiedNames.join(' & ')}.`
            : 'Researched rare arcane manuscripts and spell formulas in this archive.',
        locationLabel: locLabel,
      });
      if (studiedNames.length > 0) {
        this.addLog(
          `Field Codex Research: Margin notes in ${prop.name} also revealed full weaknesses for ${studiedNames.join(' & ')}!`,
          'magic'
        );
      }
      const shelf = prop.librarySpells ?? ['detect-magic', 'knock', 'web'];
      // Pick the first spell on the shelf that at least one party arcane caster doesn't know yet!
      const missingSpell = shelf.find((sp) => casters.some((c) => !c.spellbook.includes(sp)));
      // Studying ancient shelves takes 3 exploration turns (classic OSR time & wandering-check tension!)
      this.advanceExplorationTurn(floor);
      this.advanceExplorationTurn(floor);
      this.advanceExplorationTurn(floor);
      if (missingSpell) {
        const spDef = SPELLS[missingSpell];
        const learners = casters.filter((c) => !c.spellbook.includes(missingSpell));
        for (const c of learners) {
          c.spellbook.push(missingSpell);
        }
        sfx.play('levelup');
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, `LEARNED ${spDef.name.toUpperCase()}!`, '#c89bff');
        this.addLog(
          `${prop.name} (3T research): ${learners.map((c) => c.name).join(' & ')} discovered & transcribed ${spDef.name} (Lv ${spDef.level})!`,
          'magic'
        );
        this.onLootAcquired?.({
          kind: 'library',
          title: 'Arcane Tome Discovered!',
          subtitle: prop.name,
          items: [],
          learnedSpell: {
            name: spDef.name,
            level: spDef.level,
            description: spDef.description,
            learners: learners.map((c) => c.name),
          },
        });
      } else {
        const bonusSp = shelf[shelf.length - 1] ?? 'web';
        const spDef = SPELLS[bonusSp];
        const scrollItem: InventoryItem = {
          id: makeId('scroll'),
          category: 'scroll',
          templateId: `scroll_${bonusSp}`,
          name: `Scroll of ${spDef.name}`,
          identified: true,
          weightCn: 5,
          valueGp: 90 * spDef.level,
          spellId: bonusSp,
        };
        this.state.pack.push(scrollItem);
        sfx.play('chest');
        this.spawnFloat(prop.x, prop.y, `SCROLL FOUND!`, '#c89bff');
        this.addLog(
          `${prop.name}: Your mages already know these tomes, but tucked inside a false spine you salvage a Scroll of ${spDef.name}!`,
          'magic'
        );
        this.onLootAcquired?.({
          kind: 'library',
          title: 'Hidden Scroll Salvaged!',
          subtitle: prop.name,
          items: [scrollItem],
        });
      }
      this.emit();
      return;
    }

    if (prop.kind === 'shrine') {
      prop.used = true;
      const codex = this.getCodex();
      codex.stats.shrinesExamined += 1;
      const locLabel = this.getCurrentCodexLocationLabel();
      this.recordCodexLore({
        id: `shrine_${floor.seed}_${prop.x}_${prop.y}`,
        category: 'monolith',
        title: prop.name,
        body: prop.text ?? 'An ancient dungeon shrine pulsing with lingering power.',
        locationLabel: locLabel,
      });
      const eff = prop.shrineEffect ?? 'heal';
      if (eff === 'heal') {
        sfx.play('heal');
        const heal = rollDie(6);
        for (const m of this.getLivingParty()) {
          m.hp = Math.min(m.maxHp, m.hp + heal);
          m.poisoned = false;
          this.vfx.spawnHealCrosses(m.x, m.y);
        }
        this.spawnFloat(prop.x, prop.y, `RESTORED +${heal}`, '#58c96b');
        this.addLog(`${prop.name} shimmers with warm grace — party recovers +${heal} HP & poison is purged!`, 'good');
        this.onDiscoveryModal?.({
          icon: '⛩️',
          eyebrow: 'DUNGEON SHRINE ACTIVATED',
          title: prop.name,
          body: 'A soft glow blooms across the carved stone basin, mending cuts and cleansing venom from every member of your band.',
          effects: [`+${heal} HP restored to every party member`, 'All Poison purged'],
          tone: 'good',
        });
      } else if (eff === 'bless') {
        sfx.play('magic');
        for (const h of this.getLivingHeroes()) {
          h.blessedDelve = true;
        }
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, 'BLESSED!', '#ffe98a');
        this.addLog(`${prop.name} blesses your band (+1 ATK & +1 Saving Throws for the rest of this delve)!`, 'magic');
        this.onDiscoveryModal?.({
          icon: '✨',
          eyebrow: 'DUNGEON SHRINE BLESSING',
          title: prop.name,
          body: 'An ancient ward settles over your blades and armor, steadying every hero’s aim and resolve against the dark.',
          effects: ['+1 Attack Rolls for the rest of this delve', '+1 Saving Throws for the rest of this delve'],
          tone: 'magic',
        });
      } else if (eff === 'torch') {
        sfx.play('fire');
        this.state.supplies.torchTurnsLeft = 60;
        this.state.supplies.torches += 1;
        this.spawnFloat(prop.x, prop.y, 'BRIGHT FLAME!', '#ffae38');
        this.addLog(`${prop.name}'s eternal ember kindles your flames (60T Light + 1 spare Torch)!`, 'gold');
        this.recomputeVisibility();
        this.onDiscoveryModal?.({
          icon: '🔥',
          eyebrow: 'ETERNAL EMBER SHRINE',
          title: prop.name,
          body: 'Undying orange coals flare warmly as you dip your pitch-wrapped wood into the basin, banishing the creeping dark.',
          effects: ['Active torch restored to full 60 Turns', '+1 spare Torch added to supplies'],
          tone: 'gold',
        });
      } else {
        sfx.play('trap');
        if (leader.hp > 1) leader.hp -= 1;
        let revealed = 0;
        for (const t of floor.traps) {
          if (!t.triggered && !t.disarmed && Math.hypot(t.x - prop.x, t.y - prop.y) <= 8) {
            t.detected = true;
            revealed += 1;
          }
        }
        this.spawnFloat(prop.x, prop.y, 'OMEN!', '#b784ff');
        this.addLog(
          `${prop.name} sends an icy jolt through ${leader.name} (-1 HP), flashing visions of ${revealed > 0 ? `${revealed} hidden trap(s) ahead!` : 'the dark corridors beyond!'}`,
          'magic'
        );
        this.onDiscoveryModal?.({
          icon: '👁️',
          eyebrow: 'EERIE OMEN SHRINE',
          title: prop.name,
          body: `An icy jolt arcs through ${leader.name}’s fingertips as ghostly visions of the stone corridors flash behind their eyes!`,
          effects: [
            `${leader.name} suffers -1 HP from the chill`,
            revealed > 0
              ? `Revealed ${revealed} hidden trap(s) within 8 tiles!`
              : 'No hidden traps detected within 8 tiles',
          ],
          tone: 'warn',
        });
      }
      this.advanceExplorationTurn(floor);
      this.emit();
      return;
    }

    if (prop.kind === 'toan_egg') {
      prop.used = true;
      sfx.play('hit');
      this.vfx.spawnBurst(prop.x, prop.y, 12, ['#7dff8e', '#ffe98a'], 60, 280);
      this.spawnFloat(prop.x, prop.y, 'CRUSHED!', '#7dff8e');
      this.addLog(`${leader.name} smashes the pulsing Toan Incubation Egg before it can hatch!`, 'good');
      this.advanceExplorationTurn(floor);
      this.emit();
      return;
    }

    if (prop.kind === 'obstacle') {
      if (prop.dialogueNpcId) {
        this.startNpcDialogue(prop.dialogueNpcId, { propId: prop.id });
      } else {
        this.addLog(prop.text ?? 'An obstacle bars the path.', 'warn');
        this.emit();
      }
      return;
    }

    if (prop.kind === 'oil_barrel') {
      if (!this.confirmSafeOilBarrelDetonation(floor, prop)) return;
      this.detonateOilBarrel(floor, prop, leader.name);
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      if (!this.isPartyWiped()) this.checkForCombatTrigger();
      this.emit();
    }
  }

  private confirmSafeOilBarrelDetonation(floor: DungeonFloor, barrel: PropEntity): boolean {
    const endangered = this.getLivingParty().filter(
      (m) => Math.abs(m.x - barrel.x) <= 1 && Math.abs(m.y - barrel.y) <= 1
    );
    if (endangered.length === 0) {
      this.pendingBarrelConfirmId = null;
      return true;
    }
    if (this.pendingBarrelConfirmId === barrel.id) {
      this.pendingBarrelConfirmId = null;
      return true;
    }
    this.pendingBarrelConfirmId = barrel.id;
    const names = endangered.map((m) => m.name).join(', ');
    sfx.play('alarm');
    this.spawnFloat(barrel.x, barrel.y, '3×3 BLAST!', '#ffae42');
    this.addLog(
      `DANGER! ${names} ${endangered.length === 1 ? 'is' : 'are'} inside the Volatile Oil Cask’s 3×3 blast radius! Step 2+ tiles away, or click / press [E] again to ignite anyway.`,
      'warn'
    );
    void floor;
    this.emit();
    return false;
  }

  private detonateOilBarrel(floor: DungeonFloor, barrel: PropEntity, triggerName?: string): void {
    if (barrel.used) return;
    barrel.used = true;
    sfx.play('fire');
    this.vfx.triggerShake(7, 260);
    this.vfx.spawnFireBurst(barrel.x, barrel.y);
    this.spawnFloat(barrel.x, barrel.y, 'BOOM!', '#ff7b29');
    this.addLog(
      `${triggerName ? `${triggerName} ignites` : 'Flames ignite'} the ${barrel.name} — a violent 3x3 fireball erupts!`,
      'gold'
    );

    if (!floor.hazards) floor.hazards = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bx = barrel.x + dx;
        const by = barrel.y + dy;
        const tile = floor.tiles[by]?.[bx];
        if (!tile || !isWalkableTile(tile)) continue;
        const existingFire = floor.hazards.find((h) => h.x === bx && h.y === by && h.kind === 'fire');
        if (existingFire) {
          existingFire.roundsLeft = Math.max(existingFire.roundsLeft, 4);
        } else {
          floor.hazards.push({ x: bx, y: by, kind: 'fire', roundsLeft: 4 });
        }
      }
    }

    // Damage all living monsters in 3x3 blast (2d6 fire, x2 vs fire-weak oozes!)
    for (const m of floor.monsters) {
      if (!m.alive) continue;
      if (Math.abs(m.x - barrel.x) <= 1 && Math.abs(m.y - barrel.y) <= 1) {
        if (m.fireImmune) {
          m.asleep = false;
          m.alerted = true;
          this.spawnFloat(m.x, m.y, 'FIRE IMMUNE!', '#9ec5ff');
          this.addLog(`${m.name} shrugs off the blazing oil blast completely (Fire Immune)!`, 'warn');
          continue;
        }
        const raw = rollDice(2, 6);
        const dmg = m.weakFire ? raw * 2 : raw;
        if ((m.regenPerRound ?? 0) > 0) m.fireSuppressedRounds = 2;
        m.asleep = false;
        m.alerted = true;
        this.spawnFloat(m.x, m.y, `BLAST -${dmg}!`, '#ff7b29');
        this.addLog(`${m.name} is engulfed in the oil blast for ${dmg} fire dmg${m.weakFire ? ' (x2 Fire Weakness!)' : ''}!`, 'gold');
        this.damageMonster(m, dmg);
      }
    }

    // Damage any party members caught inside the 3x3 blast (1d6 fire, halved on Save vs Breath!)
    for (const p of this.getLivingParty()) {
      if (Math.abs(p.x - barrel.x) <= 1 && Math.abs(p.y - barrel.y) <= 1) {
        const save = this.rollSavingThrow(p, 'breath');
        const raw = rollDie(6);
        const dmg = save.passed ? Math.max(1, Math.floor(raw / 2)) : raw;
        this.spawnFloat(p.x, p.y, `FIRE -${dmg}`, '#ff7b29');
        this.addLog(
          `${p.name} is scorched by the blast (${dmg} dmg${save.passed ? ', saved vs Breath!' : ''})!`,
          'warn'
        );
        this.damagePartyMember(p, dmg, 'Oil Cask Explosion');
      }
    }

    // Chain-reaction: detonate any adjacent un-used oil barrels!
    for (const other of floor.props ?? []) {
      if (
        other.kind === 'oil_barrel' &&
        !other.used &&
        Math.abs(other.x - barrel.x) <= 1 &&
        Math.abs(other.y - barrel.y) <= 1
      ) {
        this.detonateOilBarrel(floor, other, 'Chain-reaction flames');
      }
    }

    // Emergent combo: fire ignites any spiderwebs in or adjacent to the blast!
    this.igniteConnectedWebs(floor, barrel.x, barrel.y, triggerName ?? barrel.name, 2);

    this.emitDungeonNoise(floor, barrel.x, barrel.y, 10);
  }

  private igniteConnectedWebs(
    floor: DungeonFloor,
    originX: number,
    originY: number,
    triggerName: string,
    reach = 1
  ): void {
    if (!floor.hazards || floor.hazards.length === 0) return;
    const seeds = floor.hazards.filter(
      (h) =>
        h.kind === 'web' &&
        Math.abs(h.x - originX) <= reach &&
        Math.abs(h.y - originY) <= reach
    );
    if (seeds.length === 0) return;

    const webByCoord = new Map<string, typeof seeds[number]>();
    for (const h of floor.hazards) {
      if (h.kind === 'web') webByCoord.set(`${h.x},${h.y}`, h);
    }

    const queue = [...seeds];
    const visited = new Set<string>(seeds.map((s) => `${s.x},${s.y}`));
    const burnedCoords: Array<{ x: number; y: number }> = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      curr.kind = 'fire';
      curr.roundsLeft = Math.max(2, curr.roundsLeft);
      burnedCoords.push({ x: curr.x, y: curr.y });
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const key = `${curr.x + dx},${curr.y + dy}`;
        if (visited.has(key)) continue;
        const neighbor = webByCoord.get(key);
        if (neighbor) {
          visited.add(key);
          queue.push(neighbor);
        }
      }
    }

    sfx.play('fire');
    this.vfx.triggerShake(6, 220);
    for (const c of burnedCoords) {
      this.vfx.spawnFireBurst(c.x, c.y);
    }

    const burnedSet = new Set(burnedCoords.map((c) => `${c.x},${c.y}`));
    let scorchedFoes = 0;
    for (const m of floor.monsters) {
      if (!m.alive || !burnedSet.has(`${m.x},${m.y}`)) continue;
      const dmg = rollDice(2, 6);
      m.heldRounds = 0;
      m.asleep = false;
      scorchedFoes += 1;
      this.spawnFloat(m.x, m.y, `WEB FIRE -${dmg}!`, '#ff7b29');
      this.addLog(`${m.name} is engulfed as the arcane Web ignites for ${dmg} fire dmg!`, 'gold');
      this.damageMonster(m, dmg);
    }
    this.addLog(
      `WHOOSH! ${triggerName} ignites ${burnedCoords.length} tile(s) of arcane Web into roaring flames${scorchedFoes > 0 ? ` (${scorchedFoes} foe(s) scorched for 2d6!)` : ''}!`,
      'gold'
    );
  }

  public listenAtAdjacentDoor(): void {
    if (this.state.combat.active) {
      this.addLog('Too much commotion to listen at doors during combat!', 'warn');
      this.emit();
      return;
    }
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;

    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let targetDoor: { x: number; y: number; dx: number; dy: number; tile: DungeonFloor['tiles'][number][number] } | null = null;
    for (const [dx, dy] of dirs) {
      const nx = leader.x + dx;
      const ny = leader.y + dy;
      const t = floor.tiles[ny]?.[nx];
      if (t === 'door_closed' || t === 'door_locked' || t === 'door_spiked' || t === 'gate_closed') {
        targetDoor = { x: nx, y: ny, dx, dy, tile: t };
        break;
      }
    }

    if (!targetDoor) {
      this.addLog('Stand next to a closed door or iron portcullis to Listen [L].', 'normal');
      this.emit();
      return;
    }

    this.advanceExplorationTurn(floor);

    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const thiefOnPoint = leader.heroClass === 'thief';
    const hasKeenEars = this.getLivingHeroes().some(
      (m) =>
        m.heroClass === 'thief' ||
        m.heroClass === 'elf' ||
        m.heroClass === 'dwarf' ||
        m.heroClass === 'halfling'
    );
    const thiefHear = thief
      ? getThiefSkills(thief, Boolean(this.state.supplies.hasThievesTools), thiefOnPoint).hearNoiseIn6
      : 0;
    const targetRoll =
      targetDoor.tile === 'gate_closed'
        ? 6
        : thief
          ? thiefHear
          : hasKeenEars
            ? 3
            : 2;
    const roll = rollDie(6);

    if (roll > targetRoll) {
      this.spawnFloat(leader.x, leader.y, 'MUFFLED...', '#9aa7b8');
      this.addLog(
        `${leader.name} presses an ear to the timber (rolled ${roll} vs ${targetRoll}-in-6) — only faint echoes.`,
        'normal'
      );
      this.emit();
      return;
    }

    // Scan monsters within 6 tiles on the far side of the door!
    const beyondMonsters = floor.monsters.filter((m) => {
      if (!m.alive) return false;
      const dist = Math.hypot(m.x - targetDoor!.x, m.y - targetDoor!.y);
      if (dist > 6.5) return false;
      const dot = (m.x - leader.x) * targetDoor!.dx + (m.y - leader.y) * targetDoor!.dy;
      return dot > 0;
    });

    sfx.play('step');
    if (beyondMonsters.length === 0) {
      this.spawnFloat(targetDoor.x, targetDoor.y, 'QUIET', '#7dffb2');
      this.addLog(
        `${leader.name} listens intently: dead silence beyond the door — no living foes nearby.`,
        'good'
      );
    } else if (beyondMonsters.some((m) => m.boss || m.large)) {
      this.spawnFloat(targetDoor.x, targetDoor.y, 'DANGER!', '#ff5c5c');
      this.addLog(
        `${leader.name} hears heavy, booming footsteps and thunderous rasps beyond (${beyondMonsters.length} foe(s) — something HUGE lurks inside!).`,
        'danger'
      );
    } else if (beyondMonsters.every((m) => m.undead)) {
      this.spawnFloat(targetDoor.x, targetDoor.y, 'UNDEAD', '#b784ff');
      this.addLog(
        `${leader.name} hears dry rattling bones and a graveyard chill seeping under the threshold (${beyondMonsters.length} undead nearby).`,
        'warn'
      );
    } else if (beyondMonsters.some((m) => m.kind === 'giant_spider')) {
      this.spawnFloat(targetDoor.x, targetDoor.y, 'SKITTER!', '#ffae38');
      this.addLog(
        `${leader.name} hears soft, chitinous skittering across the stone walls (${beyondMonsters.length} creature(s) beyond).`,
        'warn'
      );
    } else {
      this.spawnFloat(targetDoor.x, targetDoor.y, `FOES (${beyondMonsters.length})`, '#ffd859');
      this.addLog(
        `${leader.name} hears harsh guttural chatter and clinking steel beyond the door (${beyondMonsters.length} raider(s) nearby)!`,
        'warn'
      );
    }
    this.emit();
  }

  public castExplorationUtilitySpell(
    spellId:
      | 'light'
      | 'cure-light-wounds'
      | 'floating-disc'
      | 'detect-magic'
      | 'knock'
      | 'find-traps'
      | 'invisibility'
      | 'continual-light'
      | 'cure-disease'
      | 'remove-curse',
    targetMemberId?: string
  ): void {
    if (this.state.combat.active) return;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    const caster =
      this.getLivingHeroes().find((m) => m.spellsRemaining.includes(spellId)) ??
      this.getLivingHeroes().find((m) => m.scrolls.includes(spellId));
    if (!caster) {
      this.addLog(`No living hero has ${SPELLS[spellId].name} memorized or on a scroll.`, 'warn');
      this.emit();
      return;
    }

    if (spellId === 'continual-light') {
      const src = this.consumeSpellOrScroll(caster, 'continual-light');
      if (!src) return;
      this.state.supplies.torchTurnsLeft = 999;
      this.state.supplies.lightSpellTurns = 999;
      sfx.play('turn');
      this.vfx.spawnHolyWave(caster.x, caster.y);
      this.spawnFloat(caster.x, caster.y, 'CONTINUAL LIGHT!', '#ffe98a');
      this.addLog(
        `${caster.name} casts CONTINUAL LIGHT${src === 'scroll' ? ' (Scroll)' : ''} — a blazing orb of daylight illuminates the entire delve (0 torch burn)!`,
        'magic'
      );
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (spellId === 'cure-disease') {
      const afflicted =
        (targetMemberId ? this.getLivingParty().find((m) => m.id === targetMemberId) : undefined) ??
        this.getLivingParty().find((m) => m.diseased || m.poisoned) ??
        [...this.getLivingParty()].filter((m) => m.hp < m.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (!afflicted || (!afflicted.diseased && !afflicted.poisoned && afflicted.hp >= afflicted.maxHp)) {
        this.addLog('No party member is diseased, poisoned, or wounded.', 'normal');
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'cure-disease');
      if (!src) return;
      afflicted.diseased = false;
      afflicted.poisoned = false;
      const heal = rollDie(6);
      const before = afflicted.hp;
      afflicted.hp = Math.min(afflicted.maxHp, afflicted.hp + heal);
      sfx.play('heal');
      this.vfx.spawnHealCrosses(afflicted.x, afflicted.y);
      this.spawnFloat(afflicted.x, afflicted.y, 'CURED!', '#58c96b');
      this.addLog(
        `${caster.name} casts CURE DISEASE${src === 'scroll' ? ' (Scroll)' : ''} on ${afflicted.name} — purged all disease & poison and restored +${afflicted.hp - before} HP!`,
        'magic'
      );
      this.emit();
      return;
    }

    if (spellId === 'remove-curse') {
      const cursed =
        (targetMemberId ? this.getLivingParty().find((m) => m.id === targetMemberId) : undefined) ??
        this.getLivingParty().find(
          (m) => m.weaponCursed || m.backupWeaponCursed || m.pitCursed || m.petrified
        );
      if (!cursed || (!cursed.weaponCursed && !cursed.backupWeaponCursed && !cursed.pitCursed && !cursed.petrified)) {
        this.addLog('No party member bears a curse or cursed item.', 'normal');
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'remove-curse');
      if (!src) return;
      cursed.weaponCursed = false;
      cursed.backupWeaponCursed = false;
      cursed.pitCursed = false;
      cursed.petrified = false;
      cursed.paralyzedRounds = 0;
      sfx.play('turn');
      this.vfx.spawnHolyWave(cursed.x, cursed.y);
      this.spawnFloat(cursed.x, cursed.y, 'UNCURSED!', '#ffe98a');
      this.addLog(
        `${caster.name} casts REMOVE CURSE${src === 'scroll' ? ' (Scroll)' : ''} on ${cursed.name} — dark curses & cursed gear bonds shatter cleanly!`,
        'gold'
      );
      this.emit();
      return;
    }

    if (spellId === 'light') {
      const src = this.consumeSpellOrScroll(caster, 'light');
      if (!src) return;
      this.state.supplies.torchTurnsLeft = 60;
      this.state.supplies.lightSpellTurns = 60;
      sfx.play('magic');
      this.spawnFloat(caster.x, caster.y, 'LIGHT!', '#ffe98a');
      this.addLog(
        `${caster.name} casts LIGHT${src === 'scroll' ? ' (Scroll)' : ''} — bright magical radiance fills the dungeon (60 turns)!`,
        'magic'
      );
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (spellId === 'cure-light-wounds') {
      const preferred = targetMemberId
        ? this.getLivingParty().find((m) => m.id === targetMemberId && m.hp < m.maxHp)
        : undefined;
      const wounded =
        preferred ??
        [...this.getLivingParty()]
          .filter((m) => m.hp < m.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (!wounded) {
        this.addLog('Everyone is already at full HP.', 'normal');
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'cure-light-wounds');
      if (!src) return;
      const celHeal = getCelestialAlignment(this.state.world.day)?.healBonus ?? 0;
    const heal = rollDie(6) + 1 + celHeal;
      const before = wounded.hp;
      wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
      wounded.paralyzedRounds = 0;
      sfx.play('heal');
      this.spawnFloat(wounded.x, wounded.y, `+${wounded.hp - before} HP`, '#58c96b');
      this.addLog(
        `${caster.name} casts Cure Light Wounds${src === 'scroll' ? ' (Scroll)' : ''} on ${wounded.name} (+${wounded.hp - before} HP)!`,
        'magic'
      );
      this.emit();
      return;
    }

    if (spellId === 'floating-disc') {
      if (this.state.supplies.floatingDiscActive) {
        this.addLog('A Floating Disc is already trailing the party (+500 cn capacity)!', 'normal');
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'floating-disc');
      if (!src) return;
      this.state.supplies.floatingDiscActive = true;
      sfx.play('magic');
      this.vfx.spawnArcaneImpact(caster.x, caster.y, '103, 220, 255');
      this.spawnFloat(caster.x, caster.y, 'DISC +500cn!', '#67dcff');
      this.addLog(
        `${caster.name} conjures a FLOATING DISC${src === 'scroll' ? ' (Scroll)' : ''} — +500 cn carrying capacity for this delve!`,
        'magic'
      );
      this.emit();
      return;
    }

    if (spellId === 'detect-magic') {
      const unidItem = this.state.pack.find((i) => !i.identified);
      const magicChests = floor && leader
        ? floor.chests.filter(
            (c) =>
              !c.opened &&
              Math.hypot(c.x - leader.x, c.y - leader.y) <= 12 &&
              (c.bonusItem === 'scroll_mm' ||
                Boolean(
                  c.lootItem &&
                    ((c.lootItem.magicBonus ?? 0) > 0 ||
                      Boolean(c.lootItem.trait) ||
                      c.lootItem.category === 'ring' ||
                      c.lootItem.category === 'trinket' ||
                      c.lootItem.category === 'scroll' ||
                      c.lootItem.category === 'potion')
                ))
          )
        : [];
      if (!unidItem && magicChests.length === 0) {
        this.addLog(
          'No unidentified pack items or nearby enchanted chests detected — spell slot conserved.',
          'normal'
        );
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'detect-magic');
      if (!src) return;
      sfx.play('magic');
      this.vfx.spawnArcaneImpact(caster.x, caster.y, '183, 132, 255');
      const notes: string[] = [];
      if (unidItem) {
        unidItem.identified = true;
        notes.push(`Identified "${unidItem.name}" in your Expedition Pack`);
      }
      if (floor && magicChests.length > 0) {
        for (const c of magicChests) {
          floor.explored[c.y][c.x] = true;
          this.spawnFloat(c.x, c.y, 'MAGIC!', '#b784ff');
        }
        notes.push(`Sensed ${magicChests.length} enchanted chest(s) gleaming nearby`);
      }
      this.spawnFloat(caster.x, caster.y, 'DETECT MAGIC', '#b784ff');
      this.addLog(
        `${caster.name} casts DETECT MAGIC${src === 'scroll' ? ' (Scroll)' : ''}: ${notes.join('; ')}!`,
        'magic'
      );
      this.emit();
      return;
    }

    if (spellId === 'knock') {
      if (!floor || !leader) return;
      let best: { kind: 'door' | 'gate' | 'chest'; x: number; y: number; dist: number; chest?: typeof floor.chests[number] } | null = null;
      for (let y = Math.max(0, leader.y - 5); y <= Math.min(floor.height - 1, leader.y + 5); y++) {
        for (let x = Math.max(0, leader.x - 5); x <= Math.min(floor.width - 1, leader.x + 5); x++) {
          const dist = Math.hypot(x - leader.x, y - leader.y);
          if (dist > 5.5) continue;
          const tile = floor.tiles[y]?.[x];
          if ((tile === 'door_locked' || tile === 'gate_closed') && (!best || dist < best.dist)) {
            best = { kind: tile === 'door_locked' ? 'door' : 'gate', x, y, dist };
          }
        }
      }
      for (const c of floor.chests) {
        if (c.opened || !c.locked) continue;
        const dist = Math.hypot(c.x - leader.x, c.y - leader.y);
        if (dist <= 5.5 && (!best || dist < best.dist)) {
          best = { kind: 'chest', x: c.x, y: c.y, dist, chest: c };
        }
      }
      if (!best) {
        this.addLog(
          'No locked door, iron portcullis, or locked chest within 5 tiles — Knock conserved.',
          'warn'
        );
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'knock');
      if (!src) return;
      sfx.play('door');
      this.vfx.spawnArcaneImpact(best.x, best.y, '255, 216, 89');
      this.spawnEffect('spell_arc', caster.x, caster.y, best.x, best.y, '#ffd859', 340);
      this.spawnFloat(best.x, best.y, 'KNOCK!', '#ffd859');
      if (best.kind === 'door') {
        floor.tiles[best.y][best.x] = 'door_open';
        this.addLog(
          `${caster.name} casts KNOCK${src === 'scroll' ? ' (Scroll)' : ''} — the locked door flies silently open!`,
          'magic'
        );
      } else if (best.kind === 'gate') {
        floor.tiles[best.y][best.x] = 'gate_open';
        this.addLog(
          `${caster.name} casts KNOCK${src === 'scroll' ? ' (Scroll)' : ''} — the iron portcullis rises smoothly!`,
          'magic'
        );
      } else if (best.chest) {
        best.chest.locked = false;
        this.addLog(
          `${caster.name} casts KNOCK${src === 'scroll' ? ' (Scroll)' : ''} — the locked chest clicks open!`,
          'magic'
        );
      }
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (spellId === 'find-traps') {
      if (!floor || !leader) return;
      const src = this.consumeSpellOrScroll(caster, 'find-traps');
      if (!src) return;
      sfx.play('magic');
      this.vfx.spawnHolyWave(caster.x, caster.y);
      let revealed = 0;
      for (const t of floor.traps) {
        if (t.triggered || t.disarmed) continue;
        if (Math.hypot(t.x - leader.x, t.y - leader.y) <= 6.5) {
          if (!t.detected) revealed += 1;
          t.detected = true;
          this.spawnFloat(t.x, t.y, 'TRAP!', '#ffe98a');
        }
      }
      this.spawnFloat(caster.x, caster.y, 'FIND TRAPS', '#ffe98a');
      this.addLog(
        revealed > 0
          ? `${caster.name} casts FIND TRAPS${src === 'scroll' ? ' (Scroll)' : ''} — ${revealed} hidden trap(s) glow with divine warning!`
          : `${caster.name} casts FIND TRAPS${src === 'scroll' ? ' (Scroll)' : ''} — divine sight confirms no hidden traps within 30ft.`,
        'magic'
      );
      this.emit();
      return;
    }

    if (spellId === 'invisibility') {
      const target =
        (targetMemberId ? this.getLivingParty().find((m) => m.id === targetMemberId) : undefined) ??
        leader ??
        caster;
      if (target.invisible) {
        this.addLog(`${target.name} is already invisible!`, 'normal');
        this.emit();
        return;
      }
      const src = this.consumeSpellOrScroll(caster, 'invisibility');
      if (!src) return;
      target.invisible = true;
      sfx.play('magic');
      this.vfx.spawnArcaneImpact(target.x, target.y, '160, 220, 255');
      this.spawnFloat(target.x, target.y, 'INVISIBLE!', '#9ad8ff');
      this.addLog(
        `${caster.name} casts INVISIBILITY${src === 'scroll' ? ' (Scroll)' : ''} on ${target.name} — unseen until they strike (+4 ATK first hit)!`,
        'magic'
      );
      this.emit();
    }
  }

  public getAdjacentCloseableDoor(): { x: number; y: number } | null {
    const floor = getCurrentFloor(this.state);
    const actor = this.state.combat.active ? this.getActiveCombatMember() : this.getLeader();
    if (!floor || !actor) return null;

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const tx = actor.x + dx;
      const ty = actor.y + dy;
      const tile = floor.tiles[ty]?.[tx];
      if (tile === 'door_open' || tile === 'door_secret_open') {
        const occupied =
          this.getLivingParty().some((m) => m.x === tx && m.y === ty) ||
          floor.monsters.some((m) => m.alive && m.x === tx && m.y === ty);
        if (!occupied) return { x: tx, y: ty };
      }
    }
    return null;
  }

  public closeAdjacentDoor(): void {
    const floor = getCurrentFloor(this.state);
    const actor = this.state.combat.active ? this.getActiveCombatMember() : this.getLeader();
    if (!floor || !actor) return;

    if (this.state.combat.active) {
      if (this.state.combat.phase !== 'party') return;
      if (actor.hasActed) {
        this.addLog(`${actor.name} has already used their action this round!`, 'warn');
        this.emit();
        return;
      }
    }

    const door = this.getAdjacentCloseableDoor();
    if (!door) {
      this.addLog('Stand next to an empty open doorway to close it.', 'warn');
      this.emit();
      return;
    }

    floor.tiles[door.y][door.x] = 'door_closed';
    sfx.play('door');
    this.spawnFloat(door.x, door.y, 'CLOSED!', '#c9d6ea');
    this.addLog(`${actor.name} swings the door shut (blocks line of sight — use [K] to spike it!).`, 'good');
    this.recomputeVisibility();

    if (this.state.combat.active) {
      this.markMemberActed(actor);
      this.checkCombatEndOrAdvance();
    } else {
      this.advanceExplorationTurn(floor);
    }
    this.emit();
  }

  public spikeAdjacentDoor(): void {
    const floor = getCurrentFloor(this.state);
    const actor = this.state.combat.active ? this.getActiveCombatMember() : this.getLeader();
    if (!floor || !actor) return;

    if (this.state.supplies.ironSpikes <= 0) {
      this.addLog('Out of Iron Spikes!', 'warn');
      this.emit();
      return;
    }

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const tx = actor.x + dx;
      const ty = actor.y + dy;
      const tile = floor.tiles[ty]?.[tx];
      if (tile === 'door_open' || tile === 'door_closed') {
        const occupied =
          this.getLivingParty().some((m) => m.x === tx && m.y === ty) ||
          floor.monsters.some((m) => m.alive && m.x === tx && m.y === ty);
        if (occupied) continue;

        floor.tiles[ty][tx] = 'door_spiked';
        this.state.supplies.ironSpikes -= 1;
        sfx.play('spike');
        this.vfx.spawnBurst(tx, ty, 10, ['#dbe4f0', '#67dcff', '#ffd859'], 80, 300);
        this.spawnFloat(tx, ty, 'SPIKED!', '#7fd4ff');
        this.addLog(`${actor.name} slams the door shut and drives an Iron Spike home!`, 'good');
        this.recomputeVisibility();
        if (this.state.combat.active) {
          this.markMemberActed(actor);
          this.checkCombatEndOrAdvance();
        }
        this.emit();
        return;
      }
    }

    this.addLog('Stand next to an empty doorway to spike it shut.', 'warn');
    this.emit();
  }

  public makeFieldCamp(): void {
    if (this.state.combat.active) {
      this.addLog('Cannot make camp while locked in combat!', 'warn');
      this.emit();
      return;
    }
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return;

    const livingHeroes = this.getLivingHeroes();
    const rationCost = livingHeroes.length;
    const heartyAvail = this.state.supplies.heartyRations ?? 0;
    const usingHearty = heartyAvail >= rationCost;
    if (this.state.supplies.rations + heartyAvail < rationCost) {
      this.addLog(
        `Need ${rationCost} Rations (or Hearty Rations) to make Field Camp (have ${this.state.supplies.rations} regular, ${heartyAvail} hearty).`,
        'warn'
      );
      this.emit();
      return;
    }

    // Consume rations & 10 turns of torchlight (0 torch burn on sunlit open-sky floors!)
    const dungeonForCamp = getCurrentDungeon(this.state);
    const campEnv = getFloorEnvironment(floor, dungeonForCamp?.theme ?? 'crypt');
    const campCal = getCalendarDate(this.state.world.day);
    let desertExtra = 0;
    if (usingHearty) {
      this.state.supplies.heartyRations = heartyAvail - rationCost;
      if (campEnv.harshSun && campCal.season === 'summer' && this.state.supplies.rations > 0) {
        desertExtra = 1;
        this.state.supplies.rations -= 1;
      }
    } else if (this.state.supplies.rations >= rationCost) {
      desertExtra = campEnv.harshSun && campCal.season === 'summer' && this.state.supplies.rations > rationCost ? 1 : 0;
      this.state.supplies.rations -= rationCost + desertExtra;
    } else {
      const fromStd = this.state.supplies.rations;
      this.state.supplies.rations = 0;
      this.state.supplies.heartyRations = heartyAvail - (rationCost - fromStd);
    }
    if (desertExtra > 0) {
      this.addLog('HARSH SUMMER DESERT SUN: Parched heat consumes +1 extra water ration while making camp!', 'warn');
    }
    let lightBurn = this.isFloorSunlit(floor) ? 0 : 10;
    while (lightBurn > 0) {
      if (this.state.supplies.torchTurnsLeft > 0) {
        const take = Math.min(lightBurn, this.state.supplies.torchTurnsLeft);
        this.state.supplies.torchTurnsLeft -= take;
        lightBurn -= take;
      } else if (this.state.supplies.torches > 0) {
        this.state.supplies.torches -= 1;
        this.state.supplies.torchTurnsLeft = 60;
      } else {
        break;
      }
    }

    // Check if the party has spiked a nearby door or room exit -> 0% ambush risk!
    let hasSpikedProtection = false;
    const room = floor.rooms.find(
      (r) => leader.x >= r.x && leader.x < r.x + r.w && leader.y >= r.y && leader.y < r.y + r.h
    );
    for (let y = Math.max(0, leader.y - 4); y <= Math.min(floor.height - 1, leader.y + 4); y++) {
      for (let x = Math.max(0, leader.x - 4); x <= Math.min(floor.width - 1, leader.x + 4); x++) {
        if (floor.tiles[y][x] === 'door_spiked') {
          if (
            !room ||
            (x >= room.x - 1 && x <= room.x + room.w && y >= room.y - 1 && y <= room.y + room.h)
          ) {
            hasSpikedProtection = true;
          }
        }
      }
    }

    const hasHound = this.getLivingHirelings().some((h) => h.hirelingRole === 'warhound');
    const hasCaravanGuard = this.hasPartyBackstoryPerk('watch_vigilance');
    const fieldAmbushOdds = hasHound && hasCaravanGuard ? 0.08 : hasHound || hasCaravanGuard ? 1 / 6 : 2 / 6;
    const ambushed = !hasSpikedProtection && Math.random() < fieldAmbushOdds;

    if (ambushed) {
      const dungeon = getCurrentDungeon(this.state);
      if (dungeon && !floor.wanderingPool) {
        const init = rollInitialWanderingPool(floor, dungeon.theme, dungeon.seed);
        floor.wanderingPool = init.pool;
        floor.wanderingPoolMax = init.max;
      }
      const nextGroup = floor.wanderingPool && floor.wanderingPool.length > 0 ? floor.wanderingPool.shift()! : null;
      const spawnedGroup: MonsterEntity[] = [];

      if (nextGroup) {
        // Partial bandage (+1 HP) before patrol bursts in!
        for (const m of this.getLivingParty()) {
          if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + 1);
        }
        // Pick an open anchor tile 2-4 tiles away from leader
        let anchor: { x: number; y: number } | null = null;
        for (let dist = 2; dist <= 4 && !anchor; dist++) {
          for (const [dx, dy] of [
            [dist, 0],
            [-dist, 0],
            [0, dist],
            [0, -dist],
            [dist - 1, 1],
            [-(dist - 1), -1],
          ]) {
            const sx = leader.x + dx;
            const sy = leader.y + dy;
            if (
              floor.tiles[sy]?.[sx] === 'floor' &&
              !this.getLivingParty().some((p) => p.x === sx && p.y === sy) &&
              !floor.monsters.some((m) => m.alive && m.x === sx && m.y === sy)
            ) {
              anchor = { x: sx, y: sy };
              break;
            }
          }
        }
        if (anchor) {
          spawnedGroup.push(...this.spawnWanderingGroupNear(floor, nextGroup, anchor.x, anchor.y, 'Ambush'));
        }
        sfx.play('trap');
        this.addLog(
          `AMBUSH! Your unspiked camp is interrupted by ${nextGroup.label} (${floor.wanderingPool?.length ?? 0} patrol(s) left in floor reserve; +1 HP bandaged)!`,
          'danger'
        );
        this.recomputeVisibility();
        if (spawnedGroup[0]) this.engageMonster(spawnedGroup[0]);
        this.emit();
        return;
      }

      // Reserve empty — try mobilizing an unalerted room group on this floor instead; if truly cleared, camp succeeds safely!
      const mobilized = this.mobilizeUnalertedRoomPatrol(floor, leader.x, leader.y, true);
      if (mobilized.length > 0) {
        for (const m of this.getLivingParty()) {
          if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + 1);
        }
        sfx.play('trap');
        this.addLog(
          `CAMP INTERRUPTED! Unalerted guards from nearby chambers (${mobilized.length} foe(s)) hear your camp and march toward you (+1 HP bandaged)!`,
          'danger'
        );
        this.recomputeVisibility();
        this.emit();
        return;
      }
      // Entire floor has 0 reserve patrols AND 0 unalerted room foes — camp is completely safe!
    }

    // Safe camp! Heal 1d3 HP (or 1d6+1 HP with Bakery Hearty Trail Rations!) without losing Delve Momentum!
    const hasHerbalist = this.hasPartyBackstoryPerk('camp_herbalist');
    for (const m of this.getLivingParty()) {
      const heal = (usingHearty ? rollDie(6) + 1 : rollDie(3)) + (hasHerbalist ? 1 : 0);
      const before = m.hp;
      m.hp = Math.min(m.maxHp, m.hp + heal);
      if (m.hp > before) {
        this.vfx.spawnHealCrosses(m.x, m.y);
        this.spawnFloat(m.x, m.y, `+${m.hp - before} HP`, usingHearty ? '#f0c451' : '#58c96b');
      }
    }
    sfx.play('heal');
    this.recomputeVisibility();
    const mealLabel = usingHearty ? `${rationCost} Hearty Rations` : `${rationCost} Rations`;
    const healLabel = usingHearty ? '+1d6+1 HP each (Bakery Fare!)' : '+1d3 HP each';
    this.addLog(
      hasSpikedProtection
        ? `Spiked doors hold fast! Camped safely (-${mealLabel}, -10T Light): healed ${healLabel}. Streak preserved!`
        : `Made a quiet Field Camp (-${mealLabel}, -10T Light): bound wounds (${healLabel}). Streak preserved!`,
      usingHearty ? 'gold' : 'good'
    );
    const campBanter = generateCampfireBanter(this.state.party, {
      weather: this.getWeather(),
      dungeonName: dungeonForCamp?.name,
      lastFallenName: this.state.fallen[0]?.name,
      isCamp: true,
    });
    if (campBanter) this.addLog(campBanter, 'normal');
    this.emit();
  }

  public lightFreshTorch(): void {
    if (this.state.supplies.torches <= 0) {
      this.addLog('No spare torches left!', 'danger');
      this.emit();
      return;
    }
    this.state.supplies.torches -= 1;
    this.state.supplies.torchTurnsLeft = 60;
    this.addLog('Lit a fresh torch (60 turns of warm light).', 'gold');
    this.recomputeVisibility();
    this.emit();
  }

  private advanceExplorationTurn(floor: DungeonFloor): void {
    // Sunlit Floor 0 Staging Clearing has no torch burn, poison ticks, or wandering monsters!
    if (floor.isExteriorClearing) {
      return;
    }
    const enc = computePartyEncumbrance(this.state);
    const turnStep = enc.torchMult; // Overloaded trudging burns 2x torch fuel & clock!

    // 0. Classic B/X Unattended Cart Watch (while delving underground beneath an overland entrance)
    this.tickParkedCartWatch(floor);

    // 1. Torch & magical Light spell fuel (Open-Sky sunlit floors burn 0 torch fuel!)
    const isSunlit = this.isFloorSunlit(floor);
    if ((this.state.supplies.lightSpellTurns ?? 0) > 0) {
      this.state.supplies.lightSpellTurns = Math.max(0, (this.state.supplies.lightSpellTurns ?? 0) - turnStep);
    }
    if (!isSunlit && this.state.supplies.torchTurnsLeft > 0) {
      const prevTorch = this.state.supplies.torchTurnsLeft;
      this.state.supplies.torchTurnsLeft = Math.max(0, prevTorch - turnStep);
      if (prevTorch > 10 && this.state.supplies.torchTurnsLeft <= 10 && this.state.supplies.torchTurnsLeft > 0) {
        this.triggerOnboardingTip('first_low_torch');
        this.addLog('Your torch sputters low (10 turns remaining)!', 'warn');
      } else if (this.state.supplies.torchTurnsLeft === 0) {
        if (this.state.supplies.torches > 0) {
          this.state.supplies.torches -= 1;
          this.state.supplies.torchTurnsLeft = 60;
          this.addLog('Torch burned out — lit a fresh torch from supplies.', 'warn');
        } else {
          this.addLog(
            'PITCH DARKNESS! Your last torch dies (-4 ATK, -2 AC, cannot Search or read clues) — light a torch or cast Light!',
            'danger'
          );
        }
      }
    }

    // 2. Poison & Disease ticks + exploration status decay
    const prevClock = floor.turnClock ?? 0;
    floor.turnClock = prevClock + turnStep;
    for (const m of this.getLivingParty()) {
      if ((m.silencedRounds ?? 0) > 0) m.silencedRounds = Math.max(0, (m.silencedRounds ?? 0) - 1);
      if ((m.stenchedRounds ?? 0) > 0) m.stenchedRounds = Math.max(0, (m.stenchedRounds ?? 0) - 1);
      if ((m.laughingRounds ?? 0) > 0) m.laughingRounds = Math.max(0, (m.laughingRounds ?? 0) - 1);
      if ((m.snaredRounds ?? 0) > 0) m.snaredRounds = Math.max(0, (m.snaredRounds ?? 0) - 1);
      if ((m.diminishedRounds ?? 0) > 0) m.diminishedRounds = Math.max(0, (m.diminishedRounds ?? 0) - 1);
      if ((m.blindedRounds ?? 0) > 0) m.blindedRounds = Math.max(0, (m.blindedRounds ?? 0) - 1);
    }
    if (Math.floor(floor.turnClock / 6) > Math.floor(prevClock / 6)) {
      for (const m of this.getLivingParty()) {
        if (!m.poisoned) continue;
        this.spawnFloat(m.x, m.y, 'POISON -1', '#6be04c');
        this.addLog(`${m.name} suffers 1 poison damage!`, 'danger');
        this.damagePartyMember(m, 1, 'Venomous Poison');
      }
    }
    if (Math.floor(floor.turnClock / 14) > Math.floor(prevClock / 14)) {
      for (const m of this.getLivingParty()) {
        if (!m.diseased) continue;
        this.spawnFloat(m.x, m.y, 'FEVER -1', '#8fff6b');
        this.addLog(`${m.name} shivers with rat-bite fever (-1 HP; cure with Antidote or at the Chapel)!`, 'warn');
        this.damagePartyMember(m, 1, 'Sewer Fever');
      }
    }

    // 3. Classic B/X Wandering Monster Check (every 15 turns: 1-in-6 normally, 2-in-6 when Overloaded!)
    if (floor.turnClock >= 15) {
      floor.turnClock = 0;
      const roll = rollDie(6);
      const triggerMax = enc.tier === 'overloaded' ? 2 : 1;
      if (roll <= triggerMax) {
        if (enc.tier === 'overloaded') {
          this.addLog('Clanking overloaded sacks echo down the corridor — monsters draw near!', 'danger');
        }
        this.spawnWanderingPatrol(floor);
      }
    }

    // 4. Heavy Plate Armor clank noise (suppressed by Silent Step relics like Boots of Elvenkind!)
    const leader = this.getLeader();
    if (
      leader &&
      !this.hasPartyTrait('silent_step') &&
      this.getLivingHeroes().some((h) => h.armorId === 'plate') &&
      rollDie(12) === 1
    ) {
      this.emitDungeonNoise(floor, leader.x, leader.y, 5, true);
    }

    // 5. Living Dungeon Ecology: incited raids & rival faction infighting!
    this.tickDungeonEcology(floor);

    // 6. Collapsing Cavern Escape Hazard (Floor 4 after slaying the Blue-Robed Warlock!)
    if (floor.scriptState?.collapseActive) {
      floor.scriptState.collapseTurns = (floor.scriptState.collapseTurns ?? 0) + 1;
      if (floor.scriptState.collapseTurns % 2 === 0) {
        const target = this.getLeader();
        if (target && target.alive) {
          const save = this.rollSavingThrow(target, 'breath');
          const dmg = save.passed ? Math.max(1, Math.floor(rollDie(6) / 2)) : rollDie(6);
          this.vfx.triggerShake(7, 260);
          sfx.play('trap');
          this.spawnFloat(target.x, target.y, `RUBBLE -${dmg}`, '#ff7b29');
          this.addLog(
            `THE PIT COLLAPSES! Falling stone strikes ${target.name} (-${dmg} HP) — race to the Sunlit Escape Shaft (<) at Area 4-1!`,
            'danger'
          );
          this.damagePartyMember(target, dmg, 'Collapsing Pit Cave-In');
        }
      }
    }
  }

  /** Classic B/X Risk: Loaded Expedition Carts left unguarded outside a dungeon risk bandit raids! */
  private tickParkedCartWatch(floor: DungeonFloor): void {
    const dungeon = getCurrentDungeon(this.state);
    const cart = this.state.cart;
    if (!dungeon || !DUNGEON_HEXES[dungeon.id] || !cart || !cart.attached || floor.depth < 1) return;
    const totalGp = cart.haulGp + cart.goldGp;
    const hasLoot = totalGp > 0 || cart.items.length > 0;
    if (!hasLoot) return;

    const guard = this.getCartGuard();
    if (guard) {
      cart.unguardedTurns = 0;
      if (rollDie(60) === 1 && !cart.lastRaidNotice) {
        cart.lastRaidNotice = `${guard.name} chased off goblin scavengers lurking around your ${CART_TIER_META[cart.tier].shortName} — every coin is safe!`;
      }
      return;
    }

    cart.unguardedTurns = (cart.unguardedTurns ?? 0) + 1;
    if (cart.unguardedTurns < 20) return;
    cart.unguardedTurns = 0;

    const isWagon = CART_TIER_META[cart.tier].lockboxProtection;
    const raidChance = isWagon ? 0.05 : 0.18;
    if (Math.random() >= raidChance) return;

    if (totalGp > 0) {
      const pct = isWagon ? 0.05 + Math.random() * 0.07 : 0.15 + Math.random() * 0.15;
      const maxLoss = isWagon ? 120 : 600;
      const stolen = Math.min(totalGp, Math.max(12, Math.min(maxLoss, Math.round(totalGp * pct))));
      let rem = stolen;
      const fromHaul = Math.min(cart.haulGp, rem);
      cart.haulGp -= fromHaul;
      rem -= fromHaul;
      if (rem > 0) {
        cart.goldGp = Math.max(0, cart.goldGp - rem);
      }
      cart.lastRaidNotice = isWagon
        ? `CART RAID ATTEMPT! Scavengers pried at your unguarded Ironbound Wagon — the iron lockbox held mostly firm, limiting the loss to ${stolen} GP. Assign a Hireling or Warhound to guard it!`
        : `UNGUARDED CART RAIDED! Bandits rifled your unguarded Mule Cart outside the entrance and made off with ${stolen} GP! Assign a Hireling or Warhound to guard the cart while delving!`;
      this.addLog(
        isWagon
          ? 'Far above, a faint metallic clatter echoes down the entry shaft near your unguarded wagon...'
          : 'Distant shouts echo down the entry shaft — someone may be rifling your unguarded Mule Cart outside!',
        'warn'
      );
    } else if (cart.items.length > 0) {
      const nonQuestIdx = cart.items.findIndex((i) => !i.questId);
      if (nonQuestIdx !== -1 && !isWagon) {
        const [stolenItem] = cart.items.splice(nonQuestIdx, 1);
        const stolenName = stolenItem.identified ? stolenItem.name : (stolenItem.unidentifiedName ?? 'Mysterious Relic');
        cart.lastRaidNotice = `UNGUARDED CART RAIDED! Goblin scavengers looted ${stolenName} from your unguarded Mule Cart outside! Assign a Guard next delve!`;
        this.addLog(
          'Distant footsteps echo near the dungeon entrance — your unguarded Mule Cart may have been pilfered!',
          'warn'
        );
      }
    }
  }

  private emitDungeonNoise(
    floor: DungeonFloor,
    nx: number,
    ny: number,
    radius: number,
    quietNote = false,
    mobilizePatrol = false
  ): void {
    const listeners = floor.monsters
      .filter((m) => {
        if (!m.alive || m.asleep || m.fleeing) return false;
        if (m.disposition === 'truce' || m.disposition === 'surrendered') return false;
        const d = Math.hypot(m.x - nx, m.y - ny);
        return d > 1.5 && d <= radius;
      })
      .sort((a, b) => Math.hypot(a.x - nx, a.y - ny) - Math.hypot(b.x - nx, b.y - ny));

    const maxDraw = mobilizePatrol ? 4 : 2;
    let movedCount = 0;
    for (const m of listeners) {
      if (movedCount >= maxDraw) break;
      if (mobilizePatrol) {
        m.patrolTarget = { x: nx, y: ny };
      }
      if (this.stepMonsterToward(floor, m, nx, ny, true)) {
        movedCount += 1;
      }
    }
    if (movedCount > 0 && !quietNote) {
      this.addLog(
        mobilizePatrol
          ? `LOUD CRASH! ${movedCount} nearby dungeon denizen(s) hear the commotion and march toward the sound!`
          : 'Noise echoes down the stone halls — footsteps shift in nearby chambers!',
        mobilizePatrol ? 'danger' : 'warn'
      );
    }
    if (mobilizePatrol && !this.state.combat.active && rollDie(6) === 1) {
      const drawn = this.mobilizeUnalertedRoomPatrol(floor, nx, ny, false);
      if (drawn.length > 0) {
        sfx.play('alarm');
        this.addLog(
          `WANDERING PATROL DRAWN! The loud smashing alerts a roving pack (${drawn.length} foe(s)) heading your way!`,
          'danger'
        );
      }
    }
  }

  private resolveMonsterVsMonsterAttack(
    floor: DungeonFloor,
    attacker: MonsterEntity,
    defender: MonsterEntity
  ): void {
    if (!attacker.alive || !defender.alive) return;
    const d20 = rollDie(20);
    const hit = d20 === 20 || (d20 !== 1 && d20 + attacker.attackBonus >= defender.ac);
    const seen =
      this.visibility.visible.has(`${attacker.x},${attacker.y}`) ||
      this.visibility.visible.has(`${defender.x},${defender.y}`);

    if (seen) {
      this.vfx.addEntityBump(attacker.id, attacker.x, attacker.y, defender.x, defender.y, 5);
    }

    if (hit) {
      const dmg = Math.max(1, rollDie(attacker.damageSides));
      defender.hp -= dmg;
      defender.asleep = false;
      if (seen) {
        sfx.play('hit');
        this.spawnFloat(defender.x, defender.y, `CLASH -${dmg}`, '#ff9447');
        this.addLog(`FACTION CLASH! ${attacker.name} strikes ${defender.name} for ${dmg} dmg!`, 'gold');
      }
      if (defender.hp <= 0) {
        defender.hp = 0;
        defender.alive = false;
        if (seen) {
          this.spawnFloat(defender.x, defender.y, 'SLAIN!', '#ff5c5c');
          this.addLog(`${defender.name} is cut down by ${attacker.name}!`, 'gold');
          if (defender.boss || Boolean(defender.bossId)) {
            this.triggerBossDeathSpectacle(defender, false, `Felled by ${attacker.name}`);
          }
        }
        // Clear incited target if it was this slain rival
        for (const other of floor.monsters) {
          if (other.incitedTarget && other.incitedTarget.x === defender.x && other.incitedTarget.y === defender.y) {
            other.incitedTarget = undefined;
          }
        }
      }
    }
  }

  private tickDungeonEcology(floor: DungeonFloor): void {
    const actedIds = new Set<string>();

    // 0. Out of combat, fleeing monsters keep running for exits (during combat, runMonsterPhase drives them at 3 steps/round)!
    if (!this.state.combat.active) {
      for (const m of floor.monsters) {
        if (!m.alive || !m.fleeing) continue;
        actedIds.add(m.id);
        this.advanceFleeingMonster(floor, m, 2);
      }
    }

    // 1. Live rival faction spotting & infighting (e.g. Goblinoids vs Undead / Vermin!)
    for (const a of floor.monsters) {
      if (!a.alive || a.asleep || a.fleeing || actedIds.has(a.id)) continue;
      const facA = this.getMonsterFaction(a);

      let nearestRival: MonsterEntity | null = null;
      let bestDist = Infinity;
      for (const b of floor.monsters) {
        if (!b.alive || b.id === a.id) continue;
        if (!areFactionsRival(facA, this.getMonsterFaction(b))) continue;
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (dist <= 6.5 && dist < bestDist && hasLineOfSight(floor, a.x, a.y, b.x, b.y)) {
          bestDist = dist;
          nearestRival = b;
        }
      }

      if (nearestRival) {
        actedIds.add(a.id);
        const manhattan = Math.abs(nearestRival.x - a.x) + Math.abs(nearestRival.y - a.y);
        if (manhattan === 1) {
          this.resolveMonsterVsMonsterAttack(floor, a, nearestRival);
        } else if (a.range > 1 && bestDist <= a.range) {
          this.resolveMonsterVsMonsterAttack(floor, a, nearestRival);
        } else {
          this.stepMonsterToward(floor, a, nearestRival.x, nearestRival.y, true);
          if (Math.abs(nearestRival.x - a.x) + Math.abs(nearestRival.y - a.y) === 1 && a.alive) {
            this.resolveMonsterVsMonsterAttack(floor, a, nearestRival);
          }
        }
        continue;
      }

      // 2. Incited Truce allies march toward their targeted rival faction!
      if (a.incitedTarget) {
        actedIds.add(a.id);
        const dist = Math.abs(a.incitedTarget.x - a.x) + Math.abs(a.incitedTarget.y - a.y);
        if (dist <= 1) {
          a.incitedTarget = undefined;
        } else {
          this.stepMonsterToward(floor, a, a.incitedTarget.x, a.incitedTarget.y, true);
        }
        continue;
      }

      // 3. Mobilized wandering/room patrols & alarmed reinforcements march through unlocked doors!
      if (a.patrolTarget && a.disposition !== 'truce' && a.disposition !== 'surrendered') {
        actedIds.add(a.id);
        const dist = Math.abs(a.patrolTarget.x - a.x) + Math.abs(a.patrolTarget.y - a.y);
        if (dist <= 2 || this.visibility.visible.has(`${a.x},${a.y}`)) {
          a.patrolTarget = undefined;
        } else {
          this.stepMonsterToward(floor, a, a.patrolTarget.x, a.patrolTarget.y, true);
        }
      }
    }
  }

  private spawnWanderingGroupNear(
    floor: DungeonFloor,
    group: WanderingGroupEntry,
    cx: number,
    cy: number,
    namePrefix = 'Wandering'
  ): MonsterEntity[] {
    const rng = new SeededRng(hashSeed(floor.seed, `wgrp:${Date.now()}:${cx}:${cy}:${floor.monsters.length}`));
    const offsets: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ];
    const spawned: MonsterEntity[] = [];
    for (const entry of group.members) {
      for (let i = 0; i < entry.count; i++) {
        const spot = offsets
          .map(([dx, dy]) => ({ x: cx + dx, y: cy + dy }))
          .find(
            (pt) =>
              floor.tiles[pt.y]?.[pt.x] === 'floor' &&
              !this.getLivingParty().some((p) => p.x === pt.x && p.y === pt.y) &&
              !floor.monsters.some((m) => m.alive && m.x === pt.x && m.y === pt.y)
          );
        if (!spot) break;
        const mon = spawnMonster(entry.kind, spot.x, spot.y, rng);
        mon.name = `${namePrefix} ${mon.name}`;
        floor.monsters.push(mon);
        spawned.push(mon);
      }
    }
    return spawned;
  }

  private mobilizeUnalertedRoomPatrol(
    floor: DungeonFloor,
    targetX: number,
    targetY: number,
    silent = false
  ): MonsterEntity[] {
    // Pick a seed unalerted non-boss hostile monster 6-18 tiles away and mobilize up to 3 room-mates!
    const candidates = floor.monsters
      .filter((m) => {
        if (!m.alive || m.asleep || m.fleeing || m.boss || m.bossId || m.alerted) return false;
        if (m.kind === 'sirenflower' || m.kind === 'shrieker' || m.kind === 'archer_bush' || m.kind === 'vampire_rose') return false;
        if (m.disposition === 'truce' || m.disposition === 'surrendered') return false;
        if (this.visibility.visible.has(`${m.x},${m.y}`)) return false;
        const d = Math.hypot(m.x - targetX, m.y - targetY);
        return d >= 6 && d <= 18;
      })
      .sort((a, b) => Math.hypot(a.x - targetX, a.y - targetY) - Math.hypot(b.x - targetX, b.y - targetY));

    const anchor = candidates[0];
    if (!anchor) return [];
    const anchorFac = this.getMonsterFaction(anchor);
    const squad = floor.monsters
      .filter((m) => {
        if (!m.alive || m.asleep || m.fleeing || m.boss || m.bossId) return false;
        if (m.disposition === 'truce' || m.disposition === 'surrendered') return false;
        if (this.getMonsterFaction(m) !== anchorFac) return false;
        return Math.hypot(m.x - anchor.x, m.y - anchor.y) <= 3.5;
      })
      .slice(0, 3);

    for (const m of squad) {
      m.patrolTarget = { x: targetX, y: targetY };
      this.stepMonsterToward(floor, m, targetX, targetY, true);
    }
    if (squad.length > 0 && !silent) {
      this.addLog(
        `Doors creak deeper on this floor — ${squad.length > 1 ? `a band of ${squad.length} inhabitants` : anchor.name} leaves its chamber to patrol the halls!`,
        'warn'
      );
    }
    return squad;
  }

  private spawnWanderingPatrol(floor: DungeonFloor): void {
    const leader = this.getLeader();
    if (!leader) return;
    const dungeon = getCurrentDungeon(this.state);
    if (dungeon && !floor.wanderingPool) {
      const init = rollInitialWanderingPool(floor, dungeon.theme, dungeon.seed);
      floor.wanderingPool = init.pool;
      floor.wanderingPoolMax = init.max;
    }

    // 1. Draw from this floor's finite predetermined wandering reserve!
    if (floor.wanderingPool && floor.wanderingPool.length > 0) {
      const candidates: Array<{ x: number; y: number }> = [];
      for (let y = 1; y < floor.height - 1; y++) {
        for (let x = 1; x < floor.width - 1; x++) {
          if (floor.tiles[y][x] !== 'floor') continue;
          const dist = Math.hypot(x - leader.x, y - leader.y);
          if (dist < 6 || dist > 10) continue;
          if (this.visibility.visible.has(`${x},${y}`)) continue;
          if (floor.monsters.some((m) => m.alive && m.x === x && m.y === y)) continue;
          candidates.push({ x, y });
        }
      }
      if (candidates.length === 0) return;

      const group = floor.wanderingPool.shift()!;
      const spot = candidates[Math.floor(Math.random() * candidates.length)];
      const spawned = this.spawnWanderingGroupNear(floor, group, spot.x, spot.y, 'Wandering');
      for (const m of spawned) {
        m.patrolTarget = { x: leader.x, y: leader.y };
      }
      const left = floor.wanderingPool.length;
      this.addLog(
        `Distant footsteps echo down the corridor — a wandering patrol (${group.label}) stalks this floor!${left === 0 ? ' (Last reserve patrol on this level!)' : ''}`,
        'warn'
      );
      return;
    }

    // 2. Reserve exhausted — mobilize an unalerted room group on this floor if any remain!
    const mobilized = this.mobilizeUnalertedRoomPatrol(floor, leader.x, leader.y, false);
    if (mobilized.length === 0 && rollDie(3) === 1) {
      this.addLog('The corridors are eerily still — no wandering patrols remain on this floor.', 'normal');
    }
  }

  // ---------------------------------------------------------------------------
  // Seamless Tactical Grid Combat
  // ---------------------------------------------------------------------------

  private resetCombatState(): void {
    const floor = getCurrentFloor(this.state);
    if (floor) {
      for (const m of floor.monsters) {
        if (!m.alive || !this.visibility.visible.has(`${m.x},${m.y}`)) {
          m.alerted = false;
        }
      }
    }
    for (const p of this.state.party) {
      p.shieldBuffRounds = 0;
      p.protEvilRounds = 0;
      p.blessCombatRounds = 0;
      p.hasteRounds = 0;
      p.protNormalMissilesRounds = 0;
      p.strikingRounds = 0;
      p.fearWardRounds = 0;
      p.guarding = false;
      p.chargeAcPenalty = false;
    }
    this.endedTurnUndoStack = [];
    this.awaitingRoundEndConfirm = false;
    this.state.combat = {
      active: false,
      round: 0,
      partyInitiative: 0,
      monsterInitiative: 0,
      phase: 'party',
      activeMemberId: null,
      actionMode: 'move_or_attack',
      firstMonsterKilledThisCombat: false,
      initialMonsterCount: 0,
    };
  }

  private hasWalkablePathToParty(floor: DungeonFloor, monster: MonsterEntity, maxDist = 12): boolean {
    const living = this.getLivingParty();
    if (living.length === 0) return false;
    const partySet = new Set(living.map((p) => `${p.x},${p.y}`));
    const visited = new Set<string>([`${monster.x},${monster.y}`]);
    const queue: Array<{ x: number; y: number; dist: number }> = [
      { x: monster.x, y: monster.y, dist: 0 },
    ];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.dist >= maxDist) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (partySet.has(key)) return true;
        if (visited.has(key)) continue;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile || !isWalkableTile(tile)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny, dist: curr.dist + 1 });
      }
    }
    return false;
  }

  private getMonsterFaction(m: MonsterEntity): NonNullable<MonsterEntity['faction']> {
    return m.faction ?? getDefaultFactionForKind(m.kind);
  }

  private getSameFactionRoomGroup(floor: DungeonFloor, anchor: MonsterEntity): MonsterEntity[] {
    const fac = this.getMonsterFaction(anchor);
    const room = floor.rooms.find(
      (r) => anchor.x >= r.x && anchor.x < r.x + r.w && anchor.y >= r.y && anchor.y < r.y + r.h
    );
    return floor.monsters.filter((o) => {
      if (!o.alive || o.fleeing) return false;
      if (this.getMonsterFaction(o) !== fac) return false;
      const inRoom =
        room !== undefined &&
        o.x >= room.x &&
        o.x < room.x + room.w &&
        o.y >= room.y &&
        o.y < room.y + room.h;
      return inRoom || Math.hypot(o.x - anchor.x, o.y - anchor.y) <= 6.5;
    });
  }

  private breakTruceWithGroup(
    floor: DungeonFloor,
    target: MonsterEntity,
    floatTag = 'BETRAYAL!'
  ): number {
    const group = this.getSameFactionRoomGroup(floor, target);
    const allTargets = group.some((g) => g.id === target.id) ? group : [target, ...group];
    let flipped = 0;
    for (const ally of allTargets) {
      if (ally.disposition === 'truce' || ally.disposition === 'wary' || ally.disposition === 'surrendered') {
        flipped += 1;
        this.spawnFloat(ally.x, ally.y, floatTag, '#ff5c5c');
      }
      ally.disposition = 'hostile';
      ally.reactionRolled = true;
      ally.alerted = true;
      ally.incitedTarget = undefined;
    }
    return flipped;
  }

  public getParleyCandidate(): {
    leader: MonsterEntity;
    group: MonsterEntity[];
    bribeGp: number;
    rationCost: number;
    hasRivalsOnFloor: boolean;
  } | null {
    if (this.state.combat.active || this.state.world.currentLocation.kind !== 'dungeon') return null;
    const floor = getCurrentFloor(this.state);
    const partyLeader = this.getLeader();
    if (!floor || !partyLeader) return null;

    const candidates = floor.monsters
      .filter(
        (m) =>
          m.alive &&
          !m.fleeing &&
          !m.asleep &&
          (m.disposition === 'wary' || m.disposition === 'surrendered') &&
          this.visibility.visible.has(`${m.x},${m.y}`)
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - partyLeader.x, a.y - partyLeader.y) -
          Math.hypot(b.x - partyLeader.x, b.y - partyLeader.y)
      );

    if (candidates.length === 0) return null;
    const namedLeader = candidates.find((c) => Boolean(c.dialogueNpcId));
    const leader = namedLeader ?? candidates[0];
    const group = this.getSameFactionRoomGroup(floor, leader).filter(
      (m) => m.disposition === 'wary' || m.disposition === 'surrendered'
    );
    const fac = this.getMonsterFaction(leader);
    const baseBribe = fac === 'giant' ? 50 : 25;
    const bribeGp =
      leader.friendlyReaction || leader.disposition === 'surrendered'
        ? Math.floor(baseBribe / 2)
        : baseBribe;
    const rationCost = fac === 'giant' ? 2 : 1;
    const hasRivalsOnFloor = floor.monsters.some(
      (o) => o.alive && areFactionsRival(fac, this.getMonsterFaction(o))
    );

    return {
      leader,
      group: group.length > 0 ? group : [leader],
      bribeGp,
      rationCost,
      hasRivalsOnFloor,
    };
  }

  private revealSecretOrTrapTip(floor: DungeonFloor, anchor: { x: number; y: number }): string | null {
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        if ((floor.tiles[y][x] === 'door_secret' || floor.tiles[y][x] === 'door_secret_oneway') && Math.hypot(x - anchor.x, y - anchor.y) <= 14) {
          floor.tiles[y][x] = 'door_secret_open';
          floor.explored[y][x] = true;
          this.spawnFloat(x, y, 'SECRET!', '#62e5ff');
          return 'They point out a hidden secret passage nearby!';
        }
      }
    }
    const hiddenTrap = floor.traps.find(
      (t) => !t.detected && !t.triggered && !t.disarmed && Math.hypot(t.x - anchor.x, t.y - anchor.y) <= 14
    );
    if (hiddenTrap) {
      hiddenTrap.detected = true;
      floor.explored[hiddenTrap.y][hiddenTrap.x] = true;
      this.spawnFloat(hiddenTrap.x, hiddenTrap.y, 'TRAP!', '#ffd859');
      return 'They warn you of a concealed trap nearby and mark it on your map!';
    }
    return null;
  }

  private spendDungeonGold(amount: number): boolean {
    const avail = this.state.carriedGp + this.state.treasuryGp;
    if (avail < amount) return false;
    const fromCarried = Math.min(this.state.carriedGp, amount);
    this.state.carriedGp -= fromCarried;
    const rem = amount - fromCarried;
    if (rem > 0) this.state.treasuryGp -= rem;
    return true;
  }

  public parleyAction(
    action: 'bribe' | 'rations' | 'negotiate' | 'incite' | 'pickpocket' | 'attack'
  ): void {
    const cand = this.getParleyCandidate();
    const floor = getCurrentFloor(this.state);
    const partyLeader = this.getLeader();
    if (!cand || !floor || !partyLeader) return;

    const { leader, group, bribeGp, rationCost } = cand;
    const fac = this.getMonsterFaction(leader);

    if (action === 'pickpocket') {
      this.attemptPickPocket(leader);
      return;
    }

    if (action === 'attack') {
      this.engageMonster(leader);
      this.emit();
      return;
    }

    if ((partyLeader.silencedRounds ?? 0) > 0) {
      this.addLog(`SILENCED! ${partyLeader.name} cannot speak to parley (${partyLeader.silencedRounds} turn(s) remaining)!`, 'warn');
      this.emit();
      return;
    }

    if (action === 'bribe') {
      if (!this.spendDungeonGold(bribeGp)) {
        this.addLog(`Need ${bribeGp} GP (haul + purse) to bribe ${leader.name}'s band!`, 'warn');
        this.emit();
        return;
      }
      for (const m of group) {
        m.disposition = 'truce';
        m.alerted = false;
        this.spawnFloat(m.x, m.y, 'TRUCE!', '#62e5ff');
      }
      this.recordBestiaryParley(leader);
      sfx.play('quest');
      const tip = this.revealSecretOrTrapTip(floor, leader);
      this.addLog(
        `Paid ${bribeGp} GP to ${leader.name}'s ${getFactionLabel(fac)} band — safe passage granted!${tip ? ` ${tip}` : ''}`,
        'gold'
      );
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.emit();
      return;
    }

    if (action === 'rations') {
      if (this.state.supplies.rations < rationCost) {
        this.addLog(`Need ${rationCost} Iron Ration(s) to share with ${leader.name}'s band!`, 'warn');
        this.emit();
        return;
      }
      this.state.supplies.rations -= rationCost;
      for (const m of group) {
        m.disposition = 'truce';
        m.alerted = false;
        this.spawnFloat(m.x, m.y, 'FED · TRUCE', '#7dffb2');
      }
      this.recordBestiaryParley(leader);
      sfx.play('quest');
      this.addLog(
        `Shared ${rationCost} Iron Ration(s) with the hungry ${getFactionLabel(fac)}s — they wolf it down and grant safe passage!`,
        'good'
      );
      this.advanceExplorationTurn(floor);
      this.emit();
      return;
    }

    if (action === 'incite') {
      const cost = leader.disposition === 'surrendered' ? 0 : 20;
      if (cost > 0 && !this.spendDungeonGold(cost)) {
        this.addLog(`Need ${cost} GP to bribe ${leader.name}'s band into raiding their rivals!`, 'warn');
        this.emit();
        return;
      }
      const rivals = floor.monsters
        .filter((o) => o.alive && areFactionsRival(fac, this.getMonsterFaction(o)))
        .sort((a, b) => Math.hypot(a.x - leader.x, a.y - leader.y) - Math.hypot(b.x - leader.x, b.y - leader.y));
      if (rivals.length === 0) {
        this.addLog('No rival faction remains on this floor to incite against!', 'normal');
        this.emit();
        return;
      }
      const rival = rivals[0];
      for (const m of group) {
        m.disposition = 'truce';
        m.alerted = false;
        m.incitedTarget = { x: rival.x, y: rival.y };
        this.spawnFloat(m.x, m.y, 'RAID!', '#ffae38');
      }
      sfx.play('quest');
      this.addLog(
        `You incite ${leader.name}'s band${cost > 0 ? ` (${cost} GP)` : ''} against the nearby ${getFactionLabel(this.getMonsterFaction(rival))}s — they march off with blades bared!`,
        'gold'
      );
      this.advanceExplorationTurn(floor);
      this.emit();
      return;
    }

    // action === 'negotiate' (B/X CHA Parley!)
    if (leader.disposition === 'surrendered') {
      for (const m of group) {
        m.disposition = 'truce';
        m.alerted = false;
        this.spawnFloat(m.x, m.y, 'SPARED', '#7dffb2');
      }
      const tribute = 15;
      this.state.carriedGp += tribute;
      const tip = this.revealSecretOrTrapTip(floor, leader);
      sfx.play('quest');
      this.addLog(
        `You spare the surrendered ${leader.name} — they hand over ${tribute} GP tribute and swear a truce!${tip ? ` ${tip}` : ''}`,
        'gold'
      );
      this.emit();
      return;
    }

    const chaMod = abilityMod(partyLeader.abilities.cha);
    const bonus = chaMod + (leader.friendlyReaction ? 2 : 0);
    const roll = rollDice(2, 6);
    const total = roll + bonus;
    if (total >= 8) {
      for (const m of group) {
        m.disposition = 'truce';
        m.alerted = false;
        this.spawnFloat(m.x, m.y, 'TRUCE!', '#62e5ff');
      }
      this.recordBestiaryParley(leader);
      sfx.play('quest');
      const tip = this.revealSecretOrTrapTip(floor, leader);
      this.addLog(
        `${partyLeader.name} parleys shrewdly (2d6=${roll}${bonus >= 0 ? `+${bonus}` : bonus} vs 8) — ${leader.name}'s band agrees to a truce!${tip ? ` ${tip}` : ''}`,
        'gold'
      );
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.emit();
    } else if (total >= 6) {
      this.spawnFloat(leader.x, leader.y, 'UNMOVED', '#ffd859');
      this.addLog(
        `${partyLeader.name}'s words fall flat (roll ${total} vs 8) — ${leader.name} demands gold (${bribeGp} GP) or rations (${rationCost}) for passage.`,
        'warn'
      );
      this.advanceExplorationTurn(floor);
      this.emit();
    } else {
      this.addLog(
        `${partyLeader.name}'s parley backfires (roll ${total}) — ${leader.name}'s band roars and attacks!`,
        'danger'
      );
      this.engageMonster(leader);
      this.emit();
    }
  }

  public getNearbyTruceMonster(): MonsterEntity | null {
    if (this.state.combat.active || this.state.world.currentLocation.kind !== 'dungeon') return null;
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return null;
    return (
      floor.monsters
        .filter(
          (m) =>
            m.alive &&
            m.disposition === 'truce' &&
            Math.hypot(m.x - leader.x, m.y - leader.y) <= 2.5 &&
            this.visibility.visible.has(`${m.x},${m.y}`)
        )
        .sort((a, b) => Math.hypot(a.x - leader.x, a.y - leader.y) - Math.hypot(b.x - leader.x, b.y - leader.y))[0] ??
      null
    );
  }

  public breakTruceAndAttack(): void {
    const target = this.getNearbyTruceMonster();
    if (!target) return;
    this.engageMonster(target);
    this.emit();
  }

  private getEngagedMonsters(floor: DungeonFloor): MonsterEntity[] {
    return floor.monsters.filter((m) => {
      if (!m.alive || !m.alerted || m.fleeing) return false;
      if (m.disposition && m.disposition !== 'hostile') return false;
      const visible = this.visibility.visible.has(`${m.x},${m.y}`);
      // Don't lock combat for an asleep monster hidden in the dark!
      if (m.asleep && !visible) return false;
      // Require an actual walkable path within 12 tiles, OR ranged LOS (e.g. archer shooting through bars)
      // so melee monsters sealed behind a barred portcullis never softlock combat!
      if (this.hasWalkablePathToParty(floor, m, 12)) return true;
      return visible && m.range > 1;
    });
  }

  private engageMonster(target: MonsterEntity): void {
    if (!target.alive) return;
    const floor = getCurrentFloor(this.state);
    const wasTruce = target.disposition === 'truce';
    if (target.fleeing) {
      target.fleeing = false;
      target.turnedRounds = 0;
      this.spawnFloat(target.x, target.y, 'CORNERED!', '#ffae38');
      this.addLog(`${target.name} is cornered and turns to fight!`, 'warn');
    }
    if (floor) {
      const flipped = this.breakTruceWithGroup(floor, target, 'BETRAYAL!');
      if (wasTruce) {
        this.addLog(
          flipped > 1
            ? `You break the truce with ${target.name} — all ${flipped} members of their band turn hostile!`
            : `You break the truce and strike ${target.name}!`,
          'danger'
        );
      }
    } else {
      target.disposition = 'hostile';
      target.reactionRolled = true;
      target.alerted = true;
    }
    this.checkForCombatTrigger(target);
  }

  private checkForCombatTrigger(forcedTarget?: MonsterEntity): void {
    if (this.state.combat.active) return;
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const partyLeader = this.getLeader();

    const stealthedThief = this.getLivingHeroes().find((h) => h.heroClass === 'thief' && h.stealthed);
    const spotted = floor.monsters.filter((m) => {
      if (!m.alive || m.fleeing) return false;
      if (m.id === forcedTarget?.id) return true;
      if (!this.visibility.visible.has(`${m.x},${m.y}`)) return false;
      if (!(this.hasWalkablePathToParty(floor, m, 12) || m.range > 1)) return false;
      // Stealthed Thief scouting shrinks unaware monster detection range dramatically (2 tiles, or 3 for bosses/undead)!
      if (stealthedThief && !m.alerted && partyLeader) {
        const detectRange = m.boss || m.undead ? 3 : 2;
        if (Math.hypot(m.x - partyLeader.x, m.y - partyLeader.y) > detectRange) {
          return false;
        }
      }
      return true;
    });
    if (spotted.length === 0) return;

    for (const m of spotted) {
      if (m.id !== forcedTarget?.id && (m.disposition === 'truce' || m.disposition === 'surrendered')) {
        continue;
      }
      // B2 Area 54 Disguise: Wearing Chaos Cult Robes & Amulets lets you slip past Shrine Undead & Acolyte Guards!
      if (
        m.id !== forcedTarget?.id &&
        this.state.partyDisguise === 'chaos_cult' &&
        floor.blueprintId === 'caves_of_chaos_f4' &&
        !m.boss &&
        (m.undead || m.kind === 'cultist_gray' || m.kind === 'cultist_crimson')
      ) {
        if (m.disposition !== 'truce') {
          m.reactionRolled = true;
          m.disposition = 'truce';
          m.alerted = false;
          this.spawnFloat(m.x, m.y, 'FOOLED!', '#b784ff');
          this.addLog(`Your stolen Chaos Robes & Amulets fool ${m.name} — they salute silently and let you pass!`, 'magic');
        }
        continue;
      }
      // B6 Room 3 Robing Chamber Disguise: Wearing Veiled Society Robes & Black Hoods lets you walk right past Society acolytes & Antonito's Meeting!
      if (
        m.id !== forcedTarget?.id &&
        this.state.partyDisguise === 'veiled_society' &&
        floor.blueprintId === 'b6_chambers_f3' &&
        m.bossId !== 'b6_cartha_radu' &&
        (m.kind === 'bandit' || m.kind === 'cultist_gray' || m.kind === 'cultist_crimson' || m.kind === 'cultist_yellow')
      ) {
        if (m.disposition !== 'truce') {
          m.reactionRolled = true;
          m.disposition = 'truce';
          m.alerted = false;
          this.spawnFloat(m.x, m.y, 'VEILED!', '#b784ff');
          this.addLog(`In your black hoods and crimson robes, ${m.name} takes you for fellow Veiled Society initiates and lets you pass!`, 'magic');
        }
        continue;
      }
      // B7 Siswa Temple Robes Disguise: Hooded brown robes fool charmed Siswa, Siswa Guards & the Great Temple's Bone Golem!
      if (
        m.id !== forcedTarget?.id &&
        this.state.partyDisguise === 'siswa_robes' &&
        (floor.blueprintId?.startsWith('b7_') ?? false) &&
        (m.kind === 'siswa' || m.kind === 'siswa_guard' || m.kind === 'bone_golem')
      ) {
        if (m.disposition !== 'truce') {
          m.reactionRolled = true;
          m.disposition = 'truce';
          m.alerted = false;
          this.spawnFloat(m.x, m.y, 'ROBED SISWA!', '#9ee6b8');
          this.addLog(
            m.kind === 'bone_golem'
              ? `Your brown Siswa Temple Robes pacify ${m.name} — the colossal clay-and-bone statue remains utterly still as you pass!`
              : `Under deep brown Siswa hoods, ${m.name} takes your band for fellow initiates and bows silently!`,
            'magic'
          );
        }
        continue;
      }
      // B7 Ring of Animal Control: pacifies Black Panthers, Giant Rats & woodland beasts!
      if (
        m.id !== forcedTarget?.id &&
        (m.kind === 'black_panther' || m.kind === 'giant_rat' || m.kind === 'mountain_lion') &&
        this.getLivingParty().some((h) => h.ringTrait === 'animal_control')
      ) {
        if (m.disposition !== 'truce') {
          m.reactionRolled = true;
          m.disposition = 'truce';
          m.alerted = false;
          this.spawnFloat(m.x, m.y, 'PACIFIED!', '#8fff6b');
          this.addLog(`Your Ring of Animal Control calms ${m.name} — it pads quietly aside and lets you pass!`, 'magic');
        }
        continue;
      }
      // B4 Room 7 Mask of Gorm: Giant Killer Bees recognize the Golden Mask of Gorm as friendly!
      if (
        m.id !== forcedTarget?.id &&
        m.kind === 'killer_bee' &&
        (this.state.partyDisguise === 'gorm_mask' ||
          this.state.pack.some((i) => i.namedId === 'b4_mask_gorm' || i.templateId === 'b4_mask_gorm'))
      ) {
        if (m.disposition !== 'truce') {
          m.reactionRolled = true;
          m.disposition = 'truce';
          m.alerted = false;
          this.spawnFloat(m.x, m.y, 'GORM MASK!', '#ffe07d');
          this.addLog(`Recognizing the Golden Mask of Gorm, ${m.name} buzzes peacefully past without attacking!`, 'good');
        }
        continue;
      }
      const fac = this.getMonsterFaction(m);
      const group = this.getSameFactionRoomGroup(floor, m);

      // Named intelligent monsters & bosses with dialogue trees halt to Parley on first sight!
      const namedSpeaker = group.find((g) => Boolean(g.dialogueNpcId)) ?? (m.dialogueNpcId ? m : null);
      if (m.id !== forcedTarget?.id && namedSpeaker && !namedSpeaker.reactionRolled && !m.asleep) {
        for (const g of group) {
          if (g.disposition === 'truce' || g.disposition === 'surrendered') continue;
          g.reactionRolled = true;
          g.disposition = 'wary';
          g.alerted = false;
        }
        namedSpeaker.reactionRolled = true;
        namedSpeaker.disposition = 'wary';
        namedSpeaker.alerted = false;
        this.spawnFloat(namedSpeaker.x, namedSpeaker.y, 'PARLEY!', '#ffd859');
        this.addLog(
          `${namedSpeaker.name} raises a hand and addresses your party — click "Talk to ${namedSpeaker.name}" to parley, or Attack!`,
          'gold'
        );
        continue;
      }

      // Classic 1981 B/X 2d6 Reaction Roll for intelligent non-boss inhabitants!
      if (
        m.id !== forcedTarget?.id &&
        !m.reactionRolled &&
        !m.boss &&
        !m.asleep &&
        isIntelligentFaction(fac)
      ) {
        const chaMod = partyLeader ? abilityMod(partyLeader.abilities.cha) : 0;
        const nobleBonus = this.hasPartyBackstoryPerk('parley_charm') ? 1 : 0;
        const raw = rollDice(2, 6);
        const total = raw + chaMod + nobleBonus;
        const modStr = `${chaMod >= 0 ? `+${chaMod}` : chaMod} CHA${nobleBonus > 0 ? '+1 Noble' : ''}`;
        if (total <= 5) {
          for (const g of group) {
            if (g.disposition === 'truce' || g.disposition === 'surrendered') continue;
            g.reactionRolled = true;
            g.disposition = 'hostile';
            g.alerted = true;
          }
          this.addLog(
            `Reaction (2d6=${raw}${modStr}): ${m.name}'s ${getFactionLabel(fac)} band snarls and attacks!`,
            'danger'
          );
        } else if (total <= 8) {
          for (const g of group) {
            if (g.disposition === 'truce' || g.disposition === 'surrendered') continue;
            g.reactionRolled = true;
            g.disposition = 'wary';
            g.alerted = false;
            this.spawnFloat(g.x, g.y, 'WARY?', '#ffd859');
          }
          this.addLog(
            `Reaction (2d6=${raw}${modStr}): ${m.name}'s band eyes you warily — Parley, Bribe, offer Rations, or Attack!`,
            'gold'
          );
        } else {
          for (const g of group) {
            if (g.disposition === 'truce' || g.disposition === 'surrendered') continue;
            g.reactionRolled = true;
            g.disposition = 'wary';
            g.friendlyReaction = true;
            g.alerted = false;
            this.spawnFloat(g.x, g.y, 'PARLEY!', '#62e5ff');
          }
          this.addLog(
            `Reaction (2d6=${raw}${modStr}): ${m.name}'s band lowers weapons and hails you — open to Parley (50% bribe discount)!`,
            'gold'
          );
        }
        continue;
      }

      if (m.disposition === 'wary' && m.id !== forcedTarget?.id) continue;

      for (const g of group) {
        if (g.disposition === 'truce' || g.disposition === 'surrendered') continue;
        g.disposition = 'hostile';
        g.reactionRolled = true;
        g.alerted = true;
      }
    }

    const engaged = this.getEngagedMonsters(floor);
    if (engaged.length === 0) return;

    this.state.combat.active = true;
    this.triggerOnboardingTip('first_combat');
    this.state.combat.round = 0;
    this.state.combat.firstMonsterKilledThisCombat = false;
    this.state.combat.initialMonsterCount = engaged.length;

    // Initialize tactical facing for all combatants toward nearest opponent!
    const livingNow = this.getLivingParty();
    for (const h of livingNow) {
      let near = engaged[0];
      let bd = Infinity;
      for (const em of engaged) {
        const d = Math.abs(em.x - h.x) + Math.abs(em.y - h.y);
        if (d < bd) {
          bd = d;
          near = em;
        }
      }
      if (near) h.facing = this.computeFacing(h.x, h.y, near.x, near.y, h.facing);
    }
    for (const em of engaged) {
      let near = livingNow[0];
      let bd = Infinity;
      for (const h of livingNow) {
        const d = Math.abs(h.x - em.x) + Math.abs(h.y - em.y);
        if (d < bd) {
          bd = d;
          near = h;
        }
      }
      if (near) em.facing = this.computeFacing(em.x, em.y, near.x, near.y, em.facing);
    }

    // B2 Area 7b: Sleeper Traitor Companion Betrayal inside the Caves of Chaos!
    this.checkTraitorBetrayal(floor);

    const names = [...new Set(engaged.map((m) => m.name))].slice(0, 3).join(', ');
    this.addLog(`COMBAT! Encountered ${engaged.length} hostile(s) (${names})!`, 'danger');
    this.startCombatRound();
  }

  private startCombatRound(): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    this.state.combat.round += 1;
    this.endedTurnUndoStack = [];
    this.awaitingRoundEndConfirm = false;

    // Combat rounds burn 1 turn of active torchlight / Light spell on underground floors!
    if (!this.isFloorSunlit(floor)) {
      if ((this.state.supplies.lightSpellTurns ?? 0) > 0) {
        this.state.supplies.lightSpellTurns = Math.max(0, (this.state.supplies.lightSpellTurns ?? 0) - 1);
      }
      if (this.state.supplies.torchTurnsLeft > 0) {
        const prevT = this.state.supplies.torchTurnsLeft;
        this.state.supplies.torchTurnsLeft = Math.max(0, prevT - 1);
        if (prevT > 10 && this.state.supplies.torchTurnsLeft <= 10 && this.state.supplies.torchTurnsLeft > 0) {
          this.addLog('Your torch sputters low mid-battle (10 turns remaining)!', 'warn');
        } else if (this.state.supplies.torchTurnsLeft === 0) {
          if (this.state.supplies.torches > 0) {
            this.state.supplies.torches -= 1;
            this.state.supplies.torchTurnsLeft = 60;
            this.addLog('Your torch burns out mid-fight — struck a fresh torch from supplies!', 'warn');
          } else {
            this.addLog(
              'PITCH DARKNESS! Your last torch dies mid-combat (-4 ATK, -2 AC, -2 Init)!',
              'danger'
            );
          }
          this.recomputeVisibility();
        }
      }
    }
    const enc = computePartyEncumbrance(this.state);
    const leader = this.getLeader();
    const thiefPointBonus =
      this.state.combat.round === 1 && leader?.heroClass === 'thief' ? 1 : 0;
    const silentBonus =
      this.state.combat.round === 1 && this.hasPartyTrait('silent_step') ? 1 : 0;
    const inDark = this.isPartyInDarkness();
    const darkInitPenalty = inDark ? 2 : 0;
    const rawPInit = rollDie(6);
    const pInit = Math.max(
      1,
      Math.min(6, rawPInit + thiefPointBonus + silentBonus - enc.initPenalty - darkInitPenalty)
    );
    const mInit = rollDie(6);
    this.state.combat.partyInitiative = pInit;
    this.state.combat.monsterInitiative = mInit;
    if (inDark) {
      this.addLog(
        'PITCH DARKNESS! Fighting blind (-4 ATK, -2 AC, -2 Initiative, no ranged attacks)! Light a torch [T] or cast Light!',
        'danger'
      );
    }
    if (thiefPointBonus > 0 && leader) {
      this.addLog(
        `Point Scout! ${leader.name} leads the march and grants +1 Round 1 Party Initiative (${rawPInit}+1 -> ${Math.min(6, rawPInit + 1)})!`,
        'gold'
      );
    }
    if (enc.tier === 'overloaded') {
      this.addLog(
        `OVERLOADED (${enc.loadCn}/${enc.capacityCn} cn): -1 Party Initiative, -2 MV, -1 AC!`,
        'danger'
      );
    }
    if (this.isPartyOutnumbered(floor)) {
      this.addLog(
        'OUTNUMBERED! The hostile pack surges forward boldly (+1 ATK, +2 Morale)!',
        'danger'
      );
    }

    for (const m of this.getLivingParty()) {
      const onQuickcrete = floor.tiles[m.y]?.[m.x] === 'quickcrete';
      const maxM = Math.max(1, getMemberMaxMoves(m, enc.movePenalty + (onQuickcrete ? 2 : 0)));
      m.maxMoves = maxM;
      m.guarding = false;
      m.chargeAcPenalty = false;
      if ((m.shieldBuffRounds ?? 0) > 0) {
        m.shieldBuffRounds = (m.shieldBuffRounds ?? 1) - 1;
      }
      if ((m.protEvilRounds ?? 0) > 0) {
        m.protEvilRounds = (m.protEvilRounds ?? 1) - 1;
      }
      if ((m.blessCombatRounds ?? 0) > 0) {
        m.blessCombatRounds = (m.blessCombatRounds ?? 1) - 1;
      }
      if ((m.hasteRounds ?? 0) > 0) {
        m.hasteRounds = (m.hasteRounds ?? 1) - 1;
        if (m.hasteRounds === 0) {
          this.addLog(`${m.name}'s Haste fades.`, 'normal');
        }
      }
      if ((m.protNormalMissilesRounds ?? 0) > 0) {
        m.protNormalMissilesRounds = (m.protNormalMissilesRounds ?? 1) - 1;
      }
      if ((m.strikingRounds ?? 0) > 0) {
        m.strikingRounds = (m.strikingRounds ?? 1) - 1;
      }
      if ((m.fearWardRounds ?? 0) > 0) {
        m.fearWardRounds = (m.fearWardRounds ?? 1) - 1;
      }
      if ((m.blindedRounds ?? 0) > 0) {
        m.blindedRounds = (m.blindedRounds ?? 1) - 1;
        if (m.blindedRounds === 0) {
          this.addLog(`${m.name}'s vision clears!`, 'good');
        }
      }
      if ((m.silencedRounds ?? 0) > 0) {
        m.silencedRounds = (m.silencedRounds ?? 1) - 1;
        if (m.silencedRounds === 0) {
          this.addLog(`${m.name}'s voice returns!`, 'good');
        }
      }
      if ((m.stenchedRounds ?? 0) > 0) {
        m.stenchedRounds = (m.stenchedRounds ?? 1) - 1;
        if (m.stenchedRounds === 0) {
          this.addLog(`${m.name} shakes off the nausea!`, 'good');
        }
      }
      if ((m.snaredRounds ?? 0) > 0) {
        m.snaredRounds = Math.max(0, (m.snaredRounds ?? 0) - 1);
      }
      if ((m.diminishedRounds ?? 0) > 0) {
        m.diminishedRounds = Math.max(0, (m.diminishedRounds ?? 0) - 1);
      }
      if (m.petrified) {
        m.movesRemaining = 0;
        m.hasMoved = true;
        m.hasActed = true;
        this.spawnFloat(m.x, m.y, 'PETRIFIED', '#b8c4d9');
        this.addLog(`${m.name} stands frozen as solid stone! (Use Potion of Stone to Flesh or return to Town Chapel!)`, 'danger');
      } else if ((m.laughingRounds ?? 0) > 0) {
        m.laughingRounds = (m.laughingRounds ?? 1) - 1;
        m.movesRemaining = 0;
        m.hasMoved = true;
        m.hasActed = true;
        this.spawnFloat(m.x, m.y, 'HAHAHA!', '#ffe07d');
        this.addLog(`${m.name} doubles over in helpless fits of laughter!`, 'warn');
      } else if ((m.paralyzedRounds ?? 0) > 0) {
        m.paralyzedRounds = (m.paralyzedRounds ?? 1) - 1;
        m.movesRemaining = 0;
        m.hasMoved = true;
        m.hasActed = true;
        this.spawnFloat(m.x, m.y, 'PARALYZED', '#c89bff');
      } else {
        m.movesRemaining = maxM;
        m.hasMoved = false;
        m.hasActed = false;
      }
    }

    if (this.isPartyWiped()) {
      this.resetCombatState();
      this.addLog('TOTAL PARTY WIPE! Every hero has fallen in the dark.', 'danger');
      this.emit();
      return;
    }

    if (pInit >= mInit) {
      this.state.combat.phase = 'party';
      this.addLog(`Round ${this.state.combat.round}: Party Initiative (${pInit} vs ${mInit})!`, 'good');
      if (!this.selectNextReadyPartyMember()) {
        this.state.combat.phase = 'monsters';
        this.scheduleMonsterPhase(false);
      }
    } else {
      this.state.combat.phase = 'monsters';
      this.state.combat.activeMemberId = null;
      this.addLog(`Round ${this.state.combat.round}: Monsters win Initiative (${mInit} vs ${pInit})!`, 'warn');
      this.scheduleMonsterPhase(true);
    }
  }

  public getRetreatPreview(): RetreatPreviewInfo {
    const enc = computePartyEncumbrance(this.state);
    const living = this.getLivingParty();
    const leader = this.getLeader();
    const floor = getCurrentFloor(this.state);
    const isWilderness =
      this.state.world.currentLocation.kind === 'dungeon' &&
      this.state.world.currentLocation.dungeonId === '__wilderness__';
    const onStairsUp = Boolean(
      !isWilderness &&
        floor &&
        leader &&
        leader.x === floor.stairsUp.x &&
        leader.y === floor.stairsUp.y
    );

    const engaged = floor ? this.getEngagedMonsters(floor) : [];
    const consciousHostiles = engaged.filter(
      (m) => m.alive && !m.asleep && !m.fleeing && (m.heldRounds ?? 0) <= 0
    );
    const allIncapacitated = consciousHostiles.length === 0;

    const adjacentList = consciousHostiles.filter((m) =>
      living.some((p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1)
    );
    const adjacentFoes = adjacentList.length;
    const adjacentFoeNames = adjacentList.map((m) => m.name);

    const basePct = enc.tier === 'light' ? 75 : enc.tier === 'heavy' ? 55 : 35;
    const hasBossPursuer = consciousHostiles.some((m) => Boolean(m.boss || m.bossId));
    const outnumbered = consciousHostiles.length >= living.length + 2;

    const stealthedHero = this.getLivingHeroes().find((h) => h.stealthed);
    const leaderScout = Boolean(
      leader?.heroClass === 'thief' || leader?.heroClass === 'halfling'
    );
    const scoutBonus = leaderScout || Boolean(stealthedHero);
    const scoutReason = leaderScout
      ? `${leader!.name} on point`
      : stealthedHero
        ? `${stealthedHero.name} stealthed`
        : null;

    let chancePct = 100;
    if (!allIncapacitated) {
      const raw =
        basePct -
        Math.min(40, adjacentFoes * 10) -
        (hasBossPursuer ? 15 : 0) -
        (outnumbered ? 10 : 0) +
        (scoutBonus ? 15 : 0);
      chancePct = Math.max(15, Math.min(90, raw));
    }

    const overloaded = enc.tier === 'overloaded';
    const totalRations =
      this.state.supplies.rations + (this.state.supplies.heartyRations ?? 0);
    const hasIntelligentPursuer = consciousHostiles.some((m) =>
      isIntelligentFaction(this.getMonsterFaction(m))
    );

    let dropKind: 'gold' | 'rations' | 'none' = 'none';
    let estDropGold = 0;
    let dropRationsMin = 0;
    let dropRationsMax = 0;
    if (!allIncapacitated) {
      if (hasIntelligentPursuer && this.state.carriedGp > 0) {
        dropKind = 'gold';
        estDropGold = Math.min(
          this.state.carriedGp,
          Math.max(15, Math.round(this.state.carriedGp * (overloaded ? 0.3 : 0.2)))
        );
      } else if (totalRations > 0) {
        dropKind = 'rations';
        dropRationsMin = 1;
        dropRationsMax = Math.min(totalRations, overloaded ? 4 : 3);
      } else if (this.state.carriedGp > 0) {
        dropKind = 'gold';
        estDropGold = Math.min(
          this.state.carriedGp,
          Math.max(10, Math.round(this.state.carriedGp * (overloaded ? 0.25 : 0.15)))
        );
      }
    }

    const torchBurn = !floor || isWilderness || this.isFloorSunlit(floor) ? 0 : 10;
    const curStreak = this.state.delveStreak ?? 0;
    const streakLost = curStreak > 0 ? curStreak : 0;
    const streakLabel = streakLost > 0 ? getDelveMomentum(streakLost).label : null;
    const hirelingMoraleHit = this.getLivingHirelings().some(
      (h) => h.hirelingRole !== 'warhound' && h.morale > 5
    );

    return {
      chancePct,
      basePct,
      encTier: enc.tier,
      allIncapacitated,
      adjacentFoes,
      adjacentFoeNames,
      hasBossPursuer,
      outnumbered,
      scoutBonus,
      scoutReason,
      dropKind,
      estDropGold,
      dropRationsMin,
      dropRationsMax,
      torchBurn,
      streakLost,
      streakLabel,
      hirelingMoraleHit,
      isWilderness,
      onStairsUp,
    };
  }

  private findRetreatFallbackTile(
    floor: DungeonFloor,
    leader: PartyMember,
    consciousHostiles: MonsterEntity[]
  ): { x: number; y: number; steps: number; reachedStairs: boolean } {
    const startX = leader.x;
    const startY = leader.y;
    const goalX = floor.stairsUp.x;
    const goalY = floor.stairsUp.y;
    if (startX === goalX && startY === goalY) {
      return { x: goalX, y: goalY, steps: 0, reachedStairs: true };
    }

    const hostileTiles = new Set(
      floor.monsters
        .filter((m) => m.alive && m.disposition !== 'truce' && m.disposition !== 'surrendered')
        .map((m) => `${m.x},${m.y}`)
    );

    const runBfs = (avoidMonsters: boolean): Array<{ x: number; y: number }> => {
      const startKey = `${startX},${startY}`;
      const goalKey = `${goalX},${goalY}`;
      const parent = new Map<string, string | null>([[startKey, null]]);
      const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
      let found = false;

      while (queue.length > 0) {
        const curr = queue.shift()!;
        if (curr.x === goalX && curr.y === goalY) {
          found = true;
          break;
        }
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = curr.x + dx;
          const ny = curr.y + dy;
          const key = `${nx},${ny}`;
          if (parent.has(key)) continue;
          if (!floor.explored[ny]?.[nx] && key !== goalKey) continue;
          const tile = floor.tiles[ny]?.[nx];
          if (!tile) continue;
          if (!isWalkableTile(tile) && tile !== 'door_closed') continue;
          if (avoidMonsters && hostileTiles.has(key) && key !== goalKey) continue;
          parent.set(key, `${curr.x},${curr.y}`);
          queue.push({ x: nx, y: ny });
        }
      }

      if (!found) return [];
      const path: Array<{ x: number; y: number }> = [];
      let curKey: string | null = goalKey;
      while (curKey && curKey !== startKey) {
        const [px, py] = curKey.split(',').map(Number);
        path.push({ x: px, y: py });
        curKey = parent.get(curKey) ?? null;
      }
      path.reverse();
      return path;
    };

    let path = runBfs(true);
    if (path.length === 0) {
      path = runBfs(false);
    }
    if (path.length === 0) {
      return { x: goalX, y: goalY, steps: 0, reachedStairs: true };
    }

    const breakDist = Math.max(6.5, this.getTorchLightRadius() + 1.2);
    const isValidLanding = (pt: { x: number; y: number }): boolean => {
      const tile = floor.tiles[pt.y]?.[pt.x];
      if (!tile || !isWalkableTile(tile)) return false;
      return !hostileTiles.has(`${pt.x},${pt.y}`);
    };
    const breaksContact = (pt: { x: number; y: number }): boolean =>
      consciousHostiles.every(
        (m) =>
          !hasLineOfSight(floor, pt.x, pt.y, m.x, m.y) ||
          Math.hypot(pt.x - m.x, pt.y - m.y) > breakDist
      );

    // Prefer falling back 6-8 tiles along the explored route toward stairsUp,
    // picking the earliest tile at >= 6 steps that breaks sight/contact with pursuers.
    const minIdx = Math.min(5, path.length - 1);
    for (let i = minIdx; i < path.length; i++) {
      const pt = path[i];
      if (isValidLanding(pt) && breaksContact(pt)) {
        return {
          x: pt.x,
          y: pt.y,
          steps: i + 1,
          reachedStairs: pt.x === goalX && pt.y === goalY,
        };
      }
    }

    // If the route stays open/in-sight, fall back ~8 tiles (or to stairsUp if closer)
    const fallbackIdx = Math.min(7, path.length - 1);
    for (let i = fallbackIdx; i < path.length; i++) {
      const pt = path[i];
      if (isValidLanding(pt)) {
        return {
          x: pt.x,
          y: pt.y,
          steps: i + 1,
          reachedStairs: pt.x === goalX && pt.y === goalY,
        };
      }
    }

    const last = path[path.length - 1];
    return {
      x: last.x,
      y: last.y,
      steps: path.length,
      reachedStairs: last.x === goalX && last.y === goalY,
    };
  }

  public attemptRetreat(): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    const preview = this.getRetreatPreview();
    const enc = computePartyEncumbrance(this.state);
    const engaged = this.getEngagedMonsters(floor);
    const consciousHostiles = engaged.filter(
      (m) => m.alive && !m.asleep && !m.fleeing && (m.heldRounds ?? 0) <= 0
    );

    // 1981 B/X Fleeing Rule: turning your back grants adjacent conscious foes a +2 ATK parting blow
    // that ignores Shield AC and cannot trigger Shield Splintering!
    for (const m of consciousHostiles) {
      const adj = this.getLivingParty().find(
        (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1
      );
      if (!adj) continue;
      const d20 = rollDie(20);
      const acNoShield = getMemberAc(adj, m.large, enc.acPenalty, true);
      const hadRaisedShield =
        adj.hasShield &&
        !WEAPONS[adj.weaponId]?.twoHanded &&
        !this.isMemberHoldingOffhandTorch(adj);
      if (d20 === 20 || (d20 !== 1 && d20 + m.attackBonus + 2 >= acNoShield)) {
        const dmg = rollDie(m.damageSides);
        this.damagePartyMember(adj, dmg, m.name, false, (finalDmg) => {
          this.spawnFloat(adj.x, adj.y, `PARTING -${finalDmg}`, '#ff5c5c');
          this.addLog(
            `${m.name} strikes fleeing ${adj.name} in the back (${d20}+${m.attackBonus}+2 vs AC ${acNoShield}${hadRaisedShield ? ', shield bypassed' : ''}) for ${finalDmg} dmg!`,
            'danger'
          );
        });
      } else {
        this.spawnFloat(adj.x, adj.y, 'EVADED', '#8fb8ff');
        this.addLog(
          `${m.name} slashes at fleeing ${adj.name} (${d20}+${m.attackBonus}+2 vs AC ${acNoShield}) — misses!`,
          'normal'
        );
      }
    }

    if (this.isPartyWiped()) {
      this.resetCombatState();
      this.emit();
      return;
    }

    // Contested 1981 B/X Evasion Roll (1d100 <= chancePct)
    const roll = preview.allIncapacitated ? 1 : rollDie(100);
    const succeeded = preview.allIncapacitated || roll <= preview.chancePct;

    if (!succeeded) {
      sfx.play('alarm');
      this.vfx.triggerShake(6, 220);
      const leader = this.getLeader();
      if (leader) {
        this.spawnFloat(leader.x, leader.y, 'ESCAPE BLOCKED!', '#ff5c5c');
      }
      this.addLog(
        `RETREAT FAILED! (Rolled ${roll} vs ${preview.chancePct}% escape chance) — pursuers cut off your exit! The party forfeits the rest of the round.`,
        'danger'
      );
      for (const member of this.getLivingParty()) {
        member.movesRemaining = 0;
        member.hasActed = true;
      }
      this.endedTurnUndoStack = [];
      this.awaitingRoundEndConfirm = false;
      this.state.combat.phase = 'monsters';
      this.state.combat.activeMemberId = null;
      this.scheduleMonsterPhase(false);
      this.emit();
      return;
    }

    // Escape Succeeded — apply B/X pursuit costs & build itemized consequence summary!
    const consequences: string[] = [];

    // 1. Pursuit distraction drop (Gold vs intelligent foes, Rations vs beasts/others)
    if (preview.dropKind === 'gold' && preview.estDropGold > 0) {
      const droppedGp = Math.min(this.state.carriedGp, preview.estDropGold);
      this.state.carriedGp -= droppedGp;
      if (droppedGp > 0) {
        consequences.push(`Dropped ${droppedGp} GP to distract pursuers`);
      }
    } else if (preview.dropKind === 'rations' && preview.dropRationsMax > 0) {
      const want = Math.min(
        preview.dropRationsMax,
        rollDie(enc.tier === 'overloaded' ? 4 : 3)
      );
      const stdTake = Math.min(this.state.supplies.rations, want);
      this.state.supplies.rations -= stdTake;
      const rem = want - stdTake;
      const heartyAvail = this.state.supplies.heartyRations ?? 0;
      const heartyTake = Math.min(heartyAvail, rem);
      if (heartyTake > 0) {
        this.state.supplies.heartyRations = heartyAvail - heartyTake;
      }
      const totalDropped = stdTake + heartyTake;
      if (totalDropped > 0) {
        consequences.push(
          `Dropped ${totalDropped} Ration${totalDropped === 1 ? '' : 's'} to distract pursuers`
        );
      }
    }

    // 2. Burn 1 full turn (10T) of underground torchlight / magical Light
    if (preview.torchBurn > 0) {
      if ((this.state.supplies.lightSpellTurns ?? 0) > 0) {
        this.state.supplies.lightSpellTurns = Math.max(
          0,
          (this.state.supplies.lightSpellTurns ?? 0) - preview.torchBurn
        );
      }
      if (this.state.supplies.torchTurnsLeft > 0) {
        this.state.supplies.torchTurnsLeft = Math.max(
          0,
          this.state.supplies.torchTurnsLeft - preview.torchBurn
        );
        if (this.state.supplies.torchTurnsLeft === 0) {
          if (this.state.supplies.torches > 0) {
            this.state.supplies.torches -= 1;
            this.state.supplies.torchTurnsLeft = 60;
            consequences.push(
              `-${preview.torchBurn}T light (torch spent, lit spare — ${this.state.supplies.torches} left)`
            );
          } else {
            consequences.push(`-${preview.torchBurn}T light (LAST TORCH SNUFFED OUT!)`);
          }
        } else {
          consequences.push(
            `-${preview.torchBurn}T torchlight (${this.state.supplies.torchTurnsLeft}T left)`
          );
        }
      } else {
        consequences.push('Fled through darkness');
      }
    }

    // 3. Reset Delve Streak
    const prevStreak = this.state.delveStreak ?? 0;
    if (prevStreak > 0) {
      const oldLabel = getDelveMomentum(prevStreak).label;
      this.state.delveStreak = 0;
      consequences.push(`Delve Streak broken (${oldLabel} → 0)`);
    }

    // 4. Hireling morale shake (-1, floor 5, excluding loyal Warhounds)
    const shakenNames: string[] = [];
    for (const h of this.getLivingHirelings()) {
      if (h.hirelingRole === 'warhound') continue;
      if (h.morale > 5) {
        h.morale = Math.max(5, h.morale - 1);
        shakenNames.push(h.name);
      }
    }
    if (shakenNames.length > 0) {
      consequences.push(`Hireling morale -1 (${shakenNames.join(', ')})`);
    }

    // 5. Advance dungeon wandering clock slightly
    floor.turnClock = (floor.turnClock ?? 0) + 5;

    const rollText = preview.allIncapacitated
      ? 'all foes incapacitated'
      : `rolled ${roll} ≤ ${preview.chancePct}%`;
    const costText =
      consequences.length > 0 ? ` Lost: ${consequences.join(' · ')}.` : '';

    if (preview.isWilderness) {
      this.addLog(
        `RETREAT SUCCEEDED (${rollText}) — broke free back to the trail!${costText}`,
        'warn'
      );
      this.returnToOverworldFromSkirmish();
      return;
    }

    // Fall back ~6-8 tiles along explored route toward stairsUp (NO full-floor teleport, NO monster amnesia!)
    const leader = this.getLeader();
    const fallback = leader
      ? this.findRetreatFallbackTile(floor, leader, consciousHostiles)
      : { x: floor.stairsUp.x, y: floor.stairsUp.y, steps: 0, reachedStairs: true };

    this.deployPartyNear(floor, fallback.x, fallback.y);
    // Surviving engaged monsters remain alerted!
    this.resetCombatState();
    this.recomputeVisibility();

    const postLeader = this.getLeader();
    if (postLeader) {
      this.spawnFloat(postLeader.x, postLeader.y, 'RETREATED!', '#ffae42');
    }

    const moveText = fallback.reachedStairs
      ? fallback.steps > 0
        ? `fell back ${fallback.steps} tile${fallback.steps === 1 ? '' : 's'} to the entry stairs`
        : 'held at the entry stairs (press [E] to ascend!)'
      : `fell back ${fallback.steps} tile${fallback.steps === 1 ? '' : 's'} toward the exit`;
    const alertNote =
      consciousHostiles.length > 0 ? ' Surviving foes remain on high alert!' : '';

    this.addLog(
      `RETREAT SUCCEEDED (${rollText}) — ${moveText}!${costText}${alertNote}`,
      'warn'
    );
    this.emit();
  }

  public getLastUndoableEndedTurn(): EndedTurnSnapshot | null {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return null;
    return this.endedTurnUndoStack[this.endedTurnUndoStack.length - 1] ?? null;
  }

  public canUndoEndedTurnForMember(memberId: string): boolean {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return false;
    return this.endedTurnUndoStack.some((s) => s.memberId === memberId);
  }

  public undoEndedTurn(memberId?: string): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    if (this.endedTurnUndoStack.length === 0) return;

    const idx = memberId
      ? this.endedTurnUndoStack.findIndex((s) => s.memberId === memberId)
      : this.endedTurnUndoStack.length - 1;
    if (idx === -1) return;

    const [snap] = this.endedTurnUndoStack.splice(idx, 1);
    const member = this.state.party.find((p) => p.id === snap.memberId && p.alive && !p.fleeing);
    if (!member) return;

    this.awaitingRoundEndConfirm = false;
    member.movesRemaining = snap.prevMovesRemaining;
    member.hasMoved = snap.prevHasMoved;
    member.hasActed = snap.prevHasActed;
    member.guarding = snap.prevGuarding;
    this.state.combat.activeMemberId = member.id;
    this.state.combat.actionMode = 'move_or_attack';
    this.addLog(`Undid End Turn — ${member.name} is ready to act again!`, 'good');
    this.emit();
  }

  public confirmEndPartyPhase(): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    this.awaitingRoundEndConfirm = false;
    this.endedTurnUndoStack = [];
    if (this.state.combat.partyInitiative >= this.state.combat.monsterInitiative) {
      this.state.combat.phase = 'monsters';
      this.scheduleMonsterPhase(false);
    } else {
      this.startCombatRound();
    }
    this.emit();
  }

  public selectPartyMemberInCombat(memberId: string): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const m = this.state.party.find((p) => p.id === memberId && p.alive && !p.fleeing);
    if (!m) return;
    if (m.movesRemaining <= 0 && m.hasActed) {
      if (this.canUndoEndedTurnForMember(m.id)) {
        this.undoEndedTurn(m.id);
      }
      return;
    }
    this.awaitingRoundEndConfirm = false;
    this.state.combat.activeMemberId = m.id;
    this.state.combat.actionMode = 'move_or_attack';
    this.emit();
  }

  public toggleSubdueMode(): void {
    this.state.combat.subdueMode = !this.state.combat.subdueMode;
    this.addLog(
      this.state.combat.subdueMode
        ? 'SUBDUE MODE ON: Melee blows strike with the flat of the blade to knock living foes unconscious & capture them alive!'
        : 'SUBDUE MODE OFF: Melee attacks return to lethal strikes.',
      this.state.combat.subdueMode ? 'magic' : 'normal'
    );
    this.emit();
  }

  public setCombatActionMode(mode: CombatActionMode): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const actor = this.getActiveCombatMember();
    if (!actor || actor.hasActed) return;

    if (mode === 'taunt') {
      this.performTaunt(actor);
      return;
    }
    if (mode === 'turn_undead') {
      this.performTurnUndead(actor);
      return;
    }
    if (mode === 'cast_shield') {
      this.performCastShield(actor);
      return;
    }
    if (mode === 'cast_light') {
      this.performCastLightInCombat(actor);
      return;
    }
    if (mode === 'cast_mirror') {
      this.performCastMirrorImage(actor);
      return;
    }
    if (mode === 'cast_haste') {
      this.performCastHaste(actor);
      return;
    }
    if (mode === 'cast_bless') {
      this.performCastBless(actor);
      return;
    }
    if (mode === 'cast_remove_fear') {
      this.performCastRemoveFear(actor);
      return;
    }

    this.state.combat.actionMode = mode;
    this.emit();
  }

  public canActorTaunt(actor: PartyMember | null): boolean {
    if (!actor || actor.hasActed) return false;
    return actor.heroClass === 'fighter' || actor.heroClass === 'elf' || actor.heroClass === 'dwarf';
  }

  public canActorCharge(actor: PartyMember | null): boolean {
    if (!actor || actor.hasActed || actor.movesRemaining < 1) return false;
    const weapon = getMemberWeapon(actor);
    if (weapon.range > 1) return false;
    return this.getChargeTargetsForActive().size > 0;
  }

  public getChargeTargetsForActive(): Map<
    string,
    { stopX: number; stopY: number; steps: number; monster: MonsterEntity }
  > {
    const result = new Map<
      string,
      { stopX: number; stopY: number; steps: number; monster: MonsterEntity }
    >();
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return result;
    const actor = this.getActiveCombatMember();
    const floor = getCurrentFloor(this.state);
    if (!actor || !floor || actor.hasActed || actor.movesRemaining < 1) return result;
    if (getMemberWeapon(actor).range > 1) return result;

    const livingParty = this.getLivingParty();
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const [dx, dy] of dirs) {
      for (let steps = 1; steps <= actor.movesRemaining; steps++) {
        const stopX = actor.x + dx * steps;
        const stopY = actor.y + dy * steps;
        const stopTile = floor.tiles[stopY]?.[stopX];
        if (!stopTile || !isWalkableTile(stopTile)) break;
        const barrelBlocking = (floor.props ?? []).some(
          (p) => p.kind === 'oil_barrel' && !p.used && p.x === stopX && p.y === stopY
        );
        if (barrelBlocking) break;
        const partyBlocking = livingParty.some(
          (p) => p.id !== actor.id && p.x === stopX && p.y === stopY
        );
        if (partyBlocking) break;
        const monsterAtStop = floor.monsters.find(
          (m) => m.alive && m.x === stopX && m.y === stopY
        );
        if (monsterAtStop) break;

        // Check tile straight ahead of stopX, stopY (distance = steps + 1 >= 2 squares away!)
        const targetX = stopX + dx;
        const targetY = stopY + dy;
        const monsterAhead = floor.monsters.find(
          (m) =>
            m.alive &&
            m.x === targetX &&
            m.y === targetY &&
            m.disposition !== 'truce' &&
            m.disposition !== 'surrendered' &&
            this.visibility.visible.has(`${m.x},${m.y}`)
        );
        if (monsterAhead) {
          result.set(`${targetX},${targetY}`, {
            stopX,
            stopY,
            steps,
            monster: monsterAhead,
          });
          break;
        }
      }
    }
    return result;
  }

  private performCharge(actor: PartyMember, target: MonsterEntity): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const plan = this.getChargeTargetsForActive().get(`${target.x},${target.y}`);
    if (!plan) return;

    const startX = actor.x;
    const startY = actor.y;
    const dx = Math.sign(plan.stopX - startX);
    const dy = Math.sign(plan.stopY - startY);
    actor.facing = this.computeFacing(startX, startY, target.x, target.y, actor.facing);

    // Step straight through every tile of the charge line (checking traps en route!)
    for (let s = 1; s <= plan.steps; s++) {
      actor.x = startX + dx * s;
      actor.y = startY + dy * s;
      this.checkAndTriggerPartyTrap(floor, actor, false);
      if (!actor.alive) {
        this.checkCombatEndOrAdvance();
        this.emit();
        return;
      }
    }

    actor.movesRemaining = 0;
    actor.hasMoved = true;
    actor.chargeAcPenalty = true;
    sfx.play('charge');
    this.vfx.spawnChargeTrail(startX, startY, plan.stopX, plan.stopY);
    this.spawnFloat(plan.stopX, plan.stopY, 'CHARGE! -2 AC', '#ffae38');
    this.recomputeVisibility();
    this.performWeaponAttack(actor, target, { isCharge: true });
  }

  public performTaunt(actor?: PartyMember | null): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const hero = actor ?? this.getActiveCombatMember();
    const floor = getCurrentFloor(this.state);
    if (!hero || !floor || !this.canActorTaunt(hero)) return;

    this.markMemberActed(hero);
    hero.guarding = true;
    this.state.combat.actionMode = 'move_or_attack';

    sfx.play('taunt');
    this.vfx.spawnTauntWave(hero.x, hero.y);
    this.spawnFloat(hero.x, hero.y, 'TAUNT! +2 AC', '#ff6e52');

    const tauntedNames: string[] = [];
    const resistedNames: string[] = [];

    for (const m of floor.monsters) {
      if (!m.alive || m.asleep || m.fleeing) continue;
      if (m.disposition === 'truce' || m.disposition === 'surrendered') continue;
      const dist = Math.hypot(m.x - hero.x, m.y - hero.y);
      if (dist > 4.5 || !hasLineOfSight(floor, hero.x, hero.y, m.x, m.y)) continue;

      const fac = this.getMonsterFaction(m);
      if (fac === 'ooze' || m.kind === 'shrieker' || m.kind === 'archer_bush' || m.kind === 'vampire_rose') {
        continue;
      }

      const needsSave = Boolean(m.boss || m.undead);
      if (needsSave) {
        const targetRoll = Math.max(8, 15 - Math.floor(m.hitDice / 2));
        if (rollDie(20) >= targetRoll) {
          resistedNames.push(m.name);
          this.spawnFloat(m.x, m.y, 'RESISTED', '#9aa7b8');
          continue;
        }
      }

      m.tauntedById = hero.id;
      m.tauntedRounds = 2;
      m.alerted = true;
      m.facing = this.computeFacing(m.x, m.y, hero.x, hero.y, m.facing);
      tauntedNames.push(m.name);
      this.spawnFloat(m.x, m.y, 'TAUNTED!', '#ff6e52');
    }

    if (tauntedNames.length > 0) {
      const summary = [...new Set(tauntedNames)].slice(0, 3).join(', ');
      this.addLog(
        `BATTLE TAUNT! ${hero.name} bangs steel and challenges the room (+2 AC Guard) — ${tauntedNames.length} foe(s) (${summary}) lock onto ${hero.name} for 2 rounds!${resistedNames.length > 0 ? ` (${resistedNames.length} resisted)` : ''}`,
        'gold'
      );
    } else {
      this.addLog(
        `${hero.name} bellows a battle challenge and raises Guard (+2 AC), though no enemies in range take the bait${resistedNames.length > 0 ? ` (${resistedNames.join(', ')} resisted)` : ''}.`,
        'normal'
      );
    }

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  public performGuard(): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const actor = this.getActiveCombatMember();
    if (!actor) return;
    this.endedTurnUndoStack.push({
      memberId: actor.id,
      memberName: actor.name,
      prevMovesRemaining: actor.movesRemaining,
      prevHasMoved: actor.hasMoved,
      prevHasActed: actor.hasActed,
      prevGuarding: actor.guarding,
    });
    actor.guarding = true;
    actor.movesRemaining = 0;
    actor.hasMoved = true;
    actor.hasActed = true;
    this.spawnFloat(actor.x, actor.y, 'GUARD +2 AC', '#7fd4ff');
    this.addLog(`${actor.name} raises guard (+2 AC until next round).`, 'normal');
    if (actor.hp / Math.max(1, actor.maxHp) <= 0.45 && this.getCombatHealPotions().length > 0) {
      this.addLog(
        `Tip: ${actor.name} is wounded (${actor.hp}/${actor.maxHp} HP) and you have Healing Potions — click Potion on the bar (or [I] Pack) to drink!`,
        'warn'
      );
    }
    this.checkCombatEndOrAdvance(false);
    this.emit();
  }

  public getCombatHealPotions(): InventoryItem[] {
    return this.state.pack.filter(
      (i) =>
        i.category === 'potion' &&
        i.identified &&
        (i.potionEffect === 'heal' || i.potionEffect === 'troll_regen')
    );
  }

  public drinkCombatHealPotion(): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const actor = this.getActiveCombatMember();
    if (!actor || actor.hasActed) return;
    const potions = this.getCombatHealPotions();
    const picked = potions.find((p) => p.potionEffect === 'heal') ?? potions[0];
    if (!picked) {
      this.addLog('No identified Healing Potions in your Expedition Pack!', 'warn');
      this.emit();
      return;
    }
    this.useOrEquipPackItem(picked.id, actor.id);
  }

  public endActiveMemberTurn(): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    if (this.awaitingRoundEndConfirm) {
      this.confirmEndPartyPhase();
      return;
    }
    const actor = this.getActiveCombatMember();
    if (!actor) return;
    if (!actor.hasActed || actor.movesRemaining > 0) {
      this.endedTurnUndoStack.push({
        memberId: actor.id,
        memberName: actor.name,
        prevMovesRemaining: actor.movesRemaining,
        prevHasMoved: actor.hasMoved,
        prevHasActed: actor.hasActed,
        prevGuarding: actor.guarding,
      });
    }
    actor.movesRemaining = 0;
    actor.hasMoved = true;
    actor.hasActed = true;
    this.checkCombatEndOrAdvance(true);
    this.emit();
  }

  private markMemberActed(actor: PartyMember): void {
    actor.hasActed = true;
    if (actor.heroClass !== 'thief') {
      actor.movesRemaining = 0;
      actor.hasMoved = true;
    } else if (actor.movesRemaining <= 0) {
      actor.hasMoved = true;
    }
  }

  public getReachableTilesForActive(): ReachableResult {
    const tiles = new Map<string, number>();
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return { tiles };
    const actor = this.getActiveCombatMember();
    const floor = getCurrentFloor(this.state);
    if (!actor || !floor || actor.movesRemaining <= 0) return { tiles };

    const blockedMonsters = new Set(
      floor.monsters
        .filter((m) => m.alive && m.disposition !== 'truce' && m.disposition !== 'surrendered')
        .map((m) => `${m.x},${m.y}`)
    );
    const passableOccupied = new Set([
      ...this.getLivingParty()
        .filter((p) => p.id !== actor.id)
        .map((p) => `${p.x},${p.y}`),
      ...floor.monsters
        .filter((m) => m.alive && (m.disposition === 'truce' || m.disposition === 'surrendered'))
        .map((m) => `${m.x},${m.y}`),
    ]);

    const visited = new Map<string, number>();
    const queue: Array<{ x: number; y: number; dist: number }> = [
      { x: actor.x, y: actor.y, dist: 0 },
    ];
    visited.set(`${actor.x},${actor.y}`, 0);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.dist >= actor.movesRemaining) continue;

      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile || !isWalkableTile(tile)) continue;
        if (blockedMonsters.has(key)) continue;

        const nextDist = curr.dist + 1;
        visited.set(key, nextDist);
        if (!passableOccupied.has(key)) {
          tiles.set(key, nextDist);
        }
        queue.push({ x: nx, y: ny, dist: nextDist });
      }
    }

    return { tiles };
  }

  public getFireballBlastTiles(
    floor: DungeonFloor,
    cx: number,
    cy: number
  ): { tiles: Array<{ x: number; y: number }>; hitsAlly: boolean } {
    const tiles: Array<{ x: number; y: number }> = [];
    const living = this.getLivingParty();
    let hitsAlly = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bx = cx + dx;
        const by = cy + dy;
        const t = floor.tiles[by]?.[bx];
        if (!t || !isWalkableTile(t)) continue;
        tiles.push({ x: bx, y: by });
        if (living.some((p) => p.x === bx && p.y === by)) {
          hitsAlly = true;
        }
      }
    }
    return { tiles, hitsAlly };
  }

  public getLightningLineTiles(
    floor: DungeonFloor,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number
  ): { tiles: Array<{ x: number; y: number }>; hitsAlly: boolean } {
    const tiles: Array<{ x: number; y: number }> = [];
    if (fromX === toX && fromY === toY) return { tiles, hitsAlly: false };
    const dx = toX - fromX;
    const dy = toY - fromY;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const living = this.getLivingParty();
    const seen = new Set<string>([`${fromX},${fromY}`]);
    let hitsAlly = false;

    for (let step = 0.5; step <= 6.2; step += 0.25) {
      const tx = Math.round(fromX + ux * step);
      const ty = Math.round(fromY + uy * step);
      const key = `${tx},${ty}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const t = floor.tiles[ty]?.[tx];
      if (!t || !isWalkableTile(t)) break;
      tiles.push({ x: tx, y: ty });
      if (living.some((p) => p.x === tx && p.y === ty)) {
        hitsAlly = true;
      }
      if (tiles.length >= 6) break;
    }
    return { tiles, hitsAlly };
  }

  public getTargetableTilesForActive(): Set<string> {
    const targets = new Set<string>();
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return targets;
    const actor = this.getActiveCombatMember();
    const floor = getCurrentFloor(this.state);
    if (!actor || !floor || actor.hasActed) return targets;

    const mode = this.state.combat.actionMode;

    if (mode === 'charge') {
      for (const key of this.getChargeTargetsForActive().keys()) {
        targets.add(key);
      }
      return targets;
    }

    if (
      mode === 'cast_cure' ||
      mode === 'cast_prot_evil' ||
      mode === 'cast_invis' ||
      mode === 'cast_prot_missiles' ||
      mode === 'cast_striking' ||
      mode === 'cast_cure_disease' ||
      mode === 'cast_remove_curse'
    ) {
      for (const ally of this.getLivingParty()) {
        const d = Math.abs(ally.x - actor.x) + Math.abs(ally.y - actor.y);
        if (d <= 1) targets.add(`${ally.x},${ally.y}`);
      }
      return targets;
    }

    if (mode === 'cast_fireball') {
      for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
          const dist = Math.hypot(x - actor.x, y - actor.y);
          if (
            dist <= 6 &&
            this.visibility.visible.has(`${x},${y}`) &&
            isWalkableTile(floor.tiles[y][x]) &&
            hasLineOfSight(floor, actor.x, actor.y, x, y)
          ) {
            const blast = this.getFireballBlastTiles(floor, x, y);
            if (!blast.hitsAlly) {
              targets.add(`${x},${y}`);
            }
          }
        }
      }
      return targets;
    }

    if (mode === 'cast_lightning') {
      for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
          if (x === actor.x && y === actor.y) continue;
          const dist = Math.hypot(x - actor.x, y - actor.y);
          if (
            dist <= 6 &&
            this.visibility.visible.has(`${x},${y}`) &&
            isWalkableTile(floor.tiles[y][x]) &&
            hasLineOfSight(floor, actor.x, actor.y, x, y)
          ) {
            const bolt = this.getLightningLineTiles(floor, actor.x, actor.y, x, y);
            if (bolt.tiles.length > 0 && !bolt.hitsAlly) {
              targets.add(`${x},${y}`);
            }
          }
        }
      }
      return targets;
    }

    if (mode === 'cast_sleep' || mode === 'cast_web' || mode === 'cast_dispel') {
      for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
          const dist = Math.hypot(x - actor.x, y - actor.y);
          if (
            dist <= 6 &&
            this.visibility.visible.has(`${x},${y}`) &&
            isWalkableTile(floor.tiles[y][x]) &&
            hasLineOfSight(floor, actor.x, actor.y, x, y)
          ) {
            targets.add(`${x},${y}`);
          }
        }
      }
      return targets;
    }

    if (mode === 'cast_mm' || mode === 'cast_hold' || mode === 'cast_charm' || mode === 'cast_continual_light') {
      for (const m of floor.monsters) {
        if (!m.alive || m.disposition === 'truce' || m.disposition === 'surrendered') continue;
        if (mode === 'cast_hold' && m.undead) continue;
        if (mode === 'cast_charm') {
          const fac = this.getMonsterFaction(m);
          if (m.undead || m.boss || (fac !== 'goblinoid' && fac !== 'giant' && fac !== 'humanoid')) continue;
        }
        const dist = Math.hypot(m.x - actor.x, m.y - actor.y);
        if (
          dist <= 6 &&
          this.visibility.visible.has(`${m.x},${m.y}`) &&
          hasLineOfSight(floor, actor.x, actor.y, m.x, m.y)
        ) {
          targets.add(`${m.x},${m.y}`);
        }
      }
      if (mode === 'cast_mm') {
        for (const p of floor.props ?? []) {
          if (p.kind !== 'oil_barrel' || p.used) continue;
          const dist = Math.hypot(p.x - actor.x, p.y - actor.y);
          if (dist <= 6 && this.visibility.visible.has(`${p.x},${p.y}`) && hasLineOfSight(floor, actor.x, actor.y, p.x, p.y)) {
            targets.add(`${p.x},${p.y}`);
          }
        }
      }
      return targets;
    }

    if (mode === 'throw_holy_water') {
      for (const m of floor.monsters) {
        if (!m.alive || (!m.undead && !m.unholy) || m.disposition === 'truce' || m.disposition === 'surrendered') continue;
        const dist = Math.hypot(m.x - actor.x, m.y - actor.y);
        if (
          dist <= 4 &&
          this.visibility.visible.has(`${m.x},${m.y}`) &&
          hasLineOfSight(floor, actor.x, actor.y, m.x, m.y)
        ) {
          targets.add(`${m.x},${m.y}`);
        }
      }
      return targets;
    }

    if (mode === 'throw_oil') {
      for (const m of floor.monsters) {
        if (!m.alive || m.disposition === 'truce' || m.disposition === 'surrendered') continue;
        const dist = Math.hypot(m.x - actor.x, m.y - actor.y);
        if (
          dist <= 4 &&
          this.visibility.visible.has(`${m.x},${m.y}`) &&
          hasLineOfSight(floor, actor.x, actor.y, m.x, m.y)
        ) {
          targets.add(`${m.x},${m.y}`);
        }
      }
      for (const p of floor.props ?? []) {
        if (p.kind !== 'oil_barrel' || p.used) continue;
        const dist = Math.hypot(p.x - actor.x, p.y - actor.y);
        if (dist <= 4 && this.visibility.visible.has(`${p.x},${p.y}`) && hasLineOfSight(floor, actor.x, actor.y, p.x, p.y)) {
          targets.add(`${p.x},${p.y}`);
        }
      }
      return targets;
    }

    // Default weapon attack (with strict LOS for ranged!) — excludes Truce/Surrendered allies so you never hit them by mistake!
    const weapon = getMemberWeapon(actor);
    for (const m of floor.monsters) {
      if (!m.alive || m.disposition === 'truce' || m.disposition === 'surrendered') continue;
      if (weapon.range === 1) {
        if (Math.abs(m.x - actor.x) + Math.abs(m.y - actor.y) === 1) {
          targets.add(`${m.x},${m.y}`);
        }
      } else {
        const dist = Math.hypot(m.x - actor.x, m.y - actor.y);
        if (
          dist <= weapon.range &&
          this.visibility.visible.has(`${m.x},${m.y}`) &&
          hasLineOfSight(floor, actor.x, actor.y, m.x, m.y)
        ) {
          targets.add(`${m.x},${m.y}`);
        }
      }
    }
    for (const p of floor.props ?? []) {
      if (p.kind !== 'oil_barrel' || p.used) continue;
      if (weapon.range === 1) {
        if (Math.abs(p.x - actor.x) + Math.abs(p.y - actor.y) === 1) targets.add(`${p.x},${p.y}`);
      } else {
        const dist = Math.hypot(p.x - actor.x, p.y - actor.y);
        if (dist <= weapon.range && this.visibility.visible.has(`${p.x},${p.y}`) && hasLineOfSight(floor, actor.x, actor.y, p.x, p.y)) {
          targets.add(`${p.x},${p.y}`);
        }
      }
    }
    return targets;
  }

  public handleTileClick(tx: number, ty: number): void {
    if (this.state.world.currentLocation.kind !== 'dungeon') return;
    if (this.isPartyWiped()) return;

    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    if (!this.state.combat.active) {
      const leader = this.getLeader();
      if (!leader) return;
      // Clicking directly on your parked Expedition Cart on the Floor 0 Staging Clearing opens the Cart Manifest!
      if (
        floor.isExteriorClearing &&
        floor.cartPad &&
        this.state.cart?.attached &&
        tx === floor.cartPad.x &&
        ty === floor.cartPad.y
      ) {
        this.onOpenCartManifest?.();
        return;
      }
      // Clicking directly on an adjacent Portal / Tentacle Elevator activates it!
      const clickedPortal = (floor.portals ?? []).find(
        (p) => p.x === tx && p.y === ty && Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1
      );
      if (clickedPortal) {
        this.activatePortal(clickedPortal);
        return;
      }
      // Clicking directly on an adjacent friendly Dungeon NPC opens conversation!
      const clickedNpc = this.getNearbyDungeonNpc(tx, ty);
      if (clickedNpc) {
        this.startNpcDialogue(clickedNpc.npcId, { dungeonNpcId: clickedNpc.id });
        return;
      }
      // Clicking directly on a visible named intelligent monster (wary/surrendered/truce) opens Parley dialogue!
      const clickedTalkMonster = floor.monsters.find(
        (m) =>
          m.alive &&
          m.dialogueNpcId &&
          m.x === tx &&
          m.y === ty &&
          this.visibility.visible.has(`${tx},${ty}`) &&
          (m.disposition === 'wary' || m.disposition === 'surrendered' || m.disposition === 'truce')
      );
      if (clickedTalkMonster && clickedTalkMonster.dialogueNpcId) {
        this.startNpcDialogue(clickedTalkMonster.dialogueNpcId, { monsterId: clickedTalkMonster.id });
        return;
      }
      // Clicking directly on an adjacent detected armed trap disarms it if a Thief is in the party!
      const clickedTrap = this.getNearbyDisarmableTrap(tx, ty);
      if (clickedTrap && this.getLivingHeroes().some((m) => m.heroClass === 'thief')) {
        this.disarmAdjacentTrap(tx, ty);
        return;
      }
      // Clicking directly on an adjacent UNUSED interactive POI (or visible oil barrel within 4 tiles) interacts with it!
      // Already-read notes can be re-read when standing on them, without blocking movement onto their tile.
      const clickedProp = (floor.props ?? []).find(
        (p) =>
          p.x === tx &&
          p.y === ty &&
          (!p.used || (p.kind === 'note' && tx === leader.x && ty === leader.y))
      );
      if (
        clickedProp &&
        (Math.abs(tx - leader.x) + Math.abs(ty - leader.y) <= 1 ||
          (clickedProp.kind === 'oil_barrel' && Math.hypot(tx - leader.x, ty - leader.y) <= 4.2))
      ) {
        this.interactWithAdjacentProp(tx, ty);
        return;
      }
      const dx = Math.sign(tx - leader.x);
      const dy = Math.sign(ty - leader.y);
      if (Math.abs(tx - leader.x) + Math.abs(ty - leader.y) === 1) {
        this.moveInput(dx, dy);
      } else if (floor.explored[ty]?.[tx]) {
        const path = this.findDungeonAutoPath(floor, leader.x, leader.y, tx, ty);
        if (path.length > 0) {
          this.dungeonAutoPath = path;
          this.tickDungeonAutoWalk(performance.now(), true);
        } else if (dx !== 0 || dy !== 0) {
          if (Math.abs(tx - leader.x) >= Math.abs(ty - leader.y)) {
            this.moveInput(dx, 0);
          } else {
            this.moveInput(0, dy);
          }
        }
      } else if (dx !== 0 || dy !== 0) {
        if (Math.abs(tx - leader.x) >= Math.abs(ty - leader.y)) {
          this.moveInput(dx, 0);
        } else {
          this.moveInput(0, dy);
        }
      }
      return;
    }

    if (this.state.combat.phase !== 'party') return;
    const actor = this.getActiveCombatMember();
    if (!actor) return;

    const mode = this.state.combat.actionMode;
    const key = `${tx},${ty}`;
    const targetables = this.getTargetableTilesForActive();

    if (
      (mode === 'cast_cure' ||
        mode === 'cast_prot_evil' ||
        mode === 'cast_invis' ||
        mode === 'cast_prot_missiles' ||
        mode === 'cast_striking' ||
        mode === 'cast_cure_disease' ||
        mode === 'cast_remove_curse') &&
      targetables.has(key)
    ) {
      const ally = this.getLivingParty().find((p) => p.x === tx && p.y === ty);
      if (ally) {
        if (mode === 'cast_cure') this.performCastCure(actor, ally);
        else if (mode === 'cast_prot_evil') this.performCastProtEvil(actor, ally);
        else if (mode === 'cast_invis') this.performCastInvisibility(actor, ally);
        else if (mode === 'cast_prot_missiles') this.performCastProtNormalMissiles(actor, ally);
        else if (mode === 'cast_striking') this.performCastStriking(actor, ally);
        else if (mode === 'cast_cure_disease') this.performCastCureDisease(actor, ally);
        else this.performCastRemoveCurse(actor, ally);
        return;
      }
    }

    if (mode === 'cast_fireball') {
      if (targetables.has(key)) {
        this.performCastFireball(actor, tx, ty);
        return;
      }
      if (
        Math.hypot(tx - actor.x, ty - actor.y) <= 6 &&
        this.visibility.visible.has(key) &&
        isWalkableTile(floor.tiles[ty]?.[tx] ?? 'wall') &&
        this.getFireballBlastTiles(floor, tx, ty).hitsAlly
      ) {
        this.addLog('FIREBALL BLOCKED — an ally is inside the 3×3 blast radius! Aim away from your party.', 'warn');
        this.emit();
        return;
      }
    }

    if (mode === 'cast_lightning') {
      if (targetables.has(key)) {
        this.performCastLightningBolt(actor, tx, ty);
        return;
      }
      if (
        (tx !== actor.x || ty !== actor.y) &&
        Math.hypot(tx - actor.x, ty - actor.y) <= 6 &&
        this.visibility.visible.has(key) &&
        isWalkableTile(floor.tiles[ty]?.[tx] ?? 'wall') &&
        this.getLightningLineTiles(floor, actor.x, actor.y, tx, ty).hitsAlly
      ) {
        this.addLog('LIGHTNING BOLT BLOCKED — an ally stands in the bolt’s path! Aim along a clear line.', 'warn');
        this.emit();
        return;
      }
    }

    if (mode === 'cast_dispel' && targetables.has(key)) {
      this.performCastDispelMagic(actor, tx, ty);
      return;
    }

    const clickedAlly = this.getLivingParty().find((p) => p.x === tx && p.y === ty);
    if (
      clickedAlly &&
      clickedAlly.id !== actor.id &&
      (clickedAlly.movesRemaining > 0 || !clickedAlly.hasActed)
    ) {
      this.selectPartyMemberInCombat(clickedAlly.id);
      return;
    }

    if (mode === 'cast_sleep' && targetables.has(key)) {
      this.performCastSleep(actor, tx, ty);
      return;
    }

    if (mode === 'cast_web' && targetables.has(key)) {
      this.performCastWeb(actor, tx, ty);
      return;
    }

    const clickedBarrel = (floor.props ?? []).find(
      (p) => p.kind === 'oil_barrel' && !p.used && p.x === tx && p.y === ty
    );
    if (clickedBarrel && targetables.has(key)) {
      if (!this.confirmSafeOilBarrelDetonation(floor, clickedBarrel)) return;
      if (mode === 'cast_mm') {
        const src = this.consumeSpellOrScroll(actor, 'magic-missile');
        if (!src) return;
      } else if (mode === 'throw_oil') {
        if (this.state.supplies.oilFlasks <= 0) return;
        this.state.supplies.oilFlasks -= 1;
      }
      this.markMemberActed(actor);
      this.state.combat.actionMode = 'move_or_attack';
      this.spawnEffect('spell_arc', actor.x, actor.y, tx, ty, '#ff9447', 260);
      this.detonateOilBarrel(floor, clickedBarrel, actor.name);
      this.checkCombatEndOrAdvance();
      this.emit();
      return;
    }

    // Clicking an adjacent (or underfoot) unopened chest in combat opens it using your action!
    const clickedChest = floor.chests.find((c) => !c.opened && c.x === tx && c.y === ty);
    if (
      clickedChest &&
      !actor.hasActed &&
      Math.abs(tx - actor.x) + Math.abs(ty - actor.y) <= 1
    ) {
      this.tryOpenChest(floor, clickedChest, actor);
      this.markMemberActed(actor);
      this.checkCombatEndOrAdvance();
      this.emit();
      return;
    }

    const clickedMonster = floor.monsters.find((m) => m.alive && m.x === tx && m.y === ty);
    if (clickedMonster && targetables.has(key)) {
      if (mode === 'charge') {
        this.performCharge(actor, clickedMonster);
        return;
      }
      if (mode === 'cast_mm') {
        this.performCastMagicMissile(actor, clickedMonster);
        return;
      }
      if (mode === 'cast_hold') {
        this.performCastHoldPerson(actor, clickedMonster);
        return;
      }
      if (mode === 'cast_charm') {
        this.performCastCharmPerson(actor, clickedMonster);
        return;
      }
      if (mode === 'cast_continual_light') {
        this.performCastContinualLightCombat(actor, clickedMonster);
        return;
      }
      if (mode === 'throw_oil') {
        this.performThrowOil(actor, clickedMonster);
        return;
      }
      if (mode === 'throw_holy_water') {
        this.performThrowHolyWater(actor, clickedMonster);
        return;
      }
      this.performWeaponAttack(actor, clickedMonster);
      return;
    }

    if (actor.movesRemaining > 0) {
      const reachable = this.getReachableTilesForActive().tiles;
      const stepCost = reachable.get(key);
      if (stepCost !== undefined) {
        this.pendingBarrelConfirmId = null;
        actor.facing = this.computeFacing(actor.x, actor.y, tx, ty, actor.facing);
        actor.x = tx;
        actor.y = ty;
        actor.movesRemaining = Math.max(0, actor.movesRemaining - stepCost);
        actor.hasMoved = actor.movesRemaining <= 0;
        this.checkAndTriggerPartyTrap(floor, actor, false);
        this.recomputeVisibility();
        this.checkCombatEndOrAdvance();
        this.emit();
        return;
      }
    }

    // Provide clear feedback instead of a silent no-op when clicking an invalid combat target!
    const isExplicitActionMode = mode !== 'move_or_attack' && mode !== 'attack';
    if (clickedMonster || isExplicitActionMode) {
      this.explainInvalidCombatTarget(floor, actor, mode, tx, ty, clickedMonster);
    }
  }

  private explainInvalidCombatTarget(
    floor: DungeonFloor,
    actor: PartyMember,
    mode: CombatActionMode,
    tx: number,
    ty: number,
    clickedMonster?: MonsterEntity
  ): void {
    const key = `${tx},${ty}`;
    const targetLabel = clickedMonster ? clickedMonster.name : 'that tile';
    if (actor.hasActed) {
      this.addLog(`${actor.name} has already acted this round.`, 'warn');
      this.emit();
      return;
    }
    if (
      mode === 'cast_cure' ||
      mode === 'cast_prot_evil' ||
      mode === 'cast_invis' ||
      mode === 'cast_prot_missiles' ||
      mode === 'cast_striking' ||
      mode === 'cast_cure_disease' ||
      mode === 'cast_remove_curse'
    ) {
      this.addLog('Select an adjacent living ally (within 1 tile) for this spell.', 'warn');
      this.emit();
      return;
    }
    if (mode === 'charge') {
      this.addLog(
        `Cannot Charge ${targetLabel} — requires a clear straight line of 2+ tiles to a visible enemy.`,
        'warn'
      );
      this.emit();
      return;
    }
    if (clickedMonster && (clickedMonster.disposition === 'truce' || clickedMonster.disposition === 'surrendered')) {
      this.addLog(`${clickedMonster.name} is currently non-hostile (${clickedMonster.disposition}).`, 'warn');
      this.emit();
      return;
    }
    if (mode === 'cast_hold' && clickedMonster?.undead) {
      this.addLog(`Hold Person only affects living foes — ${clickedMonster.name} is Undead!`, 'warn');
      this.emit();
      return;
    }
    if (mode === 'cast_charm' && clickedMonster) {
      const fac = this.getMonsterFaction(clickedMonster);
      if (
        clickedMonster.undead ||
        clickedMonster.boss ||
        (fac !== 'goblinoid' && fac !== 'giant' && fac !== 'humanoid')
      ) {
        this.addLog(`Charm Person only affects non-boss humanoids (${clickedMonster.name} is immune).`, 'warn');
        this.emit();
        return;
      }
    }
    if (mode === 'throw_holy_water' && clickedMonster && !clickedMonster.undead && !clickedMonster.unholy) {
      this.addLog(`Holy Water only harms Undead and Unholy foes (${clickedMonster.name} is unaffected).`, 'warn');
      this.emit();
      return;
    }

    const weapon = getMemberWeapon(actor);
    const maxRange =
      mode === 'throw_oil' || mode === 'throw_holy_water'
        ? 4
        : mode === 'attack' || mode === 'move_or_attack'
          ? weapon.range
          : 6;

    if (maxRange > 1 && this.isPartyInDarkness() && (mode === 'attack' || mode === 'move_or_attack')) {
      this.addLog('Pitch darkness — cannot fire ranged weapons without light!', 'warn');
      this.emit();
      return;
    }

    if (maxRange === 1 && clickedMonster) {
      const manhattan = Math.abs(tx - actor.x) + Math.abs(ty - actor.y);
      if (manhattan > 1) {
        this.addLog(
          `${clickedMonster.name} is out of melee reach — step orthogonally adjacent to strike!`,
          'warn'
        );
        this.emit();
        return;
      }
    }

    const dist = Math.hypot(tx - actor.x, ty - actor.y);
    if (!this.visibility.visible.has(key)) {
      this.addLog(`Cannot target ${targetLabel} — out of sight!`, 'warn');
    } else if (!hasLineOfSight(floor, actor.x, actor.y, tx, ty)) {
      this.addLog(`No line of sight to ${targetLabel}!`, 'warn');
    } else if (dist > maxRange) {
      this.addLog(`${targetLabel} is out of range (max ${maxRange} tile${maxRange === 1 ? '' : 's'}).`, 'warn');
    } else if (!isWalkableTile(floor.tiles[ty]?.[tx] ?? 'wall')) {
      this.addLog(`Target an open floor tile within ${maxRange} tiles and line of sight.`, 'warn');
    } else {
      this.addLog(`Cannot target ${targetLabel} with the selected action.`, 'warn');
    }
    this.emit();
  }

  private handleCombatDirectionalInput(dx: number, dy: number): void {
    if (this.state.combat.phase !== 'party') return;
    const actor = this.getActiveCombatMember();
    const floor = getCurrentFloor(this.state);
    if (!actor || !floor) return;

    const nx = actor.x + dx;
    const ny = actor.y + dy;
    const monster = floor.monsters.find(
      (m) =>
        m.alive &&
        m.x === nx &&
        m.y === ny &&
        m.disposition !== 'truce' &&
        m.disposition !== 'surrendered'
    );
    if (monster && !actor.hasActed) {
      this.performWeaponAttack(actor, monster);
      return;
    }

    const chestAtTarget = floor.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
    if (chestAtTarget && !actor.hasActed) {
      this.tryOpenChest(floor, chestAtTarget, actor);
      this.markMemberActed(actor);
      this.checkCombatEndOrAdvance();
      this.emit();
      return;
    }

    const tile = floor.tiles[ny]?.[nx];
    if (tile === 'door_closed' && !actor.hasActed) {
      floor.tiles[ny][nx] = 'door_open';
      this.markMemberActed(actor);
      this.addLog(`${actor.name} flings open the door!`, 'normal');
      this.recomputeVisibility();
      this.checkCombatEndOrAdvance();
      this.emit();
      return;
    }

    if (actor.movesRemaining > 0) {
      const reachable = this.getReachableTilesForActive().tiles;
      const stepCost = reachable.get(`${nx},${ny}`);
      if (stepCost !== undefined) {
        actor.facing = this.computeFacing(actor.x, actor.y, nx, ny, actor.facing);
        actor.x = nx;
        actor.y = ny;
        actor.movesRemaining = Math.max(0, actor.movesRemaining - stepCost);
        actor.hasMoved = actor.movesRemaining <= 0;
        this.checkAndTriggerPartyTrap(floor, actor, false);
        this.recomputeVisibility();
        this.checkCombatEndOrAdvance();
        this.emit();
        return;
      }

      // If bumping an adjacent party ally OR Truce/Surrendered monster in a tight corridor: leapfrog past them, OR swap places for 1 MV!
      const allyAtTarget = this.getLivingParty().find(
        (p) => p.id !== actor.id && p.x === nx && p.y === ny
      );
      const truceAtTarget = floor.monsters.find(
        (m) =>
          m.alive &&
          m.x === nx &&
          m.y === ny &&
          (m.disposition === 'truce' || m.disposition === 'surrendered')
      );
      const friendlyBlocker = allyAtTarget ?? truceAtTarget;
      if (friendlyBlocker) {
        // 1. Try leapfrogging straight past the friendly line if we have enough MV
        let lx = nx + dx;
        let ly = ny + dy;
        const isFriendlyOccupied = (x: number, y: number) =>
          this.getLivingParty().some((p) => p.id !== actor.id && p.x === x && p.y === y) ||
          floor.monsters.some(
            (m) =>
              m.alive &&
              m.x === x &&
              m.y === y &&
              (m.disposition === 'truce' || m.disposition === 'surrendered')
          );
        while (isFriendlyOccupied(lx, ly)) {
          lx += dx;
          ly += dy;
        }
        const leapCost = reachable.get(`${lx},${ly}`);
        if (leapCost !== undefined) {
          actor.facing = this.computeFacing(actor.x, actor.y, lx, ly, actor.facing);
          actor.x = lx;
          actor.y = ly;
          actor.movesRemaining = Math.max(0, actor.movesRemaining - leapCost);
          actor.hasMoved = actor.movesRemaining <= 0;
          this.checkAndTriggerPartyTrap(floor, actor, false);
          this.recomputeVisibility();
          this.checkCombatEndOrAdvance();
          this.emit();
          return;
        }

        // 2. Otherwise trade places with the adjacent friendly unit (costs 1 MV — keeps frontline tanks unstuck!)
        const oldX = actor.x;
        const oldY = actor.y;
        actor.facing = this.computeFacing(actor.x, actor.y, friendlyBlocker.x, friendlyBlocker.y, actor.facing);
        actor.x = friendlyBlocker.x;
        actor.y = friendlyBlocker.y;
        friendlyBlocker.x = oldX;
        friendlyBlocker.y = oldY;
        actor.movesRemaining = Math.max(0, actor.movesRemaining - 1);
        actor.hasMoved = actor.movesRemaining <= 0;
        this.addLog(`${actor.name} slips past ${friendlyBlocker.name}!`, 'normal');
        this.checkAndTriggerPartyTrap(floor, actor, false);
        if (allyAtTarget) {
          this.checkAndTriggerPartyTrap(floor, allyAtTarget, false);
        }
        this.recomputeVisibility();
        this.checkCombatEndOrAdvance();
        this.emit();
      }
    }
  }

  private computeFacing(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    fallback: FacingDir = 'S'
  ): FacingDir {
    const dx = toX - fromX;
    const dy = toY - fromY;
    if (dx === 0 && dy === 0) return fallback;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'E' : 'W';
    return dy > 0 ? 'S' : 'N';
  }

  private isAttackingFromBehind(
    attackerX: number,
    attackerY: number,
    targetX: number,
    targetY: number,
    targetFacing?: FacingDir
  ): boolean {
    if (!targetFacing) return false;
    const dx = attackerX - targetX;
    const dy = attackerY - targetY;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
    if (targetFacing === 'N') return dy === 1;
    if (targetFacing === 'S') return dy === -1;
    if (targetFacing === 'E') return dx === -1;
    if (targetFacing === 'W') return dx === 1;
    return false;
  }

  private countAdjacentAlliesAroundTarget(
    attackerId: string,
    targetX: number,
    targetY: number,
    attackerIsParty: boolean,
    floor: DungeonFloor | null
  ): number {
    if (attackerIsParty) {
      let count = 0;
      for (const ally of this.getLivingParty()) {
        if (ally.id === attackerId) continue;
        if (Math.abs(ally.x - targetX) + Math.abs(ally.y - targetY) === 1) {
          count += 1;
        }
      }
      return count;
    }
    if (!floor) return 0;
    let count = 0;
    for (const m of floor.monsters) {
      if (!m.alive || m.id === attackerId || m.asleep || (m.heldRounds ?? 0) > 0) continue;
      if (m.disposition === 'truce' || m.disposition === 'surrendered') continue;
      if (Math.abs(m.x - targetX) + Math.abs(m.y - targetY) === 1) {
        count += 1;
      }
    }
    return count;
  }

  private performWeaponAttack(
    actor: PartyMember,
    target: MonsterEntity,
    opts?: { isCharge?: boolean }
  ): void {
    const floor = getCurrentFloor(this.state);
    const weapon = getMemberWeapon(actor);
    const manhattan = Math.abs(actor.x - target.x) + Math.abs(actor.y - target.y);
    const isMeleeStrike = weapon.range === 1 || manhattan === 1;
    const isCharge = Boolean(opts?.isCharge && isMeleeStrike);
    if (!isMeleeStrike && this.isPartyInDarkness()) {
      this.addLog(
        `PITCH DARKNESS! ${actor.name} cannot aim a ranged shot in the dark — move into melee or create light!`,
        'danger'
      );
      this.emit();
      return;
    }
    actor.facing = this.computeFacing(actor.x, actor.y, target.x, target.y, actor.facing);
    const holdingTorch = this.isMemberHoldingOffhandTorch(actor);
    let bonus = getMemberAttackBonus(actor, isMeleeStrike, holdingTorch);
    const starveDaysAtk = this.state.world.overworld?.starvationDays ?? 0;
    if (starveDaysAtk >= 2) bonus -= 2;
    else if (starveDaysAtk === 1) bonus -= 1;
    const darkPenalty = this.isPartyInDarkness() ? -4 : 0;
    bonus += darkPenalty;

    const tacticalTags: string[] = [];
    const isRearAttack =
      isMeleeStrike &&
      manhattan === 1 &&
      this.isAttackingFromBehind(actor.x, actor.y, target.x, target.y, target.facing);
    if (isRearAttack) {
      bonus += 2;
      tacticalTags.push('REAR +2');
    }

    const adjAllies =
      isMeleeStrike && manhattan === 1
        ? this.countAdjacentAlliesAroundTarget(actor.id, target.x, target.y, true, floor)
        : 0;
    if (adjAllies > 0) {
      bonus += adjAllies;
      tacticalTags.push(`FLANK +${adjAllies}`);
    }

    if (isCharge) {
      bonus += 2;
      tacticalTags.push('CHARGE +2/+2');
    }

    const wasInvisible = Boolean(actor.invisible);
    const wasStealthed = Boolean(actor.stealthed);
    const isBackstab =
      actor.heroClass === 'thief' &&
      manhattan === 1 &&
      (wasInvisible || wasStealthed || isRearAttack || adjAllies > 0);
    const backstabMult = isBackstab
      ? getThiefSkills(actor, Boolean(this.state.supplies.hasThievesTools), false).backstabMult
      : 1;

    if (isBackstab) {
      bonus += wasStealthed ? 4 : 2;
      tacticalTags.push(wasStealthed ? `SHADOW BACKSTAB +4 · ×${backstabMult}` : `BACKSTAB +2 · ×${backstabMult}`);
    }
    const isDragonBane = actor.weaponTrait === 'dragon_bane' || weapon.trait === 'dragon_bane';
    if (isDragonBane && (target.kind === 'red_dragon' || target.kind === 'black_dragon')) {
      bonus += 2; // +1 weapon +2 extra = +3 vs Dragons!
    }
    if (actor.weaponTrait === 'undead_bane' && target.undead) {
      bonus += 1; // +1 sword becomes +2 vs Undead!
    }

    const mastery = actor.kind === 'hero' ? getMasteryBonuses(actor) : null;
    const d20 = rollDie(20);
    const total = d20 + bonus;
    const rolledCrit = d20 >= (mastery?.critMinRoll ?? 20);
    const autoHit = target.asleep || (target.heldRounds ?? 0) > 0 || rolledCrit;
    const hit = autoHit || (d20 !== 1 && total >= target.ac);

    if (wasInvisible) {
      actor.invisible = false;
    }
    if (wasStealthed) {
      actor.stealthed = false;
    }
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    this.vfx.addEntityBump(actor.id, actor.x, actor.y, target.x, target.y, isCharge ? 11 : 7);

    if (!isMeleeStrike) {
      this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#e8d5a3', 240);
    }

    if (rolledCrit && actor.weaponDisplayName) {
      const wh = getSentientBladeWhisper(actor.weaponDisplayName, 'crit');
      if (wh) this.addLog(wh, 'magic');
    }
    if (hit) {
      const strongholdBonus = actor.kind === 'hero' ? this.getStrongholdBonuses().dmgBonus : 0;
      let dmg =
        rollDice(weapon.damageDice, weapon.damageSides) +
        (actor.weaponMagicBonus ?? 0) +
        (mastery?.dmgBonus ?? 0) +
        strongholdBonus;
      if (isMeleeStrike) {
        dmg += abilityMod(getEffectiveStr(actor));
      }
      if (isCharge) {
        dmg += 2;
      }
      if ((actor.hasteRounds ?? 0) > 0) {
        dmg += 2;
        tacticalTags.push('HASTE +2');
      }
      if ((actor.strikingRounds ?? 0) > 0) {
        const strikeBonus = rollDie(6);
        dmg += strikeBonus;
        tacticalTags.push(`STRIKING +${strikeBonus}`);
      }
      if (isBackstab) dmg *= backstabMult;
      else if (rolledCrit) dmg += rollDice(weapon.damageDice, weapon.damageSides);
      if (actor.weaponTrait === 'undead_bane' && target.undead) {
        dmg += 1;
      }
      if (actor.weaponTrait === 'life_drain' && !target.undead) {
        dmg += 2;
        if (actor.hp < actor.maxHp) {
          actor.hp = Math.min(actor.maxHp, actor.hp + 1);
          this.spawnFloat(actor.x, actor.y, 'DRAIN +1', '#d96bff');
        }
      }

      const isSilvered = actor.weaponTrait === 'silvered' || weapon.trait === 'silvered';
      const isPitBane = actor.weaponTrait === 'pit_bane' || weapon.trait === 'pit_bane';
      const isMagicWeapon = (actor.weaponMagicBonus ?? 0) > 0 || (actor.strikingRounds ?? 0) > 0;
      const resist = target.resistMundane ?? (target.kind === 'wight' ? 'half' : undefined);
      let resistNote = tacticalTags.length > 0 ? ` [${tacticalTags.join(' · ')}]` : '';
      if (isSilvered && target.undead) {
        dmg += 2;
      }
      if (isPitBane && (target.faction === 'cult' || target.faction === 'aberration' || target.kind === 'mindless_ghost')) {
        dmg += 2;
      }
      if (isDragonBane && target.kind === 'red_dragon') {
        dmg += 2;
        resistNote += ' [DRAGONSLAYER +3!]';
      }

      if (resist === 'immune' && !isSilvered && !isMagicWeapon && !isPitBane) {
        sfx.play('miss');
        this.spawnFloat(target.x, target.y, 'IMMUNE!', '#67dcff');
        this.recordBestiaryWeaknessObserved(target.kind, 'Immune to mundane steel — requires Silvered/Magic weapons, Holy Water, or Spells.');
        this.addLog(
          `${actor.name}'s mundane weapon passes harmlessly through ${target.name} — needs Silvered/Magic steel, Holy Water, or Spells!`,
          'warn'
        );
        this.checkCombatEndOrAdvance();
        this.emit();
        return;
      }

      if (resist === 'half' && !isSilvered && !isMagicWeapon && !isPitBane) {
        dmg = Math.max(1, Math.floor(dmg / 2));
        this.recordBestiaryWeaknessObserved(target.kind, 'Takes HALF damage from mundane weapons — use Silvered or Magic gear.');
        resistNote += ' [HALF DMG — needs Silvered or Magic weapon!]';
      }
      // B7 Water Weird: Sharp weapons inflict only 1 + magic bonus damage; blunt weapons deal full damage!
      const isBluntWeapon =
        weapon.id.includes('mace') ||
        weapon.id.includes('hammer') ||
        weapon.id.includes('club') ||
        weapon.id.includes('staff') ||
        weapon.id.includes('sling') ||
        weapon.id.includes('flail');
      if (target.bluntVulnerable && !isBluntWeapon) {
        dmg = Math.min(dmg, 1 + (actor.weaponMagicBonus ?? 0));
        this.recordBestiaryWeaknessObserved(target.kind, 'Resists edged steel (1 dmg) — vulnerable to Blunt weapons (maces/hammers/clubs).');
        resistNote += ' [WATER WEIRD: Sharp steel deals 1 dmg — use Blunt weapons!]';
      }
      dmg = Math.max(1, dmg);

      const isSubdueStrike =
        Boolean(this.state.combat.subdueMode) &&
        weapon.range <= 1 &&
        !target.undead &&
        target.kind !== 'bone_golem' &&
        target.kind !== 'water_weird' &&
        target.faction !== 'ooze';
      if (isSubdueStrike) {
        resistNote += ' [SUBDUE]';
      }

      // Interrupt enemy ritual channeling when struck!
      if ((target.channelingRounds ?? 0) > 0) {
        target.channelingRounds = 0;
        this.spawnFloat(target.x, target.y, 'INTERRUPTED!', '#67dcff');
        resistNote += ' [RITUAL INTERRUPTED!]';
      }

      const isCrit = isBackstab || rolledCrit;
      target.asleep = false;
      sfx.play(isCrit ? 'crit' : 'hit');
      this.vfx.addEntityBump(target.id, actor.x, actor.y, target.x, target.y, 6);
      this.vfx.spawnSlash(
        actor.x,
        actor.y,
        target.x,
        target.y,
        isCrit || isCharge,
        isCharge ? '#ffae38' : isMagicWeapon || isSilvered || isPitBane ? '#67dcff' : '#fff4c2'
      );
      this.spawnEffect('hit_flash', target.x, target.y, target.x, target.y, '#ffd859', 260);
      this.spawnFloat(
        target.x,
        target.y,
        isBackstab
          ? `BACKSTAB -${dmg}!`
          : isCharge
            ? `CHARGE -${dmg}!`
            : rolledCrit
              ? `CRIT -${dmg}!`
              : `-${dmg}`,
        isCrit || isCharge ? '#ffae38' : '#ffd859'
      );

      this.addLog(
        (wasInvisible ? '[FROM INVISIBILITY] ' : '') +
          (isBackstab
            ? `${actor.name} BACKSTABS ${target.name} (${d20}+${bonus} vs AC ${target.ac}) for ${dmg} dmg!`
            : isCharge
              ? `${actor.name} CHARGES ${target.name} (${d20}${bonus >= 0 ? `+${bonus}` : bonus} vs AC ${target.ac}) for ${dmg} dmg!`
              : rolledCrit
                ? `${actor.name} scores a CRITICAL HIT on ${target.name} (nat ${d20}) — ${dmg} dmg!`
                : `${actor.name} hits ${target.name} (${d20}${bonus >= 0 ? `+${bonus}` : bonus} vs AC ${target.ac}) — ${dmg} dmg!`) +
          resistNote,
        resistNote.includes('HALF DMG') || resistNote.includes('WATER WEIRD') ? 'warn' : 'good'
      );

      const targetHpBefore = target.hp;

      // B8 Living King Statues (Ending A): Natural 20 knocks the animating Crown straight off, instantly deactivating the statue!
      if (target.crownKnockout && d20 === 20) {
        this.spawnFloat(target.x, target.y, 'CROWN KNOCKED OFF!!', '#ffe98a');
        this.vfx.spawnBurst(target.x, target.y, 14, ['#ffe98a', '#ffffff'], 90, 360);
        const crown = instantiateNamedItem('b8_king_crown');
        if (crown) this.state.pack.push(crown);
        this.addLog(
          `NATURAL 20 — CROWN KNOCKED OFF!! ${actor.name}’s mighty blow sends ${target.name}’s animating Crown clattering across the marble — the statue freezes lifeless instantly (+Crown looted)!`,
          'gold'
        );
        this.damageMonster(target, target.hp, true, false);
      } else if (target.recoilThreshold && dmg >= target.recoilThreshold) {
        this.spawnFloat(target.x, target.y, 'RECOILS!', '#ff85d0');
        this.addLog(`${target.name} shrieks from the heavy blow (${dmg} dmg) and recoils back into the abyss!`, 'gold');
        this.damageMonster(target, target.hp, true, isSubdueStrike);
      } else {
        this.damageMonster(target, dmg, true, isSubdueStrike);
        // B8 King Alcidaxes (Iron Living Statue): non-magical melee weapons stick on failed Save vs Spells (Sword of The Rock never sticks!)
        if (
          target.alive &&
          target.special === 'iron_stick' &&
          weapon.range <= 1 &&
          !isMagicWeapon &&
          actor.weaponTrait !== 'rock_sword'
        ) {
          const save = this.rollSavingThrow(actor, 'spells');
          if (!save.passed) {
            actor.snaredRounds = Math.max(actor.snaredRounds ?? 0, 1);
            this.spawnFloat(actor.x, actor.y, 'BLADE STUCK!', '#ffae38');
            this.addLog(
              `IRON STATUE STICK! ${actor.name}’s mundane blade wedges briefly in ${target.name}’s iron torso (1 round to wrench free — magic weapons & The Sword of The Rock never stick)!`,
              'warn'
            );
          }
        }
        if (target.alive && !target.undead && actor.weaponTrait === 'snake_coil' && rollDie(3) === 1) {
          target.heldRounds = 2;
          this.spawnFloat(target.x, target.y, 'SNAKE COIL!', '#8fff6b');
          this.addLog(`${actor.name}'s Snake Staff transforms and coils tightly around ${target.name} (held 2 rounds)!`, 'magic');
        }
      }

      // CLEAVE! Sharp melee weapons carry leftover damage on a kill into an adjacent foe whose AC the same roll beats!
      const isSharpMeleeWeapon = isMeleeStrike && !isBluntWeapon && weapon.range <= 2;
      if (isSharpMeleeWeapon && !target.alive && dmg > targetHpBefore && floor) {
        let leftover = dmg - targetHpBefore;
        let lastX = target.x;
        let lastY = target.y;
        const cleavedIds = new Set<string>([target.id]);
        while (leftover > 0) {
          const candidates = floor.monsters
            .filter((m) => {
              if (!m.alive || cleavedIds.has(m.id)) return false;
              if (m.disposition === 'truce' || m.disposition === 'surrendered') return false;
              // Adjacent to both the hero's swing arc and the previous slain foe (covers both side-by-side ranks & corner flankers!)
              const nearActor =
                Math.max(Math.abs(m.x - actor.x), Math.abs(m.y - actor.y)) <= 1;
              const nearPrev =
                Math.max(Math.abs(m.x - lastX), Math.abs(m.y - lastY)) <= 1;
              if (!nearActor || !nearPrev) return false;
              const wouldHit =
                m.asleep || (m.heldRounds ?? 0) > 0 || rolledCrit || (d20 !== 1 && total >= m.ac);
              return wouldHit;
            })
            .sort((a, b) => {
              const aOrth = Math.abs(a.x - actor.x) + Math.abs(a.y - actor.y);
              const bOrth = Math.abs(b.x - actor.x) + Math.abs(b.y - actor.y);
              if (aOrth !== bOrth) return aOrth - bOrth;
              return a.hp - b.hp;
            });

          const nextTarget = candidates[0];
          if (!nextTarget) break;
          cleavedIds.add(nextTarget.id);

          const nextResist = nextTarget.resistMundane ?? (nextTarget.kind === 'wight' ? 'half' : undefined);
          if (nextResist === 'immune' && !isSilvered && !isMagicWeapon && !isPitBane) {
            this.spawnFloat(nextTarget.x, nextTarget.y, 'IMMUNE!', '#67dcff');
            break;
          }
          let cleaveDmg = leftover;
          if (nextResist === 'half' && !isSilvered && !isMagicWeapon && !isPitBane) {
            cleaveDmg = Math.max(1, Math.floor(cleaveDmg / 2));
          }
          if (nextTarget.bluntVulnerable && !isBluntWeapon) {
            cleaveDmg = Math.min(cleaveDmg, 1 + (actor.weaponMagicBonus ?? 0));
          }
          cleaveDmg = Math.max(1, cleaveDmg);

          const nextHpBefore = nextTarget.hp;
          const nextSubdue =
            Boolean(this.state.combat.subdueMode) &&
            weapon.range <= 1 &&
            !nextTarget.undead &&
            nextTarget.kind !== 'bone_golem' &&
            nextTarget.kind !== 'water_weird' &&
            nextTarget.faction !== 'ooze';

          nextTarget.asleep = false;
          this.vfx.addEntityBump(nextTarget.id, actor.x, actor.y, nextTarget.x, nextTarget.y, 5);
          this.vfx.spawnSlash(actor.x, actor.y, nextTarget.x, nextTarget.y, true, '#ffd859');
          this.spawnEffect('hit_flash', nextTarget.x, nextTarget.y, nextTarget.x, nextTarget.y, '#ffae38', 240);
          this.spawnFloat(nextTarget.x, nextTarget.y, `CLEAVE -${cleaveDmg}!`, '#ffd859');
          this.addLog(
            `CLEAVE! ${actor.name}'s follow-through carries ${cleaveDmg} leftover dmg into ${nextTarget.name} (roll ${total} vs AC ${nextTarget.ac})!`,
            'gold'
          );
          this.damageMonster(nextTarget, cleaveDmg, true, nextSubdue);
          if (!nextTarget.alive && cleaveDmg > nextHpBefore) {
            leftover = cleaveDmg - nextHpBefore;
            lastX = nextTarget.x;
            lastY = nextTarget.y;
          } else {
            leftover = 0;
          }
        }
      }
    } else {
      sfx.play('miss');
      this.spawnFloat(target.x, target.y, 'MISS', '#9aa7b8');
      this.addLog(
        `${actor.name} ${isCharge ? 'charges past and misses' : 'misses'} ${target.name} (${d20}${bonus >= 0 ? `+${bonus}` : bonus} vs AC ${target.ac})${tacticalTags.length > 0 ? ` [${tacticalTags.join(' · ')}]` : ''}.`,
        'normal'
      );
      if (actor.weaponCursed && d20 === 1) {
        this.spawnFloat(actor.x, actor.y, 'CURSE -2!', '#ff3b3b');
        this.addLog(
          `CURSED BACKFIRE! ${actor.weaponDisplayName ?? 'The cursed blade'} twists in ${actor.name}'s grip (-2 HP)!`,
          'danger'
        );
        this.damagePartyMember(actor, 2, 'Cursed Weapon Backfire');
      }
    }

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private consumeSpellOrScroll(actor: PartyMember, spellId: SpellId): 'slot' | 'scroll' | null {
    if ((actor.silencedRounds ?? 0) > 0) {
      this.spawnFloat(actor.x, actor.y, 'SILENCED!', '#62e5ff');
      this.addLog(`SILENCED! ${actor.name} cannot speak arcane or divine words (${actor.silencedRounds} turn(s) remaining)!`, 'warn');
      return null;
    }
    const slotIdx = actor.spellsRemaining.indexOf(spellId);
    if (slotIdx !== -1) {
      actor.spellsRemaining.splice(slotIdx, 1);
      return 'slot';
    }
    const scrollIdx = actor.scrolls.indexOf(spellId);
    if (scrollIdx !== -1) {
      actor.scrolls.splice(scrollIdx, 1);
      return 'scroll';
    }
    return null;
  }

  private performCastShield(actor: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'shield');
    if (!src) return;
    actor.shieldBuffRounds = 12;
    this.markMemberActed(actor);
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(actor.x, actor.y, '103, 220, 255');
    this.spawnFloat(actor.x, actor.y, 'SHIELD +4 AC', '#67dcff');
    this.addLog(
      `${actor.name} conjures an arcane SHIELD${src === 'scroll' ? ' (Scroll)' : ''} (+4 AC -> AC ${getMemberAc(actor)})!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastLightInCombat(actor: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'light');
    if (!src) return;
    this.state.supplies.torchTurnsLeft = 60;
    this.state.supplies.lightSpellTurns = 60;
    this.markMemberActed(actor);
    sfx.play('magic');
    this.vfx.spawnHolyWave(actor.x, actor.y);
    this.spawnFloat(actor.x, actor.y, 'LIGHT!', '#ffe98a');
    this.addLog(
      `${actor.name} casts LIGHT${src === 'scroll' ? ' (Scroll)' : ''} — dazzling radiance fills the chamber!`,
      'magic'
    );
    this.recomputeVisibility();
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastCure(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'cure-light-wounds');
    if (!src) return;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    const celHeal = getCelestialAlignment(this.state.world.day)?.healBonus ?? 0;
    const heal = rollDie(6) + 1 + celHeal;
    const before = ally.hp;
    ally.hp = Math.min(ally.maxHp, ally.hp + heal);
    ally.paralyzedRounds = 0;
    sfx.play('heal');
    this.vfx.spawnHealCrosses(ally.x, ally.y);
    this.spawnFloat(ally.x, ally.y, `+${ally.hp - before} HP`, '#58c96b');
    this.addLog(
      `${actor.name} casts Cure Light Wounds${src === 'scroll' ? ' (Scroll)' : ''} on ${ally.name} (+${ally.hp - before} HP)!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastHoldPerson(actor: PartyMember, target: MonsterEntity): void {
    const src = this.consumeSpellOrScroll(actor, 'hold-person');
    if (!src) return;
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(target.x, target.y, '255, 233, 138');
    this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#ffe98a', 360);

    const saveRoll = rollDie(20);
    if (target.magicImmune || saveRoll >= 14) {
      this.spawnFloat(target.x, target.y, target.magicImmune ? 'IMMUNE!' : 'SAVED!', '#9aa7b8');
      this.addLog(
        target.magicImmune
          ? `${target.name} is completely immune to Hold Person!`
          : `${target.name} resists Hold Person (Save ${saveRoll} vs 14)!`,
        'magic'
      );
    } else {
      target.heldRounds = 3;
      this.spawnFloat(target.x, target.y, 'HELD!', '#ffe98a');
      this.addLog(
        `${actor.name} casts HOLD PERSON${src === 'scroll' ? ' (Scroll)' : ''} — ${target.name} freezes solid!`,
        'magic'
      );
    }
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastProtEvil(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'protection-from-evil');
    if (!src) return;
    ally.protEvilRounds = 12;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('magic');
    this.vfx.spawnHolyWave(ally.x, ally.y);
    this.spawnFloat(ally.x, ally.y, 'PROT EVIL +2', '#ffe98a');
    this.addLog(
      `${actor.name} casts PROTECTION FROM EVIL${src === 'scroll' ? ' (Scroll)' : ''} on ${ally.name} (+2 AC, +1 Saves, Ghoul ward)!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastRemoveFear(actor: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'remove-fear');
    if (!src) return;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('turn');
    this.vfx.spawnHolyWave(actor.x, actor.y);
    let rallied = 0;
    for (const p of this.getLivingParty()) {
      if (p.fleeing) {
        p.fleeing = false;
        rallied += 1;
        this.spawnFloat(p.x, p.y, 'RALLIED!', '#ffe98a');
      }
      p.fearWardRounds = 10;
    }
    this.spawnFloat(actor.x, actor.y, 'COURAGE +2', '#ffe98a');
    this.addLog(
      `${actor.name} casts REMOVE FEAR${src === 'scroll' ? ' (Scroll)' : ''} — ${rallied > 0 ? `${rallied} panicked ally(ies) rally & ` : ''}the party gains +2 Saving Throws!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastBless(actor: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'bless');
    if (!src) return;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('turn');
    this.vfx.spawnHolyWave(actor.x, actor.y);
    for (const p of this.getLivingParty()) {
      p.blessCombatRounds = 10;
      this.spawnFloat(p.x, p.y, 'BLESSED!', '#ffe98a');
    }
    this.addLog(
      `${actor.name} casts BLESS${src === 'scroll' ? ' (Scroll)' : ''} — all living allies gain +1 ATK & +1 Saves for 10 rounds!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastMirrorImage(actor: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'mirror-image');
    if (!src) return;
    const count = rollDie(4);
    actor.mirrorImages = Math.max(actor.mirrorImages ?? 0, count);
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(actor.x, actor.y, '103, 220, 255');
    this.spawnFloat(actor.x, actor.y, `${actor.mirrorImages} IMAGES!`, '#67dcff');
    this.addLog(
      `${actor.name} casts MIRROR IMAGE${src === 'scroll' ? ' (Scroll)' : ''} — ${actor.mirrorImages} shimmering phantom decoys surround them!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastInvisibility(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'invisibility');
    if (!src) return;
    ally.invisible = true;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(ally.x, ally.y, '160, 220, 255');
    this.spawnFloat(ally.x, ally.y, 'INVISIBLE!', '#9ad8ff');
    this.addLog(
      `${actor.name} casts INVISIBILITY${src === 'scroll' ? ' (Scroll)' : ''} on ${ally.name} — unseen by foes until they strike (+4 ATK first hit)!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastCharmPerson(actor: PartyMember, target: MonsterEntity): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const src = this.consumeSpellOrScroll(actor, 'charm-person');
    if (!src) return;
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(target.x, target.y, '255, 130, 210');
    this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#ff8ad8', 360);

    const saveRoll = rollDie(20);
    if (saveRoll >= 14) {
      this.spawnFloat(target.x, target.y, 'RESISTED!', '#9aa7b8');
      this.addLog(`${target.name} resists Charm Person (Save ${saveRoll} vs 14)!`, 'magic');
    } else {
      target.disposition = 'truce';
      target.alerted = false;
      target.asleep = false;
      target.fleeing = false;
      // If another hostile enemy is nearby, the charmed foe leaps to defend their new "best friend"!
      const otherHostile = floor.monsters.find(
        (o) =>
          o.alive &&
          o.id !== target.id &&
          o.disposition !== 'truce' &&
          o.disposition !== 'surrendered' &&
          Math.hypot(o.x - target.x, o.y - target.y) <= 8
      );
      if (otherHostile) {
        target.incitedTarget = { x: otherHostile.x, y: otherHostile.y };
      }
      this.spawnFloat(target.x, target.y, 'CHARMED!', '#ff8ad8');
      this.addLog(
        `${actor.name} casts CHARM PERSON${src === 'scroll' ? ' (Scroll)' : ''} — ${target.name} becomes a devoted ally!`,
        'magic'
      );
    }
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastWeb(actor: PartyMember, tx: number, ty: number): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const src = this.consumeSpellOrScroll(actor, 'web');
    if (!src) return;
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('magic');
    this.spawnEffect('spell_arc', actor.x, actor.y, tx, ty, '#e8f1ff', 380);
    this.vfx.spawnBurst(tx, ty, 16, ['#ffffff', '#dbe9ff', '#b3c9e6'], 70, 420);

    if (!floor.hazards) floor.hazards = [];
    let webTiles = 0;
    let hitFire = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const wx = tx + dx;
        const wy = ty + dy;
        const tile = floor.tiles[wy]?.[wx];
        if (!tile || !isWalkableTile(tile)) continue;
        if (floor.hazards.some((h) => h.x === wx && h.y === wy && h.kind === 'fire')) {
          hitFire = true;
        }
        const existingWeb = floor.hazards.find((h) => h.x === wx && h.y === wy && h.kind === 'web');
        if (existingWeb) {
          existingWeb.roundsLeft = 3;
        } else {
          floor.hazards.push({ x: wx, y: wy, kind: 'web', roundsLeft: 3 });
        }
        webTiles += 1;
      }
    }

    let trapped = 0;
    for (const m of floor.monsters) {
      if (!m.alive || Math.abs(m.x - tx) > 1 || Math.abs(m.y - ty) > 1) continue;
      m.heldRounds = Math.max(m.heldRounds ?? 0, m.boss ? 2 : 3);
      trapped += 1;
      this.spawnFloat(m.x, m.y, 'WEBBED!', '#e8f1ff');
    }

    this.addLog(
      `${actor.name} casts WEB${src === 'scroll' ? ' (Scroll)' : ''} (${webTiles} tiles) — ${trapped > 0 ? `${trapped} foe(s) entangled in thick flammable strands!` : 'sticky flammable webs coat the floor!'}`,
      'magic'
    );

    if (hitFire) {
      this.igniteConnectedWebs(floor, tx, ty, 'Open flames', 1);
    }

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastFireball(actor: PartyMember, tx: number, ty: number): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const blast = this.getFireballBlastTiles(floor, tx, ty);
    if (blast.hitsAlly) {
      this.addLog('FIREBALL BLOCKED — an ally is inside the 3×3 blast radius! Aim away from your party.', 'warn');
      this.emit();
      return;
    }
    const src = this.consumeSpellOrScroll(actor, 'fireball');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';

    actor.invisible = false;
    actor.facing = this.computeFacing(actor.x, actor.y, tx, ty, actor.facing);
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    sfx.play('fireball');
    this.spawnEffect('spell_arc', actor.x, actor.y, tx, ty, '#ff5c28', 260);
    this.vfx.spawnFireballNova(tx, ty);

    const blastKeys = new Set(blast.tiles.map((pt) => `${pt.x},${pt.y}`));
    const diceCount = Math.max(5, actor.level);
    const rawDmg = rollDice(diceCount, 6);
    const targets = floor.monsters.filter(
      (m) => m.alive && blastKeys.has(`${m.x},${m.y}`)
    );

    const celFireMult = getCelestialAlignment(this.state.world.day)?.fireDmgMult ?? 1.0;
    let slain = 0;
    for (const m of targets) {
      const saveRoll = rollDie(20);
      const saveTarget = Math.max(6, 16 - Math.floor(m.hitDice / 2));
      const saved = saveRoll >= saveTarget;
      const boostedRaw = Math.max(1, Math.round(rawDmg * celFireMult));
      const dmg = saved ? Math.max(1, Math.floor(boostedRaw / 2)) : boostedRaw;
      m.asleep = false;
      if ((m.regenPerRound ?? 0) > 0) m.fireSuppressedRounds = 3;
      if ((m.channelingRounds ?? 0) > 0) m.channelingRounds = 0;
      this.spawnEffect('hit_flash', m.x, m.y, m.x, m.y, '#ff5c28', 320);
      this.spawnFloat(m.x, m.y, saved ? `FIRE -${dmg} (½)` : `FIRE -${dmg}!`, '#ff8a38');
      this.damageMonster(m, dmg, true, false);
      if (!m.alive) slain += 1;
    }

    // Detonate any oil barrels & ignite connected webs inside the 3x3 fireball!
    for (const pr of floor.props ?? []) {
      if (pr.kind === 'oil_barrel' && !pr.used && blastKeys.has(`${pr.x},${pr.y}`)) {
        this.detonateOilBarrel(floor, pr, `${actor.name}'s Fireball`);
      }
    }
    this.igniteConnectedWebs(floor, tx, ty, `${actor.name}'s Fireball`, 1);

    // Leave crackling flames across the blast tiles for 2 rounds (excluding party tiles)
    floor.hazards ??= [];
    for (const pt of blast.tiles) {
      const existing = floor.hazards.find((h) => h.x === pt.x && h.y === pt.y && h.kind === 'fire');
      if (existing) existing.roundsLeft = Math.max(existing.roundsLeft, 2);
      else floor.hazards.push({ x: pt.x, y: pt.y, kind: 'fire', roundsLeft: 2 });
    }

    this.addLog(
      `FIREBALL!! ${actor.name} hurls a ${diceCount}d6 roaring sphere of flame${scrollTag} (base ${rawDmg} fire dmg) — scorches ${targets.length} foe(s)${slain > 0 ? `, incinerating ${slain}` : ''}!`,
      'gold'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastLightningBolt(actor: PartyMember, tx: number, ty: number): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const bolt = this.getLightningLineTiles(floor, actor.x, actor.y, tx, ty);
    if (bolt.hitsAlly) {
      this.addLog('LIGHTNING BOLT BLOCKED — an ally stands in the bolt’s path! Aim along a clear line.', 'warn');
      this.emit();
      return;
    }
    if (bolt.tiles.length === 0) return;
    const src = this.consumeSpellOrScroll(actor, 'lightning-bolt');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';

    actor.invisible = false;
    actor.facing = this.computeFacing(actor.x, actor.y, tx, ty, actor.facing);
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    sfx.play('lightning');
    this.vfx.spawnLightningBolt(actor.x, actor.y, bolt.tiles);

    const lineKeys = new Set(bolt.tiles.map((pt) => `${pt.x},${pt.y}`));
    const diceCount = Math.max(5, actor.level);
    const rawDmg = rollDice(diceCount, 6);
    const targets = floor.monsters.filter(
      (m) => m.alive && lineKeys.has(`${m.x},${m.y}`)
    );

    const celFireMult = getCelestialAlignment(this.state.world.day)?.fireDmgMult ?? 1.0;
    let slain = 0;
    for (const m of targets) {
      const saveRoll = rollDie(20);
      const saveTarget = Math.max(6, 16 - Math.floor(m.hitDice / 2));
      const saved = saveRoll >= saveTarget;
      const boostedRaw = Math.max(1, Math.round(rawDmg * celFireMult));
      const dmg = saved ? Math.max(1, Math.floor(boostedRaw / 2)) : boostedRaw;
      m.asleep = false;
      if ((m.channelingRounds ?? 0) > 0) m.channelingRounds = 0;
      this.spawnEffect('hit_flash', m.x, m.y, m.x, m.y, '#67dcff', 300);
      this.spawnFloat(m.x, m.y, saved ? `ZAP -${dmg} (½)` : `BOLT -${dmg}!`, '#67dcff');
      this.damageMonster(m, dmg, true, false);
      if (!m.alive) slain += 1;
    }

    this.addLog(
      `LIGHTNING BOLT!! ${actor.name} unleashes a ${diceCount}d6 crackling arc${scrollTag} (base ${rawDmg} dmg) piercing ${targets.length} foe(s)${slain > 0 ? `, felling ${slain}` : ''}!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastHaste(actor: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'haste');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    sfx.play('haste');
    this.vfx.spawnHasteAura(actor.x, actor.y);
    let buffed = 0;
    for (const p of this.getLivingParty()) {
      if (Math.hypot(p.x - actor.x, p.y - actor.y) > 3.5) continue;
      p.hasteRounds = Math.max(p.hasteRounds ?? 0, 3);
      if (p.id !== actor.id && !p.hasMoved) {
        p.movesRemaining += 2;
        p.maxMoves += 2;
      }
      buffed += 1;
      this.spawnFloat(p.x, p.y, 'HASTED! +2', '#ffe98a');
    }
    this.addLog(
      `HASTE!! ${actor.name} accelerates ${buffed} ally(ies)${scrollTag} for 3 rounds (+2 MV, +2 ATK & +2 DMG)!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastProtNormalMissiles(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'prot-normal-missiles');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    ally.protNormalMissilesRounds = 12;
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(ally.x, ally.y, '103, 220, 255');
    this.spawnFloat(ally.x, ally.y, 'MISSILE WARD', '#67dcff');
    this.addLog(
      `${actor.name} casts PROTECTION FROM NORMAL MISSILES${scrollTag} on ${ally.name} — immune to mundane arrows & thrown weapons for this battle!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastDispelMagic(actor: PartyMember, tx: number, ty: number): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const src = this.consumeSpellOrScroll(actor, 'dispel-magic');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    sfx.play('turn');
    this.vfx.spawnShockwave(tx, ty, '#c89bff', '#ffffff', 120, 480, 4);
    this.vfx.spawnBurst(tx, ty, 22, ['#c89bff', '#67dcff', '#ffffff'], 110, 460, 'cross', -18);

    let clearedAllies = 0;
    for (const p of this.getLivingParty()) {
      if (Math.abs(p.x - tx) > 1 || Math.abs(p.y - ty) > 1) continue;
      const hadDebuff =
        (p.paralyzedRounds ?? 0) > 0 ||
        (p.silencedRounds ?? 0) > 0 ||
        (p.blindedRounds ?? 0) > 0 ||
        (p.snaredRounds ?? 0) > 0 ||
        (p.laughingRounds ?? 0) > 0 ||
        (p.stenchedRounds ?? 0) > 0 ||
        p.fleeing;
      p.paralyzedRounds = 0;
      p.silencedRounds = 0;
      p.blindedRounds = 0;
      p.snaredRounds = 0;
      p.laughingRounds = 0;
      p.stenchedRounds = 0;
      p.fleeing = false;
      if (hadDebuff) {
        clearedAllies += 1;
        this.spawnFloat(p.x, p.y, 'DISPELLED!', '#c89bff');
      }
    }

    let clearedWebs = 0;
    if (floor.hazards) {
      const before = floor.hazards.length;
      floor.hazards = floor.hazards.filter(
        (h) => !(h.kind === 'web' && Math.abs(h.x - tx) <= 1 && Math.abs(h.y - ty) <= 1)
      );
      clearedWebs = before - floor.hazards.length;
    }

    let interrupted = 0;
    for (const m of floor.monsters) {
      if (!m.alive || Math.abs(m.x - tx) > 1 || Math.abs(m.y - ty) > 1) continue;
      if ((m.channelingRounds ?? 0) > 0) {
        m.channelingRounds = 0;
        interrupted += 1;
        this.spawnFloat(m.x, m.y, 'INTERRUPTED!', '#c89bff');
      }
    }

    this.addLog(
      `${actor.name} casts DISPEL MAGIC${scrollTag} — cleansed ${clearedAllies} ally(ies), dissolved ${clearedWebs} web(s), and disrupted ${interrupted} dark ritual(s)!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastStriking(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'striking');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    ally.strikingRounds = 12;
    sfx.play('turn');
    this.vfx.spawnHolyWave(ally.x, ally.y);
    this.spawnFloat(ally.x, ally.y, 'STRIKING +1d6!', '#ffe98a');
    this.addLog(
      `${actor.name} casts STRIKING${scrollTag} on ${ally.name} — weapon blazes with holy power (+1d6 dmg & hits magic-immune foes)!`,
      'gold'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastCureDisease(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'cure-disease');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    ally.diseased = false;
    ally.poisoned = false;
    const heal = rollDie(6);
    const before = ally.hp;
    ally.hp = Math.min(ally.maxHp, ally.hp + heal);
    sfx.play('heal');
    this.vfx.spawnHealCrosses(ally.x, ally.y);
    this.spawnFloat(ally.x, ally.y, `CURED +${ally.hp - before}`, '#58c96b');
    this.addLog(
      `${actor.name} casts CURE DISEASE${scrollTag} on ${ally.name} — purged disease & poison and restored +${ally.hp - before} HP!`,
      'magic'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastContinualLightCombat(actor: PartyMember, target: MonsterEntity): void {
    const src = this.consumeSpellOrScroll(actor, 'continual-light');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    actor.facing = this.computeFacing(actor.x, actor.y, target.x, target.y, actor.facing);
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    sfx.play('turn');
    this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#ffe98a', 240);
    this.vfx.spawnHolyWave(target.x, target.y);

    const saveRoll = rollDie(20);
    const saveTarget = Math.max(7, 15 - Math.floor(target.hitDice / 2));
    if (saveRoll >= saveTarget) {
      this.spawnFloat(target.x, target.y, 'SAVED', '#9aa7b8');
      this.addLog(
        `${actor.name} flashes CONTINUAL LIGHT${scrollTag} at ${target.name} — it shields its eyes and resists!`,
        'normal'
      );
    } else {
      target.blindedRounds = 4;
      this.spawnFloat(target.x, target.y, 'BLINDED -4!', '#ffe98a');
      this.addLog(
        `${actor.name} blinds ${target.name} with CONTINUAL LIGHT${scrollTag} (-4 ATK for 4 rounds)!`,
        'gold'
      );
    }
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastRemoveCurse(actor: PartyMember, ally: PartyMember): void {
    const src = this.consumeSpellOrScroll(actor, 'remove-curse');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    ally.weaponCursed = false;
    ally.backupWeaponCursed = false;
    ally.pitCursed = false;
    ally.petrified = false;
    ally.paralyzedRounds = 0;
    sfx.play('turn');
    this.vfx.spawnHolyWave(ally.x, ally.y);
    this.spawnFloat(ally.x, ally.y, 'UNCURSED!', '#ffe98a');
    this.addLog(
      `${actor.name} casts REMOVE CURSE${scrollTag} on ${ally.name} — cursed bonds & dark afflictions dissolve in holy light!`,
      'gold'
    );
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastSleep(actor: PartyMember, tx: number, ty: number): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const src = this.consumeSpellOrScroll(actor, 'sleep');
    if (!src) return;
    const scrollTag = src === 'scroll' ? ' (Scroll)' : '';

    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('sleep');
    this.vfx.spawnSleepCloud(tx, ty);
    this.spawnEffect('spell_arc', actor.x, actor.y, tx, ty, '#62e5ff', 420);

    let hdBudget = rollDice(2, 6);
    const affected: MonsterEntity[] = [];

    const candidates = floor.monsters
      .filter((m) => m.alive && !m.undead && !m.asleep && m.hitDice <= 4)
      .filter((m) => Math.hypot(m.x - tx, m.y - ty) <= 2.4)
      .sort((a, b) => a.hitDice - b.hitDice);

    for (const m of candidates) {
      if (hdBudget >= m.hitDice) {
        m.asleep = true;
        hdBudget -= m.hitDice;
        affected.push(m);
        this.spawnFloat(m.x, m.y, 'ZzZ', '#62e5ff');
      }
    }

    if (affected.length > 0) {
      this.addLog(`${actor.name} casts SLEEP${scrollTag} — ${affected.length} foe(s) collapse in slumber!`, 'magic');
    } else {
      this.addLog(`${actor.name} casts SLEEP${scrollTag}, but no living foes succumb!`, 'magic');
    }

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performCastMagicMissile(actor: PartyMember, target: MonsterEntity): void {
    const src = this.consumeSpellOrScroll(actor, 'magic-missile');
    if (!src) return;
    const usedScroll = src === 'scroll';

    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    const dmg = rollDie(6) + 1;
    target.asleep = false;
    sfx.play('magic');
    this.vfx.spawnArcaneImpact(target.x, target.y);
    this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#b784ff', 360);
    this.spawnEffect('hit_flash', target.x, target.y, target.x, target.y, '#b784ff', 280);
    this.spawnFloat(target.x, target.y, `-${dmg}`, '#d5b3ff');

    this.addLog(
      `${actor.name} fires MAGIC MISSILE${usedScroll ? ' (Scroll)' : ''} at ${target.name} — auto-hit for ${dmg} dmg!`,
      'magic'
    );
    this.damageMonster(target, dmg);
    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performTurnUndead(actor: PartyMember): void {
    if (actor.heroClass !== 'cleric') return;
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    const undeadTargets = floor.monsters.filter(
      (m) =>
        m.alive &&
        (m.undead || m.unholy) &&
        !m.fleeing &&
        Math.hypot(m.x - actor.x, m.y - actor.y) <= 5.5 &&
        this.visibility.visible.has(`${m.x},${m.y}`)
    );

    if (undeadTargets.length === 0) {
      this.addLog('No visible undead or unholy Pit abominations within range to Turn!', 'warn');
      this.emit();
      return;
    }

    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('turn');
    this.vfx.spawnHolyWave(actor.x, actor.y);
    this.spawnEffect('turn_wave', actor.x, actor.y, actor.x, actor.y, '#ffe98a', 450);

    // Authentic 1981 B/X: sort lowest Hit Dice undead/unholy first and evaluate against Turn table!
    undeadTargets.sort((a, b) => a.hitDice - b.hitDice);

    const mazeTurnBonus = this.getWorldFlag('pit_maze_blessing') ? 1 : 0;
    const roll = rollDice(2, 6) + mazeTurnBonus;
    let hdBudget = rollDice(2, 6);
    let turnedCount = 0;
    let destroyedCount = 0;
    let resistedCount = 0;
    let immuneBossName = '';
    const notes: string[] = [];

    for (const u of undeadTargets) {
      const req = getTurnUndeadRequirement(actor.level, u);
      if (req === 'immune') {
        resistedCount += 1;
        if (u.boss) immuneBossName = u.name;
        this.spawnFloat(u.x, u.y, 'IMMUNE!', '#9aa7b8');
        continue;
      }

      const celTurnBonus = getCelestialAlignment(this.state.world.day)?.turnUndeadBonus ?? 0;
      const succeeded = req === 'auto_turn' || req === 'auto_destroy' || roll + celTurnBonus >= req;
      if (!succeeded) {
        resistedCount += 1;
        this.spawnFloat(u.x, u.y, `RESISTS (${req}+)`, '#9aa7b8');
        continue;
      }

      if (hdBudget < u.hitDice && turnedCount + destroyedCount > 0) break;
      hdBudget = Math.max(0, hdBudget - u.hitDice);

      if (req === 'auto_destroy' && !u.boss) {
        destroyedCount += 1;
        this.spawnFloat(u.x, u.y, 'DESTROYED!', '#ffe98a');
        this.damageMonster(u, u.hp);
      } else if (u.boss) {
        // Boss undead are never one-shot destroyed; a successful Turn sears & staggers them (2d6 radiant + 1r stun)!
        turnedCount += 1;
        const sear = rollDice(2, 6);
        u.heldRounds = Math.max(u.heldRounds ?? 0, 1);
        this.spawnFloat(u.x, u.y, `SEARED -${sear}!`, '#ffe98a');
        notes.push(`${u.name} reels from holy radiance (-${sear} dmg, staggered 1r)!`);
        this.damageMonster(u, sear);
      } else {
        turnedCount += 1;
        u.fleeing = true;
        u.turnedRounds = 6;
        this.spawnFloat(u.x, u.y, 'TURNED (6r)!', '#ffe98a');
      }
    }

    if (destroyedCount > 0 || turnedCount > 0) {
      const parts: string[] = [];
      if (destroyedCount > 0) parts.push(`${destroyedCount} shattered`);
      if (turnedCount > 0) parts.push(`${turnedCount} turned`);
      if (resistedCount > 0) parts.push(`${resistedCount} resisted`);
      this.addLog(
        `${actor.name} (Lv${actor.level}) invokes Turn Undead (2d6=${roll}): ${parts.join(', ')}!${notes.length ? ` ${notes.join(' ')}` : ''}`,
        'gold'
      );
    } else {
      this.spawnFloat(actor.x, actor.y, 'NO EFFECT', '#9aa7b8');
      this.addLog(
        `${actor.name} (Lv${actor.level}) invokes Turn Undead (2d6=${roll}) — ${immuneBossName ? `${immuneBossName} is too powerful for a Lv ${actor.level} Cleric!` : 'the dead resist the holy symbol!'}`,
        'warn'
      );
    }

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performThrowOil(actor: PartyMember, target: MonsterEntity): void {
    if (this.state.supplies.oilFlasks <= 0) return;
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    this.state.supplies.oilFlasks -= 1;
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    const d20 = rollDie(20);
    const dexMod = abilityMod(actor.abilities.dex);
    const hit = d20 + dexMod >= 10 || d20 === 20;

    sfx.play('fire');
    this.vfx.spawnFireBurst(target.x, target.y);
    this.spawnEffect('oil_burst', actor.x, actor.y, target.x, target.y, '#ff7b29', 420);

    // Leave burning oil flames on the tile for 3 rounds!
    if (!floor.hazards) floor.hazards = [];
    const existingFire = floor.hazards.find((h) => h.x === target.x && h.y === target.y && h.kind === 'fire');
    if (existingFire) {
      existingFire.roundsLeft = 3;
    } else {
      floor.hazards.push({ x: target.x, y: target.y, kind: 'fire', roundsLeft: 3 });
    }

    if (hit) {
      if (target.fireImmune) {
        target.asleep = false;
        this.spawnFloat(target.x, target.y, 'FIRE IMMUNE!', '#9ec5ff');
        this.addLog(`${actor.name} hurls flaming oil at ${target.name}, but the granite creature is completely IMMUNE to fire!`, 'warn');
      } else {
        const rawDmg = rollDie(8);
        const dmg = target.weakFire ? rawDmg * 2 : rawDmg;
        if (target.weakFire || (target.regenPerRound ?? 0) > 0) {
          this.recordBestiaryWeaknessObserved(
            target.kind,
            target.weakFire ? 'Takes DOUBLE damage from Fire!' : 'Fire suppresses regeneration!'
          );
        }
        if ((target.regenPerRound ?? 0) > 0) target.fireSuppressedRounds = 2;
        target.asleep = false;
        this.spawnFloat(target.x, target.y, target.weakFire ? `WEAK FIRE -${dmg}!` : `BURN -${dmg}!`, '#ff7b29');
        this.addLog(
          `${actor.name} hurls flaming oil at ${target.name} — ${dmg} fire dmg${target.weakFire ? ' (x2 Fire Weakness!)' : ''}${(target.regenPerRound ?? 0) > 0 ? ' [REGEN HALTED!]' : ''}!`,
          'gold'
        );
        this.damageMonster(target, dmg);
      }

      for (const other of floor.monsters) {
        if (!other.alive || other.id === target.id || other.fireImmune) continue;
        if (Math.abs(other.x - target.x) + Math.abs(other.y - target.y) === 1) {
          const rawSplash = rollDie(4);
          const splash = other.weakFire ? rawSplash * 2 : rawSplash;
          if ((other.regenPerRound ?? 0) > 0) other.fireSuppressedRounds = 2;
          other.asleep = false;
          this.spawnFloat(other.x, other.y, `-${splash}`, '#ff9447');
          this.damageMonster(other, splash);
        }
      }
    } else {
      this.spawnFloat(target.x, target.y, 'WIDE', '#9aa7b8');
      this.addLog(`${actor.name}'s oil flask shatters wide of ${target.name}.`, 'normal');
    }

    // Throwing flaming oil next to a Volatile Oil Cask triggers a chain detonation!
    for (const p of floor.props ?? []) {
      if (p.kind === 'oil_barrel' && !p.used && Math.abs(p.x - target.x) <= 1 && Math.abs(p.y - target.y) <= 1) {
        this.detonateOilBarrel(floor, p, `${actor.name}'s oil flask`);
      }
    }

    // Emergent B/X combo: flaming oil ignites any connected arcane Webs for 2d6 fire dmg!
    this.igniteConnectedWebs(floor, target.x, target.y, `${actor.name}'s flaming oil`, 1);

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private performThrowHolyWater(actor: PartyMember, target: MonsterEntity): void {
    if ((this.state.supplies.holyWaterVials ?? 0) <= 0) return;
    const floor = getCurrentFloor(this.state);
    if (!floor || (!target.undead && !target.unholy)) return;

    this.state.supplies.holyWaterVials = Math.max(0, (this.state.supplies.holyWaterVials ?? 1) - 1);
    actor.invisible = false;
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    const d20 = rollDie(20);
    const dexMod = abilityMod(actor.abilities.dex);
    const hit = d20 + dexMod >= 10 || d20 === 20;

    sfx.play('turn');
    this.vfx.spawnHolyWave(target.x, target.y);
    this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#ffe98a', 340);

    if (hit) {
      const dmg = rollDie(8);
      target.asleep = false;
      this.spawnFloat(target.x, target.y, `HOLY -${dmg}!`, '#ffe98a');
      this.addLog(
        `${actor.name} hurls a Vial of Holy Water at ${target.name} — searing radiant acid deals ${dmg} dmg!`,
        'gold'
      );
      this.damageMonster(target, dmg);

      for (const other of floor.monsters) {
        if (!other.alive || (!other.undead && !other.unholy) || other.id === target.id) continue;
        if (Math.abs(other.x - target.x) + Math.abs(other.y - target.y) === 1) {
          const splash = rollDie(4);
          this.spawnFloat(other.x, other.y, `HOLY -${splash}`, '#ffe98a');
          this.damageMonster(other, splash);
        }
      }
    } else {
      this.spawnFloat(target.x, target.y, 'WIDE', '#9aa7b8');
      this.addLog(`${actor.name}'s vial of Holy Water shatters wide of ${target.name}.`, 'normal');
    }

    this.checkCombatEndOrAdvance();
    this.emit();
  }

  private classifyBossDeathTheme(monster: MonsterEntity, subdued: boolean): BossDeathTheme {
    if (subdued) return 'subdued';
    if (
      monster.kind === 'red_dragon' ||
      monster.kind === 'lava_lizard' ||
      monster.kind === 'zargon'
    ) {
      return 'fire';
    }
    if (
      monster.kind === 'black_dragon' ||
      monster.kind === 'green_dragon' ||
      monster.kind === 'medusa' ||
      monster.kind === 'basilisk' ||
      monster.kind === 'tarantella' ||
      monster.kind === 'sirenflower' ||
      monster.kind === 'giant_spider' ||
      monster.kind === 'sand_spider' ||
      monster.kind === 'carrion_crawler' ||
      monster.kind === 'gelatinous_cube' ||
      monster.kind === 'ochre_jelly' ||
      monster.kind === 'green_slime' ||
      monster.kind === 'gray_ooze' ||
      monster.kind === 'yellow_mold' ||
      monster.faction === 'ooze'
    ) {
      return 'acid';
    }
    if (monster.undead) return 'undead';
    if (
      monster.kind === 'living_statue' ||
      monster.kind === 'king_statue' ||
      monster.kind === 'bone_golem' ||
      monster.kind === 'wood_golem' ||
      monster.kind === 'gargoyle' ||
      monster.kind === 'rock_man'
    ) {
      return 'construct';
    }
    if (
      monster.unholy ||
      monster.faction === 'cult' ||
      monster.kind === 'crone_of_chaos' ||
      monster.kind === 'witch_sister' ||
      monster.kind === 'devil_toad' ||
      monster.kind === 'cultist_blue' ||
      monster.kind === 'cultist_yellow' ||
      monster.kind === 'cultist_crimson' ||
      monster.kind === 'cultist_gray' ||
      monster.kind === 'giant_tentacle' ||
      monster.kind === 'octo_mass' ||
      monster.kind === 'decapus' ||
      monster.kind === 'harpy' ||
      monster.kind === 'doppelganger' ||
      monster.kind === 'polymar' ||
      monster.kind === 'water_weird' ||
      monster.kind === 'dagger_of_sorcery' ||
      monster.kind === 'ular_taman'
    ) {
      return 'eldritch';
    }
    return 'warlord';
  }

  private triggerBossDeathSpectacle(
    monster: MonsterEntity,
    subdued = false,
    subtitle?: string
  ): void {
    if (!monster.boss && !monster.bossId) return;
    const theme = this.classifyBossDeathTheme(monster, subdued);
    let sprite: HTMLCanvasElement | null = null;
    try {
      const atlas = getSpriteAtlas();
      sprite = atlas.canvases[monster.kind] ?? atlas.canvases.goblin ?? null;
    } catch {
      sprite = null;
    }
    const isDungeonLord = Boolean(monster.boss);
    this.vfx.spawnBossDeath(monster.x, monster.y, sprite, theme, isDungeonLord);
    sfx.play(subdued ? 'boss_subdue' : 'boss_death');
    this.onBossDefeated?.({
      name: monster.name,
      xp: monster.xpValue,
      theme,
      subdued,
      isDungeonLord,
      subtitle,
    });

    // Captured Enemy Spellbook Trophy Drop from Named Arcane Bosses!
    let droppedBook: InventoryItem | undefined;
    const bookId = monster.bossId ? BOSS_SPELLBOOK_DROPS[monster.bossId] : undefined;
    if (bookId && !this.getWorldFlag(`spellbook_drop_${monster.bossId}`)) {
      this.setWorldFlag(`spellbook_drop_${monster.bossId}`, true);
      const bookItem = instantiateNamedItem(bookId);
      if (bookItem) {
        this.state.pack.push(bookItem);
        droppedBook = bookItem;
        const list = (bookItem.spellbookSpells ?? []).map((s) => SPELLS[s]?.name ?? s).join(', ');
        this.addLog(
          `CAPTURED ENEMY SPELLBOOK! Recovered ${bookItem.name} (${list}) — open [I] Pack to copy its spells!`,
          'magic'
        );
      }
    }

    // Record Boss Spoils so the Triumph Modal summarizes all defeated bosses & drops cleanly on Victory!
    this.pendingBattleSpoils ??= {
      bossNames: [],
      xpGained: 0,
      items: [],
      gold: 0,
      supplies: [],
      questCompletedTitles: [],
    };
    this.pendingBattleSpoils.bossNames.push(monster.name);
    this.pendingBattleSpoils.xpGained += monster.xpValue;
    if (droppedBook) this.pendingBattleSpoils.items.push(droppedBook);
    if (monster.bossId) {
      for (const q of Object.values(this.state.world.quests)) {
        if (q.objectiveType === 'slay_boss' && q.targetId === monster.bossId && q.status === 'completed') {
          if (!this.pendingBattleSpoils.questCompletedTitles.includes(q.title)) {
            this.pendingBattleSpoils.questCompletedTitles.push(q.title);
          }
        }
      }
    }
  }

  private damageMonster(monster: MonsterEntity, dmg: number, causedByParty = true, subdue = false): void {
    const floorNow = getCurrentFloor(this.state);
    if (
      causedByParty &&
      floorNow &&
      (monster.disposition === 'truce' || monster.disposition === 'wary' || monster.disposition === 'surrendered')
    ) {
      const flipped = this.breakTruceWithGroup(floorNow, monster, 'BETRAYAL!');
      this.addLog(
        `Attacking ${monster.name} shatters the truce — ${flipped > 1 ? `all ${flipped} members of their band` : monster.name} turn hostile!`,
        'danger'
      );
    }

    monster.hp -= dmg;

    // B2 Area 59: Evil High Priest drops below 50% HP -> Wardrobe Gold-Spill Distraction!
    if (
      monster.alive &&
      monster.hp > 0 &&
      monster.bossId === 'b2_evil_high_priest' &&
      monster.hp <= Math.floor(monster.maxHp / 2) &&
      !this.getWorldFlag('b2_priest_wardrobe_spilled') &&
      floorNow
    ) {
      this.setWorldFlag('b2_priest_wardrobe_spilled', true);
      floorNow.chests.push({
        id: makeId('chest'),
        x: monster.x,
        y: monster.y,
        gold: 500,
        opened: false,
        locked: false,
      });
      this.spawnMonstersAround(floorNow, 'zombie', 1, monster.x, monster.y, 'Temple Crypt Zombie');
      this.spawnFloat(monster.x, monster.y, '500 GP SPILL!', '#ffd859');
      this.addLog(
        'TREACHEROUS TRICK! The Evil High Priest kicks open a hidden wardrobe, spilling 500 GP and gems across the carpet to distract you as a Temple Zombie lurches forward!',
        'gold'
      );
    }

    if (monster.hp > 0) {
      // Self-preservation check when an intelligent or living creature drops to <= 25% HP!
      if (
        monster.alive &&
        !monster.undead &&
        !monster.boss &&
        !monster.fleeing &&
        !monster.moraleCheckedLowHp &&
        monster.morale < 12 &&
        monster.hp <= Math.max(1, Math.floor(monster.maxHp * 0.25)) &&
        floorNow
      ) {
        monster.moraleCheckedLowHp = true;
        const packBonus = this.isPartyOutnumbered(floorNow) ? 2 : 0;
        const roll = rollDice(2, 6);
        if (roll > monster.morale + packBonus) {
          const adjHeroes = this.getLivingParty().filter(
            (p) => Math.abs(p.x - monster.x) + Math.abs(p.y - monster.y) === 1
          ).length;
          if (adjHeroes >= 2 && isIntelligentFaction(this.getMonsterFaction(monster))) {
            this.makeMonsterSurrender(monster, `is badly wounded & surrounded (Morale ${roll} > ${monster.morale + packBonus})`);
          } else {
            monster.fleeing = true;
            monster.patrolTarget = undefined;
            this.spawnFloat(monster.x, monster.y, 'FLEES!', '#ffd859');
            this.addLog(
              `${monster.name} is badly wounded, fails Morale (${roll} > ${monster.morale + packBonus}), and breaks!`,
              'gold'
            );
          }
        }
      }
      return;
    }

    monster.hp = 0;
    monster.alive = false;
    if (causedByParty) {
      this.recordBestiaryKill(monster);
    }

    // Attacking inside the Shrine of Evil Chaos shatters any Chaos Cult Disguise!
    if (causedByParty && this.state.partyDisguise === 'chaos_cult' && floorNow?.blueprintId === 'caves_of_chaos_f4') {
      this.state.partyDisguise = null;
      this.addLog('Your Chaos Cult disguise is blown!', 'warn');
    }
    if (causedByParty && this.state.partyDisguise === 'veiled_society' && floorNow?.blueprintId === 'b6_chambers_f3') {
      this.state.partyDisguise = null;
      this.addLog('Drawing steel inside the Chambers blows your Veiled Society disguise!', 'warn');
    }
    if (causedByParty && this.state.partyDisguise === 'siswa_robes' && (floorNow?.blueprintId?.startsWith('b7_') ?? false)) {
      this.state.partyDisguise = null;
      this.addLog('Striking inside Gray Mountain shatters your Siswa Robes disguise!', 'warn');
    }

    // B2 Area 43/44: Giant Fire Beetles drop glowing Fire Glands (+45 turns of free light!)
    if (monster.special === 'fire_gland_drop') {
      const gland = instantiateNamedItem('fire_beetle_gland');
      if (gland) {
        this.state.pack.push(gland);
        this.addLog(`Harvested a glowing ${gland.name} from the slain Fire Beetle (use from Pack for 45 turns of bright light)!`, 'gold');
      }
    }

    // Living World Monster Trophies: Harvest rare alchemical & forging components from iconic beasts!
    if (causedByParty && !subdue) {
      const rule = TROPHY_DROP_RULES[monster.kind];
      if (rule && Math.random() < rule.chance) {
        const trophy = instantiateNamedItem(rule.trophyId);
        if (trophy) {
          this.state.pack.push(trophy);
          this.spawnFloat(monster.x, monster.y, `TROPHY!`, '#ffd859');
          this.addLog(
            `MONSTER TROPHY HARVESTED! Claimed ${trophy.name} from ${monster.name} — bring to a Blacksmith or Apothecary to craft magic gear!`,
            'gold'
          );
        }
      }
    }

    // B7 Non-Lethal Capture vs. Killing Charmed Innocents (Siswa & Possessed Witches)!
    if (subdue && causedByParty) {
      monster.captured = true;
      const awarded = this.awardMonsterDefeatXp(monster);
      this.spawnFloat(monster.x, monster.y, 'CAPTURED!', '#7ef5a8');
      this.addLog(
        `SUBDUED & BOUND! You knock ${monster.name} unconscious cleanly and tie them safely${awarded > 0 ? ` (+${awarded} XP)` : ''}!`,
        'good'
      );
      if (monster.bossId === 'b7_karelena') {
        this.setWorldFlag('b7_karelena_captured', true);
        this.addLog('Karelena (in Merisa’s body) is bound alive! You can force her hand onto the North Dragon Statue in Area 100 or banish all witches with the Black Opal Eye!', 'gold');
      } else if (monster.bossId === 'b7_solorena') {
        this.setWorldFlag('b7_solorena_captured', true);
        this.addLog('Solorena (in Sylva’s body) is bound alive! Carry her to the South Dragon Statue in Area 100 or banish all witches with the Black Opal Eye!', 'gold');
      } else if (monster.bossId === 'b9_oliver_of_hom') {
        this.setWorldFlag('b9_oliver_captured', true);
        this.addLog('OLIVER OF HOM CAPTURED ALIVE!! Deliver him in chains along with Princess Sylvia to Ironford Keep for the King’s +500 GP capture bonus!', 'gold');
      }
    } else if (monster.charmedInnocent && causedByParty) {
      this.state.delveMonsterXp = Math.max(0, this.state.delveMonsterXp - monster.xpValue);
      this.spawnFloat(monster.x, monster.y, `-${monster.xpValue} XP!`, '#ff5c5c');
      this.addLog(
        `TRAGIC KILL! ${monster.name} was a magically charmed/possessed elf — killing them costs -${monster.xpValue} XP! Toggle SUBDUE mode in combat to capture innocents alive.`,
        'danger'
      );
    } else {
      // Classic B/X: kill XP accumulates silently until safe return to Town!
      this.awardMonsterDefeatXp(monster);
      this.addLog(`${monster.name} is slain!`, 'good');
    }

    // B7 Ular-Taman Haunt: Slaying the lawful serpent guardian raises its fearsome Haunt!
    if (monster.kind === 'ular_taman' && causedByParty) {
      this.addLog(
        'THE HAUNT OF ULAR-TAMAN RISES!! The slain guardian’s spectral coils fill the hall with dread — all heroes must Save vs. Spells or flee in terror!',
        'danger'
      );
      for (const h of this.getLivingParty()) {
        const save = this.rollSavingThrow(h, 'spells');
        if (!save.passed) {
          h.fleeing = true;
          this.spawnFloat(h.x, h.y, 'TERRIFIED!', '#b784ff');
        }
      }
    }
    // B7 The Rahib defeated -> drop his Chain Mail +1!
    if (monster.bossId === 'b7_the_rahib') {
      const chain = instantiateNamedItem('b7_rahib_chain_1');
      if (chain) {
        this.state.pack.push(chain);
        this.addLog(`Looted ${chain.unidentifiedName ?? chain.name} from the fallen Rahib!`, 'gold');
      }
    }
    // B8 Chameleon Honor-Duel Champion beaten -> grant freedom flag!
    if (monster.bossId === 'b8_chameleon_champion' && causedByParty) {
      this.setWorldFlag('b8_champion_beaten', true);
      this.addLog(
        'HONOR DUEL WON!! Return to Kanreon & Lemullar the Omnerubesk in the Rainbow Cavern to claim your freedom and Rainbow Pass!',
        'gold'
      );
    }
    // B8 Granite Rock Man crumbles into a Heart-Shaped Ruby!
    if (monster.kind === 'rock_man' && causedByParty) {
      const ruby = instantiateNamedItem('b8_heart_ruby');
      if (ruby) {
        this.state.pack.push(ruby);
        this.spawnFloat(monster.x, monster.y, 'HEART RUBY!', '#ff5988');
        this.addLog(`${monster.name} crumbles into rubble, leaving behind a gleaming Heart-Shaped Ruby (85 GP)!`, 'gold');
      }
    }
    // B8 Dagger of Sorcery shatters in a dizzying shockwave (Save vs Spells or -2 ATK for 3 rounds!)
    if (monster.kind === 'dagger_of_sorcery' && causedByParty) {
      const front = this.getLivingHeroes()[0];
      if (front) {
        const save = this.rollSavingThrow(front, 'spells');
        if (!save.passed) {
          front.stenchedRounds = Math.max(front.stenchedRounds ?? 0, 3);
          this.spawnFloat(front.x, front.y, 'DIZZY (-2)!', '#d4a6ff');
          this.addLog(
            `SORCEROUS BACKLASH! Shattering ${monster.name} sends a wave of vertigo through ${front.name} (-2 ATK for 3 rounds)!`,
            'warn'
          );
        }
      }
    }
    // B9 Boss Drops: Elwyn's Mace of Draining +1 & Bandit Leader's Cursed Shortsword -1!
    if (monster.bossId === 'b9_elwyn_ardent' && causedByParty) {
      const mace = instantiateNamedItem('b9_mace_of_draining');
      if (mace) {
        this.state.pack.push(mace);
        this.addLog(`Looted ${mace.unidentifiedName ?? mace.name} & Elwyn’s Iron Fortress Key from Elwyn the Ardent!`, 'gold');
      }
    }
    if (monster.bossId === 'b9_bandit_leader' && causedByParty) {
      const cursed = instantiateNamedItem('b9_cursed_shortsword');
      if (cursed) {
        this.state.pack.push(cursed);
        this.addLog(`Looted ${cursed.unidentifiedName ?? cursed.name} from the Caldwell Bandit Leader!`, 'warn');
      }
    }

    // DCC #68 Signature Mechanic: Slain Pit Cultists burst open into a Writhing Octo-Mass (1 HP)!
    const currFloorForBurst = getCurrentFloor(this.state);
    if (monster.spawnOnDeath && currFloorForBurst) {
      const burstRng = new SeededRng(hashSeed(this.state.world.seed, `burst:${monster.id}:${this.state.combat.round}`));
      const spawned = spawnMonster(monster.spawnOnDeath, monster.x, monster.y, burstRng);
      spawned.alerted = true;
      spawned.disposition = 'hostile';
      currFloorForBurst.monsters.push(spawned);
      this.vfx.spawnBurst(monster.x, monster.y, 12, ['#b784ff', '#ff59a6'], 70, 320);
      this.spawnFloat(monster.x, monster.y, 'OCTO-MASS!', '#ff85d0');
      this.addLog(`HORROR! A ${spawned.name} (1 HP) bursts from ${monster.name}'s collapsing robes!`, 'danger');
    }

    // Slaying the Yellow-Robed Overseer on Floor 2 breaks the Doom of Palimdybis curse!
    if (monster.bossId === 'yellow_overseer_pit') {
      let lifted = 0;
      for (const h of this.getLivingHeroes()) {
        if (h.pitCursed) {
          h.pitCursed = false;
          lifted += 1;
          this.spawnFloat(h.x, h.y, 'CURSE LIFTED!', '#ffe98a');
        }
      }
      if (lifted > 0) {
        this.addLog('With Vaelor slain, the Doom of Palimdybis lifts from your party!', 'gold');
      }
    }

    // Grand Finale (Floor 4): Slaying the High Warlock of Palimdybis rescues the Maiden & triggers the Pit Collapse!
    if (monster.bossId === 'blue_warlock_palimdybis' && currFloorForBurst) {
      currFloorForBurst.scriptState ??= {};
      if (!currFloorForBurst.scriptState.sacrificeResolved) {
        currFloorForBurst.scriptState.sacrificeResolved = 'saved';
        this.setWorldFlag('pit_maiden_saved', true);
        this.state.carriedGp += 500;
        this.state.delveMonsterXp += 400;
        this.addLog(
          'SACRIFICE AVERTED! With the High Warlock slain, the bound villager is rescued (+500 GP & +400 Bonus XP)!',
          'gold'
        );
      }
      if (!currFloorForBurst.scriptState.collapseActive) {
        currFloorForBurst.scriptState.collapseActive = true;
        currFloorForBurst.scriptState.collapseTurns = 0;
        currFloorForBurst.tiles[currFloorForBurst.stairsUp.y][currFloorForBurst.stairsUp.x] = 'stairs_up';
        currFloorForBurst.explored[currFloorForBurst.stairsUp.y][currFloorForBurst.stairsUp.x] = true;
        this.vfx.triggerShake(10, 500);
        this.addLog(
          'EARTHQUAKE! Without the Warlock’s control, Palimdybis thrashes wildly and smashes open the cavern roof! Race back to the Sunlit Escape Shaft (<) at Area 4-1 before the Pit collapses!',
          'danger'
        );
      }
    }

    // B4 Room 45 -> 58: Slaying Evil Cleric Darius frees Demetrius's Spirit & restores FULL HP to the party!
    if (monster.bossId === 'b4_darius_zargon' && this.getWorldFlag('b4_demetrius_boon')) {
      this.setWorldFlag('b4_demetrius_boon', false);
      this.setWorldFlag('b4_demetrius_avenged', true);
      for (const h of this.getLivingHeroes()) {
        h.hp = h.maxHp;
        this.spawnFloat(h.x, h.y, 'FULL HP!', '#58c96b');
      }
      sfx.play('heal');
      this.addLog(
        'DEMETRIUS AVENGED!! As Evil Cleric Darius falls, his twin brother Demetrius’s white robe dissolves in golden light — restoring EVERY hero to FULL HP!',
        'gold'
      );
    }

    // B4 Room 100: Slaying Zargon drops Zargon's Indestructible Black Horn (must be cast into the Volcanic Eye of Zargon!)
    if (monster.bossId === 'b4_zargon_lord') {
      this.setWorldFlag('b4_zargon_slain', true);
      const alreadyHasHorn = this.state.pack.some((i) => i.namedId === 'b4_zargon_horn');
      if (!alreadyHasHorn) {
        const horn = instantiateNamedItem('b4_zargon_horn');
        if (horn) this.state.pack.push(horn);
      }
      this.addLog(
        'ZARGON FALLS!! Its twelve tentacles twitch and dissolve into slime, leaving behind ZARGON’S INDESTRUCTIBLE BLACK HORN! Cast the Horn into the volcanic EYE OF ZARGON crater nearby before it regenerates!',
        'gold'
      );
    }

    // B5 Area 14: Slaying the Bully Ogre Chief drops his Severed Head for Rosabella & Rosalinda's Cottage bargain!
    if (monster.bossId === 'b5_hill_ogre') {
      this.setWorldFlag('b5_hill_ogre_slain', true);
      const alreadyHasHead = this.state.pack.some((i) => i.namedId === 'b5_ogre_head');
      if (!alreadyHasHead) {
        const head = instantiateNamedItem('b5_ogre_head');
        if (head) this.state.pack.push(head);
      }
      this.addLog(
        'BULLY OGRE SLAIN!! You claim the Bully Ogre’s Severed Head — Rosabella & Rosalinda at the Hill Cottage (#13) promised healing and magic for this trophy!',
        'gold'
      );
    }

    // B5 Area 101: Slaying the Young Red Dragon clears The Hill and unlocks its legendary hoard & Escape Tunnel!
    if (monster.bossId === 'b5_red_dragon') {
      this.setWorldFlag('b5_red_dragon_slain', true);
      this.addLog(
        'THE RED DRAGON OF THE HILL FALLS!! Smoke curls from its crimson jaws as the volcanic cavern falls silent. Claim the dragon’s legendary hoard (including the Rod of Cancellation!) and return to Guido’s Fort via the Escape Tunnel!',
        'gold'
      );
    }

    // B6: Veiled Society Boss & Sirenflower Drops
    if (monster.bossId === 'b6_flaviare') {
      this.setWorldFlag('b6_flaviare_slain', true);
      const mace = instantiateNamedItem('b6_flaviare_mace_1');
      const gauntlets = instantiateNamedItem('b6_gauntlets_ogre_power');
      if (mace) this.state.pack.push(mace);
      if (gauntlets) this.state.pack.push(gauntlets);
      this.addLog(
        'FLAVIARE FALLS!! You claim Flaviare’s Veiled Mace +1 and her prized GAUNTLETS OF OGRE POWER (STR 18)!',
        'gold'
      );
      if (this.getWorldFlag('b6_escorting_simion') && !this.getWorldFlag('b6_simion_assassinated')) {
        const currF = getCurrentFloor(this.state);
        const simion = currF?.npcs?.find((n) => n.npcId === 'b6_simion_wharf' && !n.removed);
        if (simion) {
          this.spawnFloat(simion.x, simion.y, 'ESCORT COMPLETE!', '#ffd859');
          simion.removed = true;
        }
        this.addLog(
          'Simion Torenescu steps past your shields and hurries safely to Senator Eipistlo’s house: "Magnificent steel! Return to Theosius in Specularum for your 500 GP — and strike at the Blue Water Mead Hall below!"',
          'gold'
        );
      }
    }
    if (monster.bossId === 'b6_antonito_radu') {
      this.setWorldFlag('b6_antonito_slain', true);
      const dag = instantiateNamedItem('b6_antonito_dagger_1');
      const ring = instantiateNamedItem('ring_prot_1');
      if (dag) this.state.pack.push(dag);
      if (ring) this.state.pack.push(ring);
      this.addLog(
        'ANTONITO RADU FALLS!! Beneath his mask lies Anton Radu’s own son — you seize Antonito’s Stiletto Dagger +1 & Ring of Protection +1!',
        'gold'
      );
    }
    if (monster.bossId === 'b6_cartha_radu') {
      this.setWorldFlag('b6_cartha_slain', true);
      const sw2 = instantiateNamedItem('b6_cartha_sword_2');
      const ring = instantiateNamedItem('ring_prot_1');
      if (sw2) this.state.pack.push(sw2);
      if (ring) this.state.pack.push(ring);
      this.addLog(
        'CARTHA RADU IS SLAIN!! His Longsword +2 and Ring of Protection +1 clatter across the bloodstained carpet — speak with Zweis Radu to decide Specularum’s fate!',
        'gold'
      );
    }
    if (monster.bossId === 'b6_zweis_radu') {
      this.setWorldFlag('b6_zweis_slain', true);
      const sw1 = instantiateNamedItem('b6_zweis_sword_1');
      if (sw1) this.state.pack.push(sw1);
      if (!this.state.pack.some((i) => i.namedId === 'b6_radu_ledger')) {
        const papers = instantiateNamedItem('b6_radu_ledger');
        if (papers) this.state.pack.push(papers);
      }
      this.state.carriedGp += 3000;
      this.addLog(
        'ZWEIS RADU FALLS!! You seize Zweis’s Longsword +1, 3,000 GP in Radu gems, and the INCRIMINATING RADU LEDGER PAPERS — deliver them to Duke Stefan Karameikos III in Specularum!',
        'gold'
      );
    }
    if (monster.kind === 'sirenflower') {
      for (const h of this.getLivingParty()) {
        h.snaredRounds = 0;
      }
      this.state.carriedGp += 500;
      const pot = instantiateNamedItem('b6_potion_diminution');
      if (pot) this.state.pack.push(pot);
      this.addLog(
        'THE SIRENFLOWER WITHERS!! Its thorny snares go limp — among its gnarled roots you unearth 500 GP and a Potion of Diminution!',
        'gold'
      );
    }

    // Slaying a Dungeon Boss pacifies that dungeon's Threat & triggers a local Festival in the nearby town!
    const currDungeon = getCurrentDungeon(this.state);
    const currFloor = getCurrentFloor(this.state);
    if (causedByParty && (monster.boss || monster.bossId)) {
      const champ = this.getLivingHeroes()[0];
      if (champ) {
        champ.bossKills = (champ.bossKills ?? 0) + 1;
        const newTitle = pickBossEpithet(monster.name, monster.kind, currDungeon?.id);
        const shouldUpgrade =
          !champ.epithet ||
          newTitle === 'the Dragonslayer' ||
          newTitle === 'Bane of Zargon' ||
          Boolean(monster.boss);
        if (shouldUpgrade && champ.epithet !== newTitle) {
          champ.epithet = newTitle;
          this.recordHeroChronicle(champ, `Felled ${monster.name} and earned the title "${newTitle}".`);
          this.addLog(
            `EPITHET EARNED!! For felling ${monster.name}, ${champ.name} is henceforth hailed across the Borderlands as "${champ.name} ${newTitle}"!`,
            'gold'
          );
        } else {
          this.recordHeroChronicle(champ, `Felled ${monster.name}.`);
        }
      }
    }
    if (causedByParty) {
      const floorJustCleared = Boolean(
        currFloor &&
          currFloor.monsters.length > 0 &&
          currFloor.monsters.every((m) => !m.alive)
      );
      this.checkPartyBonds({
        bossSlain: Boolean(monster.boss || monster.bossId),
        undeadSlain: Boolean(monster.undead),
        floorCleared: floorJustCleared,
      });
    }
    let bossBannerSubtitle: string | undefined;
    if (monster.boss && currDungeon && !currDungeon.bossDefeated) {
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 2;
      this.applyBossThreatRelief(currDungeon, true);
      const events = this.state.world.events ?? [];
      const festId = `fest_${currDungeon.id}`;
      const hostTownId = currDungeon.connectedTownId;
      const hostTownName = this.state.world.towns[hostTownId]?.name ?? 'Town';
      bossBannerSubtitle = `${currDungeon.name} Pacified · ${hostTownName} Festival!`;
      if (!events.some((e) => e.id === festId)) {
        events.push({
          id: festId,
          title: `${hostTownName} Festival (-15% Prices)`,
          description: `${monster.name} is slain! ${hostTownName} merchants celebrate with 15% discounts for 5 days.`,
          severity: 'boom',
          effect: 'festival_discount',
          townId: hostTownId,
          startedDay: this.state.world.day,
          expiresDay: this.state.world.day + 5,
        });
      }
      this.state.world.events = events;
      this.addLog(
        `BOSS VANQUISHED! ${currDungeon.name} is pacified — ${hostTownName} celebrates with a 5-day Festival (-15% local prices)!`,
        'gold'
      );
    } else if (monster.bossId && currDungeon) {
      // Named sub-bosses (e.g. B2 tribal chiefs, B11 Orc Chief, N1 Abramo, etc.) also push back regional Threat!
      this.applyBossThreatRelief(currDungeon, false);
    } else if (currDungeon && !currDungeon.bossDefeated && (currDungeon.threat ?? 0) > 0) {
      // Every monster slain chips Threat down (-0.1%), and clearing an entire floor cuts Threat by -5%!
      currDungeon.threat = Math.max(0, Math.round(((currDungeon.threat ?? 0) - 0.1) * 10) / 10);
      if (
        currFloor &&
        !currFloor.clearedThreatAwarded &&
        currFloor.monsters.length > 0 &&
        currFloor.monsters.every((m) => !m.alive)
      ) {
        currFloor.clearedThreatAwarded = true;
        currDungeon.threat = Math.max(0, Math.round((currDungeon.threat - 5) * 10) / 10);
        this.addLog(
          `FLOOR CLEARED! ${currDungeon.name} Floor ${currFloor.depth} swept clean — Threat drops -5% (now ${currDungeon.threat}%)!`,
          'gold'
        );
      }
      this.refreshThreatWorldEvents();
    }

    // Epic multi-stage boss death spectacle (sprite shudder + scanline shatter + shockwaves + fanfare + HUD ribbon)!
    if (monster.boss || Boolean(monster.bossId)) {
      const isCaptured = Boolean(subdue && causedByParty);
      this.triggerBossDeathSpectacle(
        monster,
        isCaptured,
        isCaptured ? 'Subdued & Bound Alive' : bossBannerSubtitle
      );
    }

    // Update any active slay_boss or slay_kind quests!
    for (const q of Object.values(this.state.world.quests)) {
      if (q.status !== 'active') continue;
      if (q.dungeonId && currDungeon && q.dungeonId !== currDungeon.id) continue;

      if (q.objectiveType === 'slay_boss' && monster.bossId === q.targetId) {
        q.progress = Math.min(q.targetCount, q.progress + 1);
      } else if (
        q.objectiveType === 'slay_kind' &&
        (monster.kind === q.targetId ||
          (q.targetId === 'goblin' && monster.kind === 'goblin_archer'))
      ) {
        q.progress = Math.min(q.targetCount, q.progress + 1);
      } else {
        continue;
      }

      if (q.progress >= q.targetCount) {
        q.status = 'completed';
        const townName = this.state.world.towns[q.townId]?.name ?? 'Town';
        this.addLog(
          `QUEST COMPLETE: "${q.title}"! Return to ${townName} to claim your reward.`,
          'gold'
        );
      }
    }

    if (currFloor) {
      this.triggerLeaderDeathRout(currFloor, monster);
    }
    this.checkMonsterMorale();
  }

  private awardMonsterDefeatXp(monster: MonsterEntity): number {
    if (monster.xpAwarded) return 0;
    monster.xpAwarded = true;
    this.state.delveMonsterXp += monster.xpValue;
    return monster.xpValue;
  }

  private isPartyOutnumbered(floor: DungeonFloor): boolean {
    const engaged = this.getEngagedMonsters(floor);
    const livingParty = this.getLivingParty();
    return engaged.length >= livingParty.length + 2;
  }

  private makeMonsterSurrender(m: MonsterEntity, reason: string): void {
    m.disposition = 'surrendered';
    m.alerted = false;
    m.fleeing = false;
    m.patrolTarget = undefined;
    const xp = this.awardMonsterDefeatXp(m);
    this.spawnFloat(m.x, m.y, 'YIELD!', '#ffe98a');
    this.addLog(
      `${m.name} ${reason} and SURRENDERS${xp > 0 ? ` (+${xp} XP)` : ''}! You may Parley once the fight ends.`,
      'gold'
    );
  }

  private checkSurroundSurrender(floor: DungeonFloor, m: MonsterEntity): boolean {
    if (!m.alive || m.asleep || m.fleeing || m.boss || m.undead || m.morale >= 12) return false;
    const fac = this.getMonsterFaction(m);
    if (!isIntelligentFaction(fac)) return false;
    const adjHeroes = this.getLivingParty().filter(
      (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1
    ).length;
    if (adjHeroes < 2) return false;

    const packBonus = this.isPartyOutnumbered(floor) ? 2 : 0;
    if (m.hp <= Math.ceil(m.maxHp * 0.35)) {
      this.makeMonsterSurrender(m, 'is surrounded and badly wounded');
      return true;
    }
    const effectiveMorale = m.morale + packBonus - 2;
    const roll = rollDice(2, 6);
    if (roll > effectiveMorale) {
      this.makeMonsterSurrender(m, `is surrounded by ${adjHeroes} heroes (Morale ${roll} > ${effectiveMorale})`);
      return true;
    }
    return false;
  }

  private triggerLeaderDeathRout(floor: DungeonFloor, slain: MonsterEntity): void {
    const fac = this.getMonsterFaction(slain);
    const nearbyAllies = floor.monsters.filter((m) => {
      if (!m.alive || m.id === slain.id || m.asleep || m.fleeing || m.undead || m.morale >= 12) return false;
      if (m.disposition && m.disposition !== 'hostile') return false;
      if (this.getMonsterFaction(m) !== fac) return false;
      return Math.hypot(m.x - slain.x, m.y - slain.y) <= 8.5;
    });
    if (nearbyAllies.length === 0) return;

    const isLeader =
      Boolean(slain.boss || slain.bossId) ||
      nearbyAllies.some((a) => a.hitDice < slain.hitDice);
    if (!isLeader) return;

    const packBonus = this.isPartyOutnumbered(floor) ? 2 : 0;
    for (const follower of nearbyAllies) {
      if (follower.boss) continue;
      const effectiveMorale = follower.morale + packBonus - 2;
      const roll = rollDice(2, 6);
      if (roll > effectiveMorale) {
        const adjHeroes = this.getLivingParty().filter(
          (p) => Math.abs(p.x - follower.x) + Math.abs(p.y - follower.y) === 1
        ).length;
        if (adjHeroes >= 2 && isIntelligentFaction(fac)) {
          this.makeMonsterSurrender(
            follower,
            `loses heart as ${slain.name} falls (Morale ${roll} > ${effectiveMorale})`
          );
        } else {
          follower.fleeing = true;
          follower.patrolTarget = undefined;
          this.spawnFloat(follower.x, follower.y, 'ROUTED!', '#ffd859');
          this.addLog(
            `LEADER FALLEN! ${follower.name} breaks and flees as ${slain.name} drops (Morale ${roll} > ${effectiveMorale})!`,
            'gold'
          );
        }
      }
    }
  }

  private checkMonsterMorale(): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;
    const remaining = this.getEngagedMonsters(floor);
    if (remaining.length === 0) return;

    const triggerFirst = !this.state.combat.firstMonsterKilledThisCombat;
    const triggerHalf =
      remaining.length <= Math.floor(this.state.combat.initialMonsterCount / 2);

    if (triggerFirst) this.state.combat.firstMonsterKilledThisCombat = true;
    if (!triggerFirst && !triggerHalf) return;

    const packBonus = this.isPartyOutnumbered(floor) ? 2 : 0;

    for (const m of remaining) {
      if (m.undead || m.asleep || m.fleeing || m.morale >= 12) continue;
      if (triggerFirst && !m.moraleCheckedFirstDeath) {
        m.moraleCheckedFirstDeath = true;
      } else if (triggerHalf && !m.moraleCheckedHalf) {
        m.moraleCheckedHalf = true;
      } else {
        continue;
      }

      const adjHeroes = this.getLivingParty().filter(
        (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1
      ).length;
      const effectiveMorale = m.morale + packBonus - (adjHeroes >= 2 ? 2 : 0);
      const roll = rollDice(2, 6);
      if (roll > effectiveMorale) {
        const fac = this.getMonsterFaction(m);
        if (isIntelligentFaction(fac) && !m.boss && (adjHeroes >= 2 || Math.random() < 0.35)) {
          this.makeMonsterSurrender(m, `fails Morale (${roll} > ${effectiveMorale})`);
        } else {
          m.fleeing = true;
          m.patrolTarget = undefined;
          this.spawnFloat(m.x, m.y, 'FLEES!', '#ffd859');
          this.addLog(`${m.name} fails Morale (${roll} > ${effectiveMorale}) and breaks!`, 'gold');
        }
      }
    }
  }

  private damagePartyMember(
    member: PartyMember,
    dmg: number,
    sourceName: string,
    canSplinterShield = false,
    onHitLanded?: (finalDmg: number) => void
  ): boolean {
    // Ring of Fire Resistance (fire_ward) halves fire/oil/flame/lava/breath damage!
    if (
      dmg > 1 &&
      (member.ringTrait === 'fire_ward' || member.armorTrait === 'fire_ward') &&
      /fire|flame|oil|lava|breath|burn/i.test(sourceName)
    ) {
      dmg = Math.max(1, Math.floor(dmg / 2));
    }

    // OSR "Shields Shall Be Splintered": automatically sacrifice a raised shield to cancel an otherwise fatal direct blow!
    const weapon = WEAPONS[member.weaponId];
    const hasRaisedShield =
      member.hasShield && !weapon?.twoHanded && !this.isMemberHoldingOffhandTorch(member);
    if (canSplinterShield && hasRaisedShield && member.hp - dmg <= 0) {
      const magicBonus = member.shieldMagicBonus ?? 0;
      const oldName =
        member.shieldDisplayName ?? (magicBonus > 0 ? `Shield +${magicBonus}` : 'Shield');
      sfx.play('shield_break');
      if (magicBonus > 0) {
        const nextBonus = magicBonus - 1;
        member.shieldMagicBonus = nextBonus > 0 ? nextBonus : undefined;
        if (nextBonus > 0) {
          member.shieldDisplayName = oldName.replace(/\+\d+/, `+${nextBonus}`);
          if (member.shieldDisplayName === oldName) {
            member.shieldDisplayName = `${oldName} (+${nextBonus})`;
          }
        } else {
          member.shieldDisplayName = oldName.replace(/\s*\+\d+/, '').trim() + ' (Discharged)';
        }
        this.vfx.spawnShieldSplinter(member.x, member.y, true);
        this.spawnFloat(member.x, member.y, 'SHIELD WARD!', '#67dcff');
        this.addLog(
          `SHIELD WARD DISCHARGED! ${member.name}'s ${oldName} flares and cancels the lethal ${dmg}-dmg blow from ${sourceName} — losing 1 magic bonus (${nextBonus > 0 ? `now +${nextBonus}` : 'enchantment spent, now mundane'})! (AC now ${getMemberAc(member)})`,
          'gold'
        );
      } else {
        member.hasShield = false;
        member.shieldMagicBonus = undefined;
        member.shieldDisplayName = undefined;
        this.vfx.spawnShieldSplinter(member.x, member.y, false);
        this.spawnFloat(member.x, member.y, 'SHIELD SPLINTERED!', '#ffd859');
        this.addLog(
          `SHIELD SPLINTERED! ${member.name}'s ${oldName} shatters to pieces, sacrificing itself to cancel the lethal ${dmg}-dmg blow from ${sourceName}! (AC now ${getMemberAc(member)})`,
          'gold'
        );
      }
      return false;
    }

    onHitLanded?.(dmg);
    member.hp -= dmg;
    if (member.hp > 0) {
      // Gritty OSR Battle Scar: surviving a heavy lethal-range blow at 1–2 HP leaves a permanent mark!
      if (
        member.kind === 'hero' &&
        member.hp <= 2 &&
        dmg >= 4 &&
        (member.scars?.length ?? 0) < 3 &&
        Math.random() < 0.45
      ) {
        const scar = rollBattleScar(sourceName, member.scars ?? []);
        if (scar) {
          if (!member.scars) member.scars = [];
          member.scars.push(scar);
          this.recordHeroChronicle(member, `Barely survived ${sourceName} — scarred (${scar}).`);
          this.spawnFloat(member.x, member.y, 'SCARRED!', '#ffb366');
          this.addLog(
            `BATTLE SCAR! ${member.name} barely survives ${sourceName}’s crushing blow (${member.hp} HP left) — forever bearing a ${scar}!`,
            'warn'
          );
        }
      }
      return true;
    }

    // Forgiving Learning Mode (Death's Door): if enabled and another hero still stands, hero falls Unconscious instead of permanent death!
    const otherHeroStands = this.state.party.some(
      (h) => h.id !== member.id && h.alive && h.kind === 'hero'
    );
    if (this.state.world.forgivingMode && member.kind === 'hero' && otherHeroStands) {
      member.hp = 0;
      member.alive = false;
      member.unconscious = true;
      sfx.play('alarm');
      this.vfx.triggerShake(6, 220);
      this.spawnFloat(member.x, member.y, 'DEATH’S DOOR!', '#ffb347');
      this.addLog(
        `DEATH’S DOOR! ${member.name} collapses unconscious from ${sourceName} — finish the fight or retreat to Town to save them!`,
        'warn'
      );
      return true;
    }

    // 0 HP = PERMANENT DEATH
    member.hp = 0;
    member.alive = false;
    sfx.play('death');
    this.vfx.triggerShake(8, 280);
    this.vfx.spawnBurst(member.x, member.y, 20, ['#ff3333', '#b31b1b', '#ffd859'], 110, 560);
    const dungeon = getCurrentDungeon(this.state);
    const floor = getCurrentFloor(this.state);

    this.spawnFloat(member.x, member.y, 'DEAD!', '#ff3333');
    this.addLog(
      `${member.name} (${getRoleLabel(member)} Lv${member.level}) is SLAIN by ${sourceName}!`,
      'danger'
    );

    const fallenOrig = getBackstoryDef(member.backstoryId);
    const fallenBond = getDelveBondDef(member.bondId);
    this.state.fallen.unshift({
      id: member.id,
      name: member.name,
      kind: member.kind,
      roleLabel: getRoleLabel(member),
      level: member.level,
      dungeonName: dungeon?.name ?? 'Unknown Crypt',
      dungeonId: dungeon?.id,
      floorDepth: floor?.depth ?? 1,
      x: member.x,
      y: member.y,
      causeOfDeath: sourceName,
      day: this.state.world.day,
      epithet: member.epithet,
      backstoryTitle: fallenOrig?.title,
      bio: member.bio,
      bondTitle: fallenBond?.title,
      bondFulfilled: member.bondFulfilled,
      chronicle: member.chronicle ? [...member.chronicle] : undefined,
    });
    this.recordChronicle(
      'fallen',
      `In Memoriam: ${member.name}${member.epithet ? ` ${member.epithet}` : ''}`,
      `${member.name} (${getRoleLabel(member)} Lv ${member.level}) fell bravely to ${sourceName} on Floor ${floor?.depth ?? 1} of ${dungeon?.name ?? 'the Borderlands'}.`
    );

    // Surviving party members recover the fallen hero's gear into the shared Expedition Pack!
    if (member.kind === 'hero' && this.getLivingHeroes().length > 0) {
      this.recoverFallenGear(member);
    }

    if (member.kind === 'hero') {
      const rallyBonus = this.hasPartyBackstoryPerk('hireling_rally') ? 1 : 0;
      for (const h of this.getLivingHirelings()) {
        if (h.fleeing) continue;
        const mRoll = rollDice(2, 6);
        if (mRoll > h.morale + rallyBonus) {
          h.fleeing = true;
          this.spawnFloat(h.x, h.y, 'PANICS!', '#ffae38');
          this.addLog(`${h.name} (Hireling) panics at the death (Morale ${mRoll} > ${h.morale + rallyBonus})!`, 'warn');
        }
      }
    }

    this.recomputeVisibility();
    // If this blow wiped the last standing hero, immediately clear combat timers & emit so the Wipe Card appears cleanly!
    if (this.isPartyWiped()) {
      if (this.monsterTurnTimer !== null) {
        window.clearTimeout(this.monsterTurnTimer);
        this.monsterTurnTimer = null;
      }
      this.dungeonAutoPath = [];
      this.overworldAutoPath = [];
      this.activeDialogue = null;
      for (const m of this.state.party) {
        if (!m.alive && m.unconscious) {
          m.unconscious = false;
          this.state.fallen.unshift({
            id: m.id,
            name: m.name,
            kind: m.kind,
            roleLabel: getRoleLabel(m),
            level: m.level,
            dungeonName: dungeon?.name ?? 'The Borderlands',
            dungeonId: dungeon?.id,
            floorDepth: floor?.depth ?? 1,
            x: m.x,
            y: m.y,
            causeOfDeath: `Expedition Wipe (${sourceName})`,
            day: this.state.world.day,
          });
        }
      }
      this.resetCombatState();
      this.addLog('TOTAL PARTY WIPE! No living heroes remain — return to Town to rally a new band.', 'danger');
      this.emit();
    }
    return true;
  }

  private recoverFallenGear(member: PartyMember): void {
    const recovered: string[] = [];

    // Main weapon
    const mainW = WEAPONS[member.weaponId];
    if (mainW) {
      const bonus = member.weaponMagicBonus ?? 0;
      const name = member.weaponDisplayName ?? `${mainW.name}${bonus > 0 ? ` +${bonus}` : ''}`;
      this.state.pack.push({
        id: makeId('item'),
        category: 'weapon',
        templateId: mainW.id,
        name,
        identified: true,
        magicBonus: bonus,
        weightCn: mainW.weightCn,
        valueGp: bonus > 0 ? 2400 : mainW.costGp,
      });
      recovered.push(name);
    }

    // Backup weapon
    if (member.backupWeaponId) {
      const bkW = WEAPONS[member.backupWeaponId];
      if (bkW) {
        const bonus = member.backupWeaponMagicBonus ?? 0;
        const name = member.backupWeaponDisplayName ?? `${bkW.name}${bonus > 0 ? ` +${bonus}` : ''}`;
        this.state.pack.push({
          id: makeId('item'),
          category: 'weapon',
          templateId: bkW.id,
          name,
          identified: true,
          magicBonus: bonus,
          weightCn: bkW.weightCn,
          valueGp: bonus > 0 ? 2400 : bkW.costGp,
        });
        recovered.push(name);
      }
    }

    // Armor
    if (member.armorId && member.armorId !== 'unarmored') {
      const arm = ARMORS[member.armorId];
      if (arm) {
        const bonus = member.armorMagicBonus ?? 0;
        const name = member.armorDisplayName ?? `${arm.name}${bonus > 0 ? ` +${bonus}` : ''}`;
        this.state.pack.push({
          id: makeId('item'),
          category: 'armor',
          templateId: arm.id,
          name,
          identified: true,
          magicBonus: bonus,
          weightCn: arm.weightCn,
          valueGp: bonus > 0 ? 3500 : arm.costGp,
        });
        recovered.push(name);
      }
    }

    // Shield
    if (member.hasShield) {
      const bonus = member.shieldMagicBonus ?? 0;
      const name = member.shieldDisplayName ?? (bonus > 0 ? `Shield +${bonus}` : 'Shield');
      this.state.pack.push({
        id: makeId('item'),
        category: 'shield',
        templateId: bonus > 0 ? 'shield_1' : 'shield',
        name,
        identified: true,
        magicBonus: bonus,
        weightCn: 60,
        valueGp: bonus > 0 ? 2200 : 10,
      });
      recovered.push(name);
    }

    // Magic Ring
    if ((member.ringBonusAc ?? 0) > 0) {
      const bonus = member.ringBonusAc ?? 1;
      const name = member.ringDisplayName ?? `Ring of Protection +${bonus}`;
      this.state.pack.push({
        id: makeId('item'),
        category: 'ring',
        templateId: 'ring_prot_1',
        name,
        identified: true,
        magicBonus: bonus,
        weightCn: 2,
        valueGp: 3500,
      });
      recovered.push(name);
    }

    // Utility Gear / Boots / Lantern
    if (member.trinketDisplayName || member.trinketTrait) {
      const name = member.trinketDisplayName ?? 'Utility Relic';
      this.state.pack.push({
        id: makeId('item'),
        category: 'trinket',
        templateId: member.trinketTemplateId ?? 'boots_of_silence',
        name,
        identified: true,
        magicBonus: member.trinketBonusAc ?? 0,
        trait: member.trinketTrait,
        weightCn: member.trinketTrait === 'revealing' ? 20 : 10,
        valueGp: member.trinketTrait === 'revealing' ? 3200 : 2800,
      });
      recovered.push(name);
    }

    // Spell Scrolls
    for (const sp of member.scrolls) {
      const spName = SPELLS[sp]?.name ?? sp;
      this.state.pack.push({
        id: makeId('item'),
        category: 'scroll',
        templateId: `scroll_${sp}`,
        name: `Scroll of ${spName}`,
        identified: true,
        weightCn: 5,
        valueGp: 35,
        spellId: sp,
      });
      recovered.push(`Scroll of ${spName}`);
    }

    // Clear fields on corpse to prevent double recovery
    member.backupWeaponId = undefined;
    member.armorId = 'unarmored';
    member.hasShield = false;
    member.ringBonusAc = 0;
    member.trinketDisplayName = undefined;
    member.trinketTrait = undefined;
    member.trinketBonusAc = 0;
    member.trinketTemplateId = undefined;
    member.scrolls = [];

    if (recovered.length > 0) {
      this.addLog(
        `Survivors recover ${member.name}'s gear into the Expedition Pack: ${recovered.join(', ')}.`,
        'gold'
      );
    }

    const encAfter = computePartyEncumbrance(this.state);
    if (encAfter.tier === 'overloaded') {
      this.addLog(
        `OVERLOADED (${encAfter.loadCn}/${encAfter.capacityCn} cn)! Without ${member.name}’s carry strength, the recovered gear puts the party over capacity (-2 MV, -1 AC, -1 Init, 2× torch burn) — drop or stash heavy gear in [I] Pack!`,
        'warn'
      );
    } else if (encAfter.tier === 'heavy') {
      this.addLog(
        `HEAVY LOAD (${encAfter.loadCn}/${encAfter.capacityCn} cn) after losing ${member.name}’s carry capacity (-1 MV).`,
        'warn'
      );
    }
  }

  private selectNextReadyPartyMember(): boolean {
    const ready = this.getLivingParty().find(
      (m) => !m.fleeing && (m.movesRemaining > 0 || !m.hasActed)
    );
    if (ready) {
      this.state.combat.activeMemberId = ready.id;
      this.state.combat.actionMode = 'move_or_attack';
      return true;
    }
    this.state.combat.activeMemberId = null;
    return false;
  }

  private checkCombatEndOrAdvance(fromManualEndTurn = false): void {
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    if (this.isPartyWiped()) {
      this.pendingBattleSpoils = null;
      this.resetCombatState();
      this.addLog('TOTAL PARTY WIPE! All adventurers have fallen in the dark.', 'danger');
      this.emit();
      return;
    }

    const activeFoes = this.getEngagedMonsters(floor);
    if (activeFoes.length === 0) {
      const spoils = this.pendingBattleSpoils;
      this.pendingBattleSpoils = null;
      this.resetCombatState();
      if (
        this.state.world.currentLocation.kind === 'dungeon' &&
        this.state.world.currentLocation.dungeonId === '__wilderness__'
      ) {
        this.addLog(
          'Wilderness Victory! Grab any loot chest and step onto the Exit [E] (or click Return to Overworld) to resume your march!',
          'gold'
        );
        if (spoils && (spoils.bossNames.length > 0 || spoils.items.length > 0)) {
          this.onLootAcquired?.({
            kind: spoils.bossNames.length > 0 ? 'boss' : 'chest',
            title: spoils.bossNames.length > 0 ? 'Boss Spoils & Victory!' : 'Battle Spoils Recovered!',
            subtitle: 'Wilderness Encounter',
            gold: spoils.gold || undefined,
            supplies: spoils.supplies,
            items: spoils.items,
            bossNames: spoils.bossNames,
            xpGained: spoils.xpGained || undefined,
            questCompletedTitles: spoils.questCompletedTitles,
          });
        }
        return;
      }
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 1;
      const mom = getDelveMomentum(this.state.delveStreak);
      this.addLog(`Victory! The chamber falls quiet. (Delve Momentum: ${mom.label})`, 'gold');
      if (spoils && (spoils.bossNames.length > 0 || spoils.items.length > 0)) {
        // Also check any slay_boss quests that completed during the final blow!
        for (const q of Object.values(this.state.world.quests)) {
          if (q.status === 'completed' && q.objectiveType === 'slay_boss' && spoils.bossNames.length > 0) {
            if (!spoils.questCompletedTitles.includes(q.title)) {
              const curDungeonId =
                this.state.world.currentLocation.kind === 'dungeon'
                  ? this.state.world.currentLocation.dungeonId
                  : null;
              if (q.dungeonId === curDungeonId) {
                spoils.questCompletedTitles.push(q.title);
              }
            }
          }
        }
        this.onLootAcquired?.({
          kind: spoils.bossNames.length > 0 ? 'boss' : 'chest',
          title: spoils.bossNames.length > 0 ? 'Boss Vanquished — Spoils Acquired!' : 'Battle Loot Acquired!',
          subtitle: `Delve Momentum: ${mom.label}`,
          gold: spoils.gold || undefined,
          streakLabel: mom.tier > 1 ? mom.label : undefined,
          supplies: spoils.supplies,
          items: spoils.items,
          bossNames: spoils.bossNames,
          xpGained: spoils.xpGained || undefined,
          questCompletedTitles: spoils.questCompletedTitles,
        });
      }
      return;
    }

    const current = this.getActiveCombatMember();
    if (current && (current.movesRemaining > 0 || !current.hasActed)) {
      return;
    }

    if (!this.selectNextReadyPartyMember()) {
      if (fromManualEndTurn && this.endedTurnUndoStack.length > 0) {
        this.awaitingRoundEndConfirm = true;
        this.state.combat.activeMemberId = null;
        const last = this.endedTurnUndoStack[this.endedTurnUndoStack.length - 1];
        this.addLog(
          `Ended ${last.memberName}'s turn with unused actions — press [Z] to Undo or [5] Finish Round.`,
          'warn'
        );
        return;
      }
      this.awaitingRoundEndConfirm = false;
      this.endedTurnUndoStack = [];
      if (this.state.combat.partyInitiative >= this.state.combat.monsterInitiative) {
        this.state.combat.phase = 'monsters';
        this.scheduleMonsterPhase(false);
      } else {
        this.startCombatRound();
      }
    }
  }

  private scheduleMonsterPhase(monstersWentFirst: boolean): void {
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
    }
    this.monsterTurnTimer = window.setTimeout(() => {
      this.monsterTurnTimer = null;
      this.runMonsterPhase(monstersWentFirst);
    }, 240);
  }

  private runMonsterPhase(monstersWentFirst: boolean): void {
    const floor = getCurrentFloor(this.state);
    if (!floor || !this.state.combat.active) return;

    // Tick lingering Fire & Gas hazard tiles on monsters AND living heroes!
    if (floor.hazards && floor.hazards.length > 0) {
      for (const h of floor.hazards) {
        if (h.kind === 'fire') {
          for (const m of floor.monsters) {
            if (m.alive && m.x === h.x && m.y === h.y) {
              const burn = rollDie(4);
              if ((m.regenPerRound ?? 0) > 0) m.fireSuppressedRounds = 2;
              this.vfx.spawnBurst(m.x, m.y, 10, ['#ff7b29', '#ffe580'], 60, 320);
              this.spawnFloat(m.x, m.y, `FLAME -${burn}`, '#ff7b29');
              this.addLog(`${m.name} burns in the blazing oil for ${burn} fire dmg!`, 'gold');
              this.damageMonster(m, burn);
            }
          }
          for (const p of floor.props ?? []) {
            if (p.kind === 'oil_barrel' && !p.used && p.x === h.x && p.y === h.y) {
              this.detonateOilBarrel(floor, p, 'Spreading flames');
            }
          }
          this.igniteConnectedWebs(floor, h.x, h.y, 'Spreading flames', 1);
        } else if (h.kind === 'web') {
          for (const m of floor.monsters) {
            if (m.alive && m.x === h.x && m.y === h.y) {
              m.heldRounds = Math.max(m.heldRounds ?? 0, 1);
            }
          }
        } else if (h.kind === 'gas') {
          for (const m of floor.monsters) {
            if (m.alive && !m.undead && m.x === h.x && m.y === h.y) {
              const choke = rollDie(4);
              this.spawnFloat(m.x, m.y, `GAS -${choke}`, '#7dff8e');
              this.addLog(`${m.name} chokes in the toxic gas cloud for ${choke} dmg!`, 'good');
              this.damageMonster(m, choke, false);
            }
          }
          for (const p of this.getLivingParty()) {
            if (p.x === h.x && p.y === h.y) {
              const choke = rollDie(3);
              this.spawnFloat(p.x, p.y, `GAS -${choke}`, '#7dff8e');
              this.addLog(`${p.name} coughs in the noxious gas (-${choke} HP)!`, 'warn');
              this.damagePartyMember(p, choke, 'Toxic Gas Cloud');
            }
          }
        }
        h.roundsLeft -= 1;
      }
      floor.hazards = floor.hazards.filter((h) => h.roundsLeft > 0);
    }

    for (const m of floor.monsters) {
      if (!m.alive || !m.fleeing) continue;
      this.advanceFleeingMonster(floor, m, 3);
    }

    const actors = this.getEngagedMonsters(floor);

    // Reusable B/X Monster Regeneration (Trolls +3 HP/round, Thouls +1 HP/round — halted by Fire/Oil!)
    for (const m of actors) {
      if (!m.alive || !m.regenPerRound || m.regenPerRound <= 0) continue;
      if ((m.fireSuppressedRounds ?? 0) > 0) {
        m.fireSuppressedRounds = Math.max(0, (m.fireSuppressedRounds ?? 0) - 1);
        this.addLog(`Scorching flames prevent ${m.name} from regenerating this round!`, 'good');
      } else if (m.hp < m.maxHp) {
        const healed = Math.min(m.regenPerRound, m.maxHp - m.hp);
        m.hp += healed;
        this.spawnFloat(m.x, m.y, `+${healed} REGEN!`, '#58c96b');
        this.addLog(`${m.name} knits its wounds (+${healed} HP — use Oil/Fire to halt regeneration)!`, 'warn');
      }
    }

    // Scripted Room Encounters for The Pit of Palimdybis!
    if (floor.blueprintId === 'pit_f2' && this.state.combat.round === 3 && !floor.scriptState?.waveTriggered) {
      const overseerEngaged = actors.some((a) => a.bossId === 'yellow_overseer_pit');
      if (overseerEngaged) {
        floor.scriptState ??= {};
        floor.scriptState.waveTriggered = true;
        const leader = this.getLeader();
        const anchor = actors.find((a) => a.bossId === 'yellow_overseer_pit') ?? actors[0];
        if (anchor && leader) {
          const rng = new SeededRng(hashSeed(this.state.world.seed, `pit_f2_wave:${this.state.combat.round}`));
          const spawnKinds: MonsterKind[] = ['cultist_gray', 'giant_tentacle'];
          let added = 0;
          for (const k of spawnKinds) {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
              const sx = anchor.x + dx;
              const sy = anchor.y + dy;
              if (
                floor.tiles[sy]?.[sx] === 'floor' &&
                !floor.monsters.some((om) => om.alive && om.x === sx && om.y === sy) &&
                !this.getLivingParty().some((p) => p.x === sx && p.y === sy)
              ) {
                const m = spawnMonster(k, sx, sy, rng);
                m.alerted = true;
                m.disposition = 'hostile';
                floor.monsters.push(m);
                this.spawnFloat(sx, sy, 'REINFORCEMENTS!', '#ff85d0');
                added += 1;
                break;
              }
            }
          }
          if (added > 0) {
            this.addLog(
              'ALARM! Cultists from the Harvesting Areas rush into the Recreation Hall as a Giant Tentacle surges up from the Pit!',
              'danger'
            );
          }
        }
      }
    }

    if (floor.blueprintId === 'pit_f4') {
      const warlock = actors.find((a) => a.bossId === 'blue_warlock_palimdybis' && a.alive);
      if (warlock) {
        floor.scriptState ??= {};
        if (!floor.scriptState.sacrificeResolved) {
          const left = (floor.scriptState.sacrificeCountdown ?? 4) - 1;
          floor.scriptState.sacrificeCountdown = left;
          if (left > 0) {
            this.addLog(
              `SACRIFICE COUNTDOWN: Pit-Dwellers drag the bound maiden toward the chasm edge — ${left} round(s) left to slay the High Warlock!`,
              'danger'
            );
          } else {
            floor.scriptState.sacrificeResolved = 'lost';
            this.addLog(
              'TOO LATE! The Pit-Dwellers hurl the maiden over the precipice into Palimdybis’s waiting tentacles!',
              'danger'
            );
          }
        }
      }
    }

    for (const m of actors) {
      if (!m.alive || m.asleep || this.isPartyWiped()) continue;

      if ((m.heldRounds ?? 0) > 0) {
        m.heldRounds = (m.heldRounds ?? 1) - 1;
        this.spawnFloat(m.x, m.y, 'HELD', '#ffe98a');
        continue;
      }
      if ((m.blindedRounds ?? 0) > 0) {
        m.blindedRounds = Math.max(0, (m.blindedRounds ?? 1) - 1);
      }

      const livingParty = this.getLivingParty();
      if (livingParty.length === 0) break;
      const visibleParty = livingParty.filter((p) => !p.invisible && !p.stealthed);
      const targetPool = visibleParty.length > 0 ? visibleParty : livingParty;

      // Surrender when surrounded by 2+ heroes!
      if (this.checkSurroundSurrender(floor, m)) {
        continue;
      }

      // Intelligent organized factions sound an alarm horn to pull real nearby unalerted allies into the fight!
      if (this.tryCallReinforcements(floor, m, actors.length, livingParty.length)) {
        continue;
      }

      const archetype = this.getMonsterAiArchetype(m);
      const isTaunted =
        (m.tauntedRounds ?? 0) > 0 &&
        Boolean(m.tauntedById) &&
        targetPool.some((p) => p.id === m.tauntedById);
      const target = this.pickMonsterCombatTarget(floor, m, targetPool, archetype);
      const bestDist = Math.abs(target.x - m.x) + Math.abs(target.y - m.y);
      if ((m.tauntedRounds ?? 0) > 0) {
        m.tauntedRounds = Math.max(0, (m.tauntedRounds ?? 1) - 1);
        if (m.tauntedRounds === 0) m.tauntedById = undefined;
      }

      // Enemy Ritual Channeling & Special Turn Actions!
      if (m.special === 'summon_tentacle' && !this.getWorldFlag('pit_control_tentacle')) {
        const activeTentacles = floor.monsters.filter((om) => om.alive && om.kind === 'giant_tentacle').length;
        const maxTentacles = m.bossId === 'blue_warlock_palimdybis' ? 3 : 1;
        if ((m.channelingRounds ?? 0) > 0) {
          m.channelingRounds = 0;
          if (activeTentacles < maxTentacles) {
            const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]
              .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
              .find(
                (pt) =>
                  floor.tiles[pt.y]?.[pt.x] &&
                  isWalkableTile(floor.tiles[pt.y][pt.x]) &&
                  !floor.monsters.some((om) => om.alive && om.x === pt.x && om.y === pt.y) &&
                  !livingParty.some((p) => p.x === pt.x && p.y === pt.y)
              );
            if (spot) {
              const rng = new SeededRng(hashSeed(this.state.world.seed, `tentacle:${m.id}:${this.state.combat.round}`));
              const tent = spawnMonster('giant_tentacle', spot.x, spot.y, rng);
              tent.alerted = true;
              floor.monsters.push(tent);
              sfx.play('magic');
              this.vfx.spawnBurst(spot.x, spot.y, 14, ['#ff85d0', '#b784ff'], 80, 340);
              this.spawnFloat(spot.x, spot.y, 'TENTACLE!', '#ff85d0');
              this.addLog(
                `${m.name} completes the dark chant — a GIANT TENTACLE OF PALIMDYBIS erupts beside ${target.name}! (Deal 5+ dmg in one hit to make it recoil!)`,
                'danger'
              );
              continue;
            }
          }
        } else if (activeTentacles < maxTentacles && bestDist >= 2 && rollDie(3) === 1) {
          m.channelingRounds = 1;
          this.spawnFloat(m.x, m.y, 'CHANTING...', '#ff85d0');
          this.addLog(
            `${m.name} raises tentacled arms and begins CHANTING a summoning ritual! (Hit them to interrupt!)`,
            'warn'
          );
          continue;
        }
      }

      if (m.special === 'hatch_toan') {
        const nearbyEgg = (floor.props ?? []).find(
          (pr) => pr.kind === 'toan_egg' && !pr.used && Math.abs(pr.x - m.x) + Math.abs(pr.y - m.y) <= 2
        );
        if (nearbyEgg) {
          nearbyEgg.used = true;
          const rng = new SeededRng(hashSeed(this.state.world.seed, `hatch:${nearbyEgg.id}`));
          const toan = spawnMonster('toan', nearbyEgg.x, nearbyEgg.y, rng);
          toan.alerted = true;
          floor.monsters.push(toan);
          sfx.play('trap');
          this.vfx.spawnBurst(nearbyEgg.x, nearbyEgg.y, 14, ['#7dff8e', '#ff85d0'], 80, 340);
          this.spawnFloat(nearbyEgg.x, nearbyEgg.y, 'TOAN HATCHED!', '#7dff8e');
          this.addLog(
            `${m.name} slashes open a pulsing Incubation Egg — a BLUBBERY TOAN spills onto the flagstones!`,
            'danger'
          );
          continue;
        }
      }

      if (m.special === 'gravel_cone' && Math.hypot(target.x - m.x, target.y - m.y) <= 4.2 && rollDie(2) === 1) {
        const coneTargets = targetPool
          .filter((p) => Math.hypot(p.x - m.x, p.y - m.y) <= 4.2 && hasLineOfSight(floor, m.x, m.y, p.x, p.y))
          .slice(0, 2);
        if (coneTargets.length > 0) {
          sfx.play('crit');
          this.vfx.triggerShake(5, 220);
          for (const ct of coneTargets) {
            this.spawnEffect('spell_arc', m.x, m.y, ct.x, ct.y, '#d9a441', 260);
            const save = this.rollSavingThrow(ct, 'breath');
            const raw = rollDie(6) + 1;
            const dmg = save.passed ? Math.max(1, Math.floor(raw / 2)) : raw;
            this.spawnFloat(ct.x, ct.y, `GRAVEL -${dmg}`, '#d9a441');
            this.addLog(
              `${m.name} blasts a cone of razor-sharp gravel at ${ct.name} (${save.passed ? 'Saved — half' : 'Failed Save'}: ${dmg} dmg)!`,
              'danger'
            );
            this.damagePartyMember(ct, dmg, `${m.name} Gravel Fusillade`, true);
          }
          continue;
        }
      }

      // Shrieker Fungus: piercingly shrieks when approached with light, alerting nearby foes & drawing wandering monsters!
      if (m.special === 'shriek_alarm') {
        sfx.play('trap');
        this.vfx.triggerShake(4, 180);
        this.spawnFloat(m.x, m.y, 'SHRIEEEK!!', '#ff85d0');
        this.emitDungeonNoise(floor, m.x, m.y, 12, false);
        this.addLog(
          `${m.name} emits a deafening, ear-splitting SHRIEK! Its alarm echoes across the caverns!`,
          'danger'
        );
        if (rollDie(2) === 1) {
          this.spawnWanderingPatrol(floor);
        }
        continue;
      }

      // Check if a Rival-Faction monster is closer in LOS (3-way dungeon melee!)
      const myFac = this.getMonsterFaction(m);
      let rivalTarget: MonsterEntity | null = null;
      let rivalDist = bestDist;
      for (const other of floor.monsters) {
        if (!other.alive || other.id === m.id) continue;
        if (!areFactionsRival(myFac, this.getMonsterFaction(other))) continue;
        const d = Math.abs(other.x - m.x) + Math.abs(other.y - m.y);
        if (d < rivalDist && Math.hypot(other.x - m.x, other.y - m.y) <= 6 && hasLineOfSight(floor, m.x, m.y, other.x, other.y)) {
          rivalDist = d;
          rivalTarget = other;
        }
      }

      if (rivalTarget) {
        for (let step = 0; step < 2; step++) {
          if (Math.abs(rivalTarget.x - m.x) + Math.abs(rivalTarget.y - m.y) <= 1) break;
          if (!this.stepMonsterToward(floor, m, rivalTarget.x, rivalTarget.y)) break;
        }
        if (Math.abs(rivalTarget.x - m.x) + Math.abs(rivalTarget.y - m.y) === 1 && m.alive && rivalTarget.alive) {
          this.resolveMonsterVsMonsterAttack(floor, m, rivalTarget);
        }
        continue;
      }

      // Ranged Skirmisher / Caster Kiting: if adjacent to a melee hero and NOT taunted, step back 1-2 open tiles before firing!
      const nearestHeroDist = Math.min(
        ...livingParty.map((p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y))
      );
      if (archetype === 'skirmisher' && !isTaunted && nearestHeroDist === 1 && m.range >= 3) {
        this.tryStepMonsterKite(floor, m, target, livingParty);
      }

      // Ranged monster (e.g. Goblin Archer, Cult Warlock) shoots if in range with LOS!
      const euclid = Math.hypot(target.x - m.x, target.y - m.y);
      if (
        m.range > 1 &&
        euclid <= m.range &&
        euclid > 1.2 &&
        hasLineOfSight(floor, m.x, m.y, target.x, target.y)
      ) {
        this.executeMonsterAttack(m, target, true);
        continue;
      }

      // Tactician flank-square goal: intelligent melee foes seek a Rear or Surround square around their target!
      const flankGoal =
        archetype === 'tactician' && m.range <= 1
          ? this.pickBestFlankTile(floor, m, target)
          : null;
      const goalX = flankGoal ? flankGoal.x : target.x;
      const goalY = flankGoal ? flankGoal.y : target.y;

      // Melee / positioning step toward chosen target (or flanking square)
      for (let step = 0; step < 3; step++) {
        const distToTarget = Math.abs(target.x - m.x) + Math.abs(target.y - m.y);
        if (flankGoal && m.x === flankGoal.x && m.y === flankGoal.y) break;
        if (!flankGoal && distToTarget <= 1) break;
        if (
          m.range > 1 &&
          Math.hypot(target.x - m.x, target.y - m.y) <= m.range &&
          hasLineOfSight(floor, m.x, m.y, target.x, target.y)
        ) {
          break;
        }
        const moved = this.stepMonsterToward(floor, m, goalX, goalY, false, Boolean(flankGoal));
        if (!moved) {
          // If flank tile became blocked, fall back to stepping straight at the target
          if (flankGoal && distToTarget > 1) {
            if (!this.stepMonsterToward(floor, m, target.x, target.y)) break;
          } else {
            break;
          }
        }
      }

      if (Math.abs(target.x - m.x) + Math.abs(target.y - m.y) === 1 && target.alive) {
        this.executeMonsterAttack(m, target, false);
      } else if (
        m.range > 1 &&
        Math.hypot(target.x - m.x, target.y - m.y) <= m.range &&
        hasLineOfSight(floor, m.x, m.y, target.x, target.y) &&
        target.alive
      ) {
        this.executeMonsterAttack(m, target, true);
      } else {
        // Fallback: if our preferred target was unreachable, swing at any adjacent hero!
        const adjHero = targetPool.find((p) => p.alive && Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1);
        if (adjHero) {
          this.executeMonsterAttack(m, adjHero, false);
        }
      }
    }

    // Allow incited truce allies & background rivals to clash during combat rounds too!
    this.tickDungeonEcology(floor);

    this.recomputeVisibility();

    if (this.isPartyWiped()) {
      this.resetCombatState();
      this.addLog('TOTAL PARTY WIPE! Every hero has fallen.', 'danger');
      this.emit();
      return;
    }

    if (this.getEngagedMonsters(floor).length === 0) {
      this.resetCombatState();
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 1;
      const mom = getDelveMomentum(this.state.delveStreak);
      this.addLog(`Combat ends — all hostiles defeated or routed! (Delve Momentum: ${mom.label})`, 'gold');
      this.emit();
      return;
    }

    if (monstersWentFirst) {
      this.state.combat.phase = 'party';
      if (!this.selectNextReadyPartyMember()) {
        this.startCombatRound();
      }
    } else {
      this.startCombatRound();
    }
    this.emit();
  }

  private getMonsterAiArchetype(m: MonsterEntity): 'mindless' | 'skirmisher' | 'tactician' {
    const fac = this.getMonsterFaction(m);
    if (
      (m.undead && !m.boss) ||
      fac === 'ooze' ||
      fac === 'vermin' ||
      m.kind === 'living_statue' ||
      m.kind === 'king_statue' ||
      m.kind === 'bone_golem' ||
      m.kind === 'wood_golem' ||
      m.kind === 'rock_man' ||
      m.kind === 'archer_bush' ||
      m.kind === 'vampire_rose'
    ) {
      return 'mindless';
    }
    if (m.range >= 3) {
      return 'skirmisher';
    }
    if (m.boss || fac === 'goblinoid' || fac === 'humanoid' || fac === 'cult' || fac === 'giant') {
      return 'tactician';
    }
    return 'mindless';
  }

  private pickMonsterCombatTarget(
    floor: DungeonFloor,
    m: MonsterEntity,
    targetPool: PartyMember[],
    archetype: 'mindless' | 'skirmisher' | 'tactician'
  ): PartyMember {
    // 1. Taunt Override: forced to lock onto the taunting Fighter/Elf/Dwarf!
    if ((m.tauntedRounds ?? 0) > 0 && m.tauntedById) {
      const taunter = targetPool.find((p) => p.id === m.tauntedById && p.alive);
      if (taunter) return taunter;
    }

    // 2. Mindless / Beasts / Undead / Oozes: relentless closest-target pursuit
    if (archetype === 'mindless') {
      let best = targetPool[0];
      let bestDist = Infinity;
      for (const p of targetPool) {
        const d = Math.abs(p.x - m.x) + Math.abs(p.y - m.y);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    }

    const enc = computePartyEncumbrance(this.state);
    const darkAcPen = this.isPartyInDarkness() ? -2 : 0;
    const maxHeroLv = Math.max(1, ...this.getLivingHeroes().map((h) => h.level));
    const lowTierRookieFight = maxHeroLv <= 1 && m.hitDice <= 1 && !m.boss && !m.bossId;

    // 3. Ranged Skirmishers & Casters: prioritize back-row casters, low-AC & wounded targets in LOS!
    // (For Level 1 bands facing 1 HD grunts, tone down back-row sniping so frontline Fighters can screen!)
    if (archetype === 'skirmisher') {
      let best = targetPool[0];
      let bestScore = -Infinity;
      for (const p of targetPool) {
        const euclid = Math.hypot(p.x - m.x, p.y - m.y);
        const manhattan = Math.abs(p.x - m.x) + Math.abs(p.y - m.y);
        const inShot = euclid <= m.range && hasLineOfSight(floor, m.x, m.y, p.x, p.y);
        const ac = getMemberAc(p, m.large, enc.acPenalty + darkAcPen, this.isMemberHoldingOffhandTorch(p));

        let score = 0;
        if (inShot) score += 20;
        if (lowTierRookieFight) {
          if (p.heroClass === 'magic-user') score += 4;
          else if (p.heroClass === 'cleric') score += 3;
          score += Math.max(0, 16 - ac) * 0.6;
          score -= manhattan * 3.8;
          score += Math.random() * 7;
        } else {
          if (p.heroClass === 'magic-user') score += 16;
          else if (p.heroClass === 'cleric') score += 12;
          else if (p.heroClass === 'thief' || p.heroClass === 'halfling') score += 9;
          else if (p.kind === 'hireling') score += 8;

          score += Math.max(0, 17 - ac) * 2.1;
          const missingFrac = 1 - p.hp / Math.max(1, p.maxHp);
          score += missingFrac * 14;
          if (p.hp <= m.damageSides) score += 6;
          if (p.guarding) score -= 7;
          score -= manhattan * 1.4;
          score += Math.random() * 5;
        }

        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
      return best;
    }

    // 4. Intelligent Melee & Boss Tacticians: weigh distance, low-AC/wounded openings, and flank opportunities!
    let best = targetPool[0];
    let bestScore = -Infinity;
    for (const p of targetPool) {
      const manhattan = Math.abs(p.x - m.x) + Math.abs(p.y - m.y);
      const ac = getMemberAc(p, m.large, enc.acPenalty + darkAcPen, this.isMemberHoldingOffhandTorch(p));
      let score = -manhattan * (lowTierRookieFight ? 7.5 : 4.5);
      if (lowTierRookieFight) {
        score += Math.max(0, 15 - ac) * 0.4;
        score += Math.random() * 6;
      } else {
        score += Math.max(0, 16 - ac) * 1.4;
        score += (1 - p.hp / Math.max(1, p.maxHp)) * 10;
        if (p.hp <= m.damageSides) score += 5;
        if (p.guarding) score -= 4;
        if (this.pickBestFlankTile(floor, m, p)) score += 4;
        score += Math.random() * 4;
      }
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  private tryStepMonsterKite(
    floor: DungeonFloor,
    m: MonsterEntity,
    target: PartyMember,
    livingParty: PartyMember[]
  ): boolean {
    if (m.kind === 'sirenflower') return false;
    const occupiedMonsters = new Set(
      floor.monsters.filter((o) => o.alive && o.id !== m.id).map((o) => `${o.x},${o.y}`)
    );
    const occupiedParty = new Set(livingParty.map((p) => `${p.x},${p.y}`));

    let stepped = false;
    for (let k = 0; k < 2; k++) {
      let bestTile: { x: number; y: number; score: number } | null = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = m.x + dx;
        const ny = m.y + dy;
        const key = `${nx},${ny}`;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile || !isWalkableTile(tile)) continue;
        if (occupiedMonsters.has(key) || occupiedParty.has(key)) continue;

        const minPartyDist = Math.min(
          ...livingParty.map((p) => Math.abs(p.x - nx) + Math.abs(p.y - ny))
        );
        const euclidTarget = Math.hypot(target.x - nx, target.y - ny);
        const hasLos = euclidTarget <= m.range && hasLineOfSight(floor, nx, ny, target.x, target.y);
        if (minPartyDist <= 1 && k === 0) continue;

        const score = minPartyDist * 5 + (hasLos ? 16 : -10) - Math.abs(euclidTarget - Math.min(m.range, 4));
        if (!bestTile || score > bestTile.score) {
          bestTile = { x: nx, y: ny, score };
        }
      }
      if (!bestTile) break;
      m.facing = this.computeFacing(m.x, m.y, bestTile.x, bestTile.y, m.facing);
      m.x = bestTile.x;
      m.y = bestTile.y;
      stepped = true;
      this.checkMonsterStepTrap(floor, m);
      if (!m.alive) break;
      const nowMinDist = Math.min(
        ...livingParty.map((p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y))
      );
      if (nowMinDist >= 2 && hasLineOfSight(floor, m.x, m.y, target.x, target.y)) break;
    }
    return stepped;
  }

  private pickBestFlankTile(
    floor: DungeonFloor,
    m: MonsterEntity,
    target: PartyMember
  ): { x: number; y: number } | null {
    const occupiedMonsters = new Set(
      floor.monsters.filter((o) => o.alive && o.id !== m.id).map((o) => `${o.x},${o.y}`)
    );
    const occupiedParty = new Set(this.getLivingParty().map((p) => `${p.x},${p.y}`));

    let best: { x: number; y: number; score: number } | null = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const sx = target.x + dx;
      const sy = target.y + dy;
      const key = `${sx},${sy}`;
      const tile = floor.tiles[sy]?.[sx];
      if (!tile || !isWalkableTile(tile)) continue;
      if (occupiedParty.has(key)) continue;
      if (occupiedMonsters.has(key)) continue;

      const dist = Math.abs(sx - m.x) + Math.abs(sy - m.y);
      if (dist > 4) continue;

      let score = -dist * 2.5;
      if (this.isAttackingFromBehind(sx, sy, target.x, target.y, target.facing)) {
        score += 11;
      }
      // Bonus for opposite-side pincer with an allied monster!
      const oppKey = `${target.x - dx},${target.y - dy}`;
      if (occupiedMonsters.has(oppKey)) {
        score += 5;
      }
      if (!best || score > best.score) {
        best = { x: sx, y: sy, score };
      }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  private executeMonsterAttack(m: MonsterEntity, target: PartyMember, ranged: boolean): void {
    const floor = getCurrentFloor(this.state);
    m.facing = this.computeFacing(m.x, m.y, target.x, target.y, m.facing);
    const d20 = rollDie(20);
    const bloodMoonBonus = m.undead && this.hasWorldEffect('blood_moon') ? 1 : 0;
    const outnumberedBonus = floor && this.isPartyOutnumbered(floor) ? 1 : 0;
    const blindPenalty = (m.blindedRounds ?? 0) > 0 ? -4 : 0;
    let atk = m.attackBonus + bloodMoonBonus + outnumberedBonus + blindPenalty;
    const tactTags: string[] = [];
    if (outnumberedBonus > 0) {
      tactTags.push('SWARM +1');
    }
    if (blindPenalty < 0) {
      tactTags.push('BLINDED -4');
    }

    if (!ranged) {
      if (this.isAttackingFromBehind(m.x, m.y, target.x, target.y, target.facing)) {
        atk += 2;
        tactTags.push('REAR +2');
      }
      const adjAllies = this.countAdjacentAlliesAroundTarget(m.id, target.x, target.y, false, floor);
      if (adjAllies > 0) {
        atk += adjAllies;
        tactTags.push(`FLANK +${adjAllies}`);
      }
    }

    const enc = computePartyEncumbrance(this.state);
    const darkAcPen = this.isPartyInDarkness() ? -2 : 0;
    const targetHoldingTorch = this.isMemberHoldingOffhandTorch(target);
    const targetAc = getMemberAc(target, m.large, enc.acPenalty + darkAcPen, targetHoldingTorch);
    const hit = d20 === 20 || (d20 !== 1 && d20 + atk >= targetAc);

    this.vfx.addEntityBump(m.id, m.x, m.y, target.x, target.y, 6);

    if (ranged) {
      this.spawnEffect('spell_arc', m.x, m.y, target.x, target.y, '#ff9447', 240);
      // Protection from Normal Missiles completely deflects mundane arrows, darts, boulders & thrown weapons!
      const isMagicalRanged =
        Boolean(m.boss) ||
        m.kind === 'cultist_blue' ||
        m.kind === 'cultist_yellow' ||
        m.kind === 'witch_sister' ||
        m.kind === 'crone_of_chaos' ||
        m.kind === 'banshee' ||
        m.kind === 'red_dragon' ||
        m.kind === 'green_dragon' ||
        m.kind === 'black_dragon';
      if ((target.protNormalMissilesRounds ?? 0) > 0 && !isMagicalRanged) {
        sfx.play('magic');
        this.vfx.spawnBurst(target.x, target.y, 10, ['#67dcff', '#ffffff'], 70, 280);
        this.spawnFloat(target.x, target.y, 'MISSILE WARD!', '#67dcff');
        this.addLog(
          `PROTECTION FROM NORMAL MISSILES! ${m.name}'s missile bounces harmlessly off ${target.name}'s arcane ward!`,
          'magic'
        );
        return;
      }
    }

    if (!hit) {
      sfx.play('miss');
      this.spawnFloat(target.x, target.y, 'BLOCKED', '#9aa7b8');
      this.addLog(
        `${m.name} ${ranged ? 'shoots wide of' : 'misses'} ${target.name} (${d20}+${atk} vs AC ${targetAc})${tactTags.length > 0 ? ` [${tactTags.join(' · ')}]` : ''}.`,
        'normal'
      );
      return;
    }

    // Mirror Image absorbs an incoming hit by shattering one phantom decoy!
    if ((target.mirrorImages ?? 0) > 0) {
      target.mirrorImages = (target.mirrorImages ?? 1) - 1;
      sfx.play('magic');
      this.vfx.spawnBurst(target.x, target.y, 12, ['#67dcff', '#ffffff', '#b784ff'], 70, 320);
      this.spawnFloat(target.x, target.y, 'IMAGE POP!', '#67dcff');
      this.addLog(
        `${m.name} strikes a MIRROR IMAGE of ${target.name} — the illusion shatters (${target.mirrorImages} left)!`,
        'magic'
      );
      return;
    }

    const dmg = rollDie(m.damageSides);
    const landed = this.damagePartyMember(target, dmg, m.name, true, (finalDmg) => {
      sfx.play(m.boss ? 'crit' : 'hit');
      this.vfx.addEntityBump(target.id, m.x, m.y, target.x, target.y, 6);
      this.vfx.spawnSlash(m.x, m.y, target.x, target.y, Boolean(m.boss), '#ff6e59');
      this.spawnEffect('hit_flash', target.x, target.y, target.x, target.y, '#ff4d4d', 260);
      this.spawnFloat(target.x, target.y, `-${finalDmg}`, '#ff5c5c');
      this.addLog(
        `${m.name} ${ranged ? 'shoots' : 'strikes'} ${target.name} (${d20}+${atk} vs AC ${targetAc}) for ${finalDmg} dmg!${tactTags.length > 0 ? ` [${tactTags.join(' · ')}]` : ''}`,
        'danger'
      );
    });
    if (!landed) {
      // Shield Splintered / Magic Shield Discharged — blow and on-hit riders completely cancelled!
      return;
    }

    if (!target.alive || !m.special) return;

    // Classic B/X Monster Special Abilities + Saving Throws!
    if (m.special === 'paralyze') {
      if (target.heroClass === 'elf') {
        this.spawnFloat(target.x, target.y, 'ELF IMMUNE!', '#67dcff');
        this.addLog(`${target.name} is immune to Ghoul paralysis!`, 'good');
      } else if ((target.protEvilRounds ?? 0) > 0) {
        this.spawnFloat(target.x, target.y, 'WARDED!', '#ffe98a');
        this.addLog(`Protection from Evil wards off ${m.name}'s paralyzing touch on ${target.name}!`, 'magic');
      } else {
        const save = this.rollSavingThrow(target, 'paralysisStone');
        if (save.passed) {
          this.addLog(`${target.name} SAVES vs Paralysis (${save.roll} vs ${save.target})!`, 'good');
        } else {
          target.paralyzedRounds = 2;
          this.spawnFloat(target.x, target.y, 'PARALYZED!', '#c89bff');
          this.addLog(
            `${target.name} fails Save vs Paralysis (${save.roll} vs ${save.target}) — frozen for 2 rounds!`,
            'danger'
          );
        }
      }
    } else if (m.special === 'poison') {
      if (this.isMemberPoisonImmune(target)) {
        this.spawnFloat(target.x, target.y, 'VENOMWARD!', '#7dffb2');
        this.addLog(`${target.name}'s Venomward armor neutralizes ${m.name}'s venom!`, 'good');
      } else {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (save.passed) {
          this.addLog(`${target.name} SAVES vs Venom (${save.roll} vs ${save.target})!`, 'good');
        } else {
          const venom = rollDie(4);
          target.poisoned = true;
          this.spawnFloat(target.x, target.y, `VENOM -${venom}!`, '#6be04c');
          this.addLog(
            `${target.name} fails Save vs Poison (${save.roll} vs ${save.target}) — +${venom} venom dmg & POISONED!`,
            'danger'
          );
          this.damagePartyMember(target, venom, `${m.name} Venom`);
        }
      }
    } else if (m.special === 'petrify_gaze') {
      const save = this.rollSavingThrow(target, 'paralysisStone');
      if (save.passed) {
        this.addLog(`${target.name} averts their eyes from ${m.name}'s petrifying gaze (${save.roll} vs ${save.target})!`, 'good');
      } else {
        const stoneDmg = rollDie(6);
        target.paralyzedRounds = 2;
        this.spawnFloat(target.x, target.y, `STONE -${stoneDmg}!`, '#b8c4d9');
        this.addLog(
          `PETRIFYING GAZE! ${target.name} stiffens into creeping stone (${save.roll} vs ${save.target}: -${stoneDmg} HP & paralyzed 2 rounds)!`,
          'danger'
        );
        this.damagePartyMember(target, stoneDmg, `${m.name} Petrifying Gaze`);
      }
    } else if (m.special === 'blind_coals') {
      const save = this.rollSavingThrow(target, 'breath');
      if (!save.passed) {
        target.blindedRounds = 2;
        this.spawnFloat(target.x, target.y, 'BLINDED!', '#ff7b29');
        this.addLog(
          `${m.name} hurls glowing coals into ${target.name}'s face (${save.roll} vs ${save.target}) — BLINDED (-4 ATK) for 2 rounds!`,
          'danger'
        );
      }
    } else if (m.special === 'psionic_maw') {
      const save = this.rollSavingThrow(target, 'spells');
      if (save.passed) {
        this.addLog(`${target.name} resists the Devil Toad's psionic lethargy (${save.roll} vs ${save.target})!`, 'good');
      } else {
        const crush = rollDie(6);
        target.paralyzedRounds = 1;
        this.spawnFloat(target.x, target.y, `PSIONIC -${crush}!`, '#c89bff');
        this.addLog(
          `PSIONIC MAW! ${m.name} overwhelms ${target.name}'s mind (${save.roll} vs ${save.target}: -${crush} crush dmg & stunned 1 round)!`,
          'danger'
        );
        this.damagePartyMember(target, crush, `${m.name} Psionic Maw`);
      }
    } else if (m.special === 'drain_stamina') {
      const save = this.rollSavingThrow(target, 'deathPoison');
      if (!save.passed) {
        const drain = rollDie(4);
        this.spawnFloat(target.x, target.y, `SUFFOCATE -${drain}`, '#67dcff');
        this.addLog(
          `${m.name}'s ghostly grip drains ${target.name}'s breath (${save.roll} vs ${save.target}: -${drain} extra dmg)!`,
          'danger'
        );
        this.damagePartyMember(target, drain, `${m.name} Suffocating Chill`);
      }
    } else if (m.special === 'assassin_venom') {
      if (this.isMemberPoisonImmune(target)) {
        this.spawnFloat(target.x, target.y, 'VENOMWARD!', '#7dffb2');
      } else {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          const venom = rollDie(6);
          target.poisoned = true;
          this.spawnFloat(target.x, target.y, `PIT VENOM -${venom}!`, '#b784ff');
          this.addLog(
            `VENOM OF PALIMDYBIS! ${target.name} fails Save vs Poison (${save.roll} vs ${save.target}: -${venom} dmg & POISONED)!`,
            'danger'
          );
          this.damagePartyMember(target, venom, 'Venom of Palimdybis');
        }
      }
    } else if (m.special === 'stench') {
      if (!this.isMemberPoisonImmune(target)) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          target.stenchedRounds = 4;
          this.spawnFloat(target.x, target.y, 'STENCH -2 ATK', '#8fff6b');
          this.addLog(
            `${m.name}'s revolting musk overwhelms ${target.name} (${save.roll} vs ${save.target}) — -2 Attack for 4 rounds!`,
            'warn'
          );
        }
      }
    } else if (m.special === 'blood_drain') {
      const drain = rollDie(3);
      m.hp = Math.min(m.maxHp, m.hp + drain);
      this.spawnFloat(target.x, target.y, `DRAIN -${drain}!`, '#ff5c5c');
      this.addLog(`${m.name} latches onto ${target.name} and drains ${drain} additional blood HP!`, 'danger');
      this.damagePartyMember(target, drain, `${m.name} Blood Drain`);
    } else if (m.special === 'disease') {
      if (!this.isMemberPoisonImmune(target) && rollDie(4) === 1) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          target.diseased = true;
          this.spawnFloat(target.x, target.y, 'DISEASED!', '#8fff6b');
          this.addLog(
            `${target.name} contracts rat-bite fever (${save.roll} vs ${save.target})! Cure with an Antidote or at the Chapel.`,
            'warn'
          );
        }
      }
    } else if (m.special === 'weak_poison') {
      if (!this.isMemberPoisonImmune(target)) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (save.roll + 4 < save.target) {
          const sick = rollDie(3);
          target.stenchedRounds = 3;
          this.spawnFloat(target.x, target.y, `SICK -${sick}`, '#6be04c');
          this.addLog(
            `${m.name}'s mildly venomous bite sickens ${target.name} (-${sick} HP & -2 ATK for 3 rounds)!`,
            'warn'
          );
          this.damagePartyMember(target, sick, `${m.name} Bite`);
        }
      }
    } else if (m.special === 'ooze_dissolve') {
      const acid = rollDie(3);
      this.spawnFloat(target.x, target.y, `CORRODE -${acid}!`, '#8fff6b');
      this.addLog(`${m.name}'s caustic slime burns ${target.name} for +${acid} corrosive dmg! (Use Fire/Oil!)`, 'danger');
      this.damagePartyMember(target, acid, `${m.name} Acid`);
    } else if (m.special === 'engulf_paralyze') {
      const save = this.rollSavingThrow(target, 'paralysisStone');
      if (!save.passed) {
        const acid = rollDie(4);
        target.paralyzedRounds = 2;
        this.spawnFloat(target.x, target.y, `ENGULF -${acid}!`, '#62e5ff');
        this.addLog(`GELATINOUS CUBE! ${target.name} is engulfed & paralyzed 2 rounds (-${acid} acid dmg)!`, 'danger');
        this.damagePartyMember(target, acid, 'Gelatinous Cube Acid');
      }
    } else if (m.special === 'hug_claw') {
      if (rollDie(2) === 1) {
        const hug = rollDie(4) + 1;
        this.spawnFloat(target.x, target.y, `BEAR HUG -${hug}!`, '#ff6e59');
        this.addLog(`${m.name} wraps ${target.name} in a crushing owlbear hug for +${hug} extra dmg!`, 'danger');
        this.damagePartyMember(target, hug, 'Owlbear Hug');
      }
    } else if (m.special === 'gore_charge') {
      if (rollDie(3) === 1) {
        const gore = rollDie(6);
        this.spawnFloat(target.x, target.y, `GORE -${gore}!`, '#ff5c5c');
        this.addLog(`${m.name} lowers its horns and GORES ${target.name} for +${gore} brutal dmg!`, 'danger');
        this.damagePartyMember(target, gore, 'Minotaur Gore');
      }
    } else if (m.special === 'pounce') {
      if (rollDie(2) === 1) {
        const rake = rollDie(4);
        this.spawnFloat(target.x, target.y, `RAKE -${rake}!`, '#ff9447');
        this.addLog(`${m.name} rakes ${target.name} with its hind claws for +${rake} dmg!`, 'danger');
        this.damagePartyMember(target, rake, 'Mountain Lion Rake');
      }
    } else if (m.special === 'corrode_acid') {
      const acid = rollDie(6);
      this.spawnFloat(target.x, target.y, `OOZE ACID -${acid}!`, '#8fff6b');
      this.addLog(`${m.name}'s gray ooze sizzles across ${target.name}'s armor (+${acid} acid dmg)!`, 'danger');
      this.damagePartyMember(target, acid, 'Gray Ooze Acid');
    } else if (m.special === 'snake_staff') {
      const save = this.rollSavingThrow(target, 'spells');
      if (!save.passed) {
        target.paralyzedRounds = 2;
        this.spawnFloat(target.x, target.y, 'SNAKE COIL!', '#8fff6b');
        this.addLog(`SNAKE STAFF! ${m.name}'s staff transforms into a giant serpent, coiling tightly around ${target.name} (held 2 rounds)!`, 'danger');
      }
    } else if (m.special === 'medusa_gaze') {
      const save = this.rollSavingThrow(target, 'paralysisStone');
      if (save.passed) {
        this.addLog(`${target.name} averts their eyes from the Medusa's petrifying gaze (${save.roll} vs ${save.target})!`, 'good');
      } else {
        target.petrified = true;
        target.paralyzedRounds = 99;
        this.spawnFloat(target.x, target.y, 'TURNED TO STONE!', '#dbe4f0');
        this.addLog(
          `MEDUSA'S GAZE!! ${target.name} fails Save vs Stone (${save.roll} vs ${save.target}) and PETRIFIES into solid marble! (Cure with Potion of Stone to Flesh or at Town Chapel!)`,
          'danger'
        );
      }
    } else if (m.special === 'tentacle_grab') {
      if (rollDie(2) === 1) {
        const squeeze = rollDie(4);
        this.spawnFloat(target.x, target.y, `TENTACLE -${squeeze}!`, '#59a653');
        const save = this.rollSavingThrow(target, 'paralysisStone');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
          this.addLog(`DECAPUS GRAB! Ten hairy tentacles hoist ${target.name} (-${squeeze} squeeze dmg & pinned 1 round)!`, 'danger');
        } else {
          this.addLog(`${m.name}'s tentacles lash ${target.name} for +${squeeze} crushing dmg!`, 'warn');
        }
        this.damagePartyMember(target, squeeze, 'Decapus Tentacles');
      }
    } else if (m.special === 'thorn_spray') {
      const bleed = rollDie(3);
      this.spawnFloat(target.x, target.y, `THORNS -${bleed}!`, '#59a653');
      this.addLog(`${m.name} fires a whistling spray of jagged thorns into ${target.name} (+${bleed} dmg — burn it with Oil/Fire!)`, 'warn');
      this.damagePartyMember(target, bleed, 'Archer Bush Thorns');
    } else if (m.special === 'hypnotic_drain') {
      const save = this.rollSavingThrow(target, 'spells');
      const drain = rollDie(4);
      m.hp = Math.min(m.maxHp, m.hp + drain);
      if (!save.passed) {
        target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
        this.spawnFloat(target.x, target.y, `BLOOD DRAIN -${drain}!`, '#ff6e59');
        this.addLog(`VAMPIRE ROSE! Sweet hypnotic scent entrances ${target.name} (held 1 round) while thorns drink ${drain} HP!`, 'danger');
      } else {
        this.spawnFloat(target.x, target.y, `DRAIN -${drain}!`, '#ff6e59');
        this.addLog(`${m.name}'s crimson thorns siphon ${drain} HP from ${target.name} (healing the rose)!`, 'warn');
      }
      this.damagePartyMember(target, drain, 'Vampire Rose');
    } else if (m.special === 'locust_spit') {
      const floor = getCurrentFloor(this.state);
      if (floor) this.emitDungeonNoise(floor, m.x, m.y, 8, false);
      if (!this.isMemberPoisonImmune(target) && rollDie(2) === 1) {
        target.stenchedRounds = Math.max(target.stenchedRounds ?? 0, 2);
        this.spawnFloat(target.x, target.y, 'NAUSEA SPIT!', '#d4b42c');
        this.addLog(`CAVE LOCUST! Shrieks an alarm and spits foul brown ichor on ${target.name} (-2 ATK for 2 rounds)!`, 'warn');
      }
    } else if (m.special === 'iron_absorb') {
      const hasMagic = (target.weaponMagicBonus ?? 0) > 0;
      if (!hasMagic && rollDie(2) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
          this.spawnFloat(target.x, target.y, 'WEAPON STUCK!', '#dbe4f0');
          this.addLog(`LIVING IRON STATUE! ${target.name}'s non-magical blade fuses briefly into the iron body (struggling to wrench free for 1 round)!`, 'warn');
        }
      }
    } else if (m.special === 'blind_spit') {
      if (!this.isMemberPoisonImmune(target)) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          target.blindedRounds = Math.max(target.blindedRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'BLINDED!', '#8fff6b');
          this.addLog(`SPITTING COBRA! Venomous spit strikes ${target.name}'s eyes (${save.roll} vs ${save.target}) — BLINDED for 2 rounds!`, 'danger');
        }
      }
    } else if (m.special === 'yellow_spores') {
      if (!this.isMemberPoisonImmune(target)) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          const choke = rollDie(6);
          target.stenchedRounds = Math.max(target.stenchedRounds ?? 0, 3);
          this.spawnFloat(target.x, target.y, `SPORES -${choke}!`, '#fff078');
          this.addLog(`YELLOW MOLD SPORE CLOUD!! ${target.name} chokes for -${choke} dmg & -2 ATK! (Immune to blades — burn with Oil or Fire!)`, 'danger');
          this.damagePartyMember(target, choke, 'Yellow Mold Spores');
        }
      }
    } else if (m.special === 'surprise_strike') {
      if (rollDie(3) === 1) {
        const extra = rollDie(6);
        this.spawnFloat(target.x, target.y, `SHAPESHIFT -${extra}!`, '#b784ff');
        this.addLog(`${m.name} morphs mid-lunge and deals a vicious +${extra} surprise strike to ${target.name}!`, 'danger');
        this.damagePartyMember(target, extra, 'Doppelganger Ambush');
      }
    } else if (m.special === 'darkness_curse') {
      if (rollDie(2) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          const chill = rollDie(4);
          target.blindedRounds = Math.max(target.blindedRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'DARKNESS!', '#b784ff');
          this.addLog(`${m.name} casts Unholy Darkness & Cause Fear — ${target.name} is blinded 2 rounds (-${chill} HP)!`, 'danger');
          this.damagePartyMember(target, chill, `${m.name} Dark Spell`);
        }
      }
    } else if (m.special === 'banshee_wail') {
      const wailDmg = rollDie(4);
      this.vfx.spawnBurst(m.x, m.y, 16, ['#62e5ff', '#ffffff', '#b784ff'], 95, 360);
      this.spawnFloat(m.x, m.y, `WAIL -${wailDmg}!`, '#62e5ff');
      let hitCount = 0;
      for (const p of this.getLivingParty()) {
        if (Math.hypot(p.x - m.x, p.y - m.y) <= 5) {
          hitCount += 1;
          this.damagePartyMember(p, wailDmg, 'Banshee Wail');
        }
      }
      this.addLog(`BANSHEE WAIL!! Piercing spectral shrieks chill ${hitCount} nearby hero(es) for ${wailDmg} dmg! (Magic weapons/spells only!)`, 'danger');
    } else if (m.special === 'fox_charm') {
      if (rollDie(2) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
          this.spawnFloat(target.x, target.y, 'CHARMED!', '#ff85d0');
          this.addLog(`WEREFOX CHARM! ${m.name} flashes a bewitching glance — ${target.name} is entranced for 1 round!`, 'warn');
        }
      }
    } else if (m.special === 'polymar_ambush') {
      if (rollDie(2) === 1) {
        const lash = rollDie(6);
        this.spawnFloat(target.x, target.y, `PSEUDOPOD -${lash}!`, '#b784ff');
        this.addLog(`POLYMAR LASH! ${m.name}'s shifting mass whips an extra pseudopod into ${target.name} (+${lash} dmg)!`, 'danger');
        this.damagePartyMember(target, lash, 'Polymar Pseudopod');
      }
    } else if (m.special === 'strength_drain') {
      target.stenchedRounds = Math.max(target.stenchedRounds ?? 0, 3);
      this.spawnFloat(target.x, target.y, 'STR DRAIN!', '#b784ff');
      this.addLog(`SHADOW TOUCH! Icy darkness drains ${target.name}'s strength (-2 ATK for 3 rounds)!`, 'danger');
    } else if (m.special === 'claw_rake') {
      if (rollDie(2) === 1) {
        const rake = rollDie(4);
        this.spawnFloat(target.x, target.y, `CLAWS -${rake}!`, '#dbe4f0');
        this.addLog(`${m.name} rakes ${target.name} with razor stone talons (+${rake} dmg)!`, 'warn');
        this.damagePartyMember(target, rake, `${m.name} Claws`);
      }
    } else if (m.special === 'bee_sting') {
      if (!this.isMemberPoisonImmune(target)) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          const sting = rollDie(3);
          target.poisoned = true;
          this.spawnFloat(target.x, target.y, `STUNG -${sting}!`, '#ffe07d');
          this.addLog(`KILLER BEE STING! ${target.name} fails Save vs Poison (${save.roll} vs ${save.target}) — POISONED & -${sting} venom burn!`, 'danger');
          this.damagePartyMember(target, sting, 'Killer Bee Venom');
        }
      }
    } else if (m.special === 'mummy_rot') {
      const save = this.rollSavingThrow(target, 'paralysisStone');
      if (!save.passed) {
        target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
        target.diseased = true;
        this.spawnFloat(target.x, target.y, 'MUMMY ROT!', '#ffe07d');
        this.addLog(`MUMMY DREAD & ROT!! ${target.name} freezes in ancient horror (1 round) and contracts Mummy Rot! (Weak to Fire!)`, 'danger');
      }
    } else if (m.special === 'zargon_tentacles') {
      const rend = rollDie(6);
      this.spawnFloat(target.x, target.y, `6 TENTACLES -${rend}!`, '#ff5c5c');
      const save = this.rollSavingThrow(target, 'paralysisStone');
      if (!save.passed) {
        target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
        this.addLog(`ZARGON’S SIX TALONED TENTACLES!! ${m.name} rakes ${target.name} (+${rend} dmg) and pins them briefly!`, 'danger');
      } else {
        this.addLog(`ZARGON’S TENTACLES slash ${target.name} for +${rend} tearing dmg!`, 'danger');
      }
      this.damagePartyMember(target, rend, 'Zargon Tentacles');
    } else if (m.special === 'flock_shriek') {
      const bleed = rollDie(3);
      const floor = getCurrentFloor(this.state);
      if (floor) {
        for (const ally of floor.monsters) {
          if (ally.alive && ally.id !== m.id && Math.abs(ally.x - m.x) + Math.abs(ally.y - m.y) <= 10) {
            ally.alerted = true;
          }
        }
      }
      this.spawnFloat(target.x, target.y, `RAZOR BEAK -${bleed}`, '#ff7b29');
      this.addLog(`PIRANHA BIRD SHRIEK! ${m.name} rips ${target.name} (+${bleed} dmg) and alerts nearby foes!`, 'warn');
      this.damagePartyMember(target, bleed, 'Piranha Bird Beak');
    } else if (m.special === 'steam_burn') {
      const burn = rollDie(4);
      this.spawnFloat(target.x, target.y, `STEAM BURN -${burn}!`, '#ff9f43');
      this.addLog(`GEOTHERMAL STEAM WEEVILS! Scalding red-hot shells sear ${target.name} for +${burn} Steam Burn!`, 'danger');
      this.damagePartyMember(target, burn, 'Steam Weevil Burn');
    } else if (m.special === 'lava_bite') {
      const save = this.rollSavingThrow(target, 'breath');
      if (!save.passed) {
        const burn = rollDie(6);
        target.stenchedRounds = Math.max(target.stenchedRounds ?? 0, 1);
        this.spawnFloat(target.x, target.y, `LAVA SCORCH -${burn}!`, '#ff5c5c');
        this.addLog(
          `LAVA LIZARD MOLTEN SHELL!! ${target.name} fails Save vs Breath (${save.roll} vs ${save.target}) — +${burn} Lava Burn & superheated steel rattles their grip!`,
          'danger'
        );
        this.damagePartyMember(target, burn, 'Lava Lizard Fire');
      }
    } else if (m.special === 'dragon_fire_breath') {
      // Iconic B/X Red Dragon Cone of Fire! Hits all living party members within 4 tiles (Save vs Breath halves; Ring of Fire Resistance halves again!)
      const rawBreath = Math.min(22, Math.max(8, Math.floor(m.hp * 0.55)));
      const targets = this.getLivingParty().filter(
        (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) <= 4
      );
      if (targets.length > 0) {
        sfx.play('magic');
        this.vfx.triggerShake(8, 320);
        this.addLog(
          `ROAAAR!! ${m.name} unleashes a CONE OF DRAGON FIRE across ${targets.length} adventurer(s) (base ${rawBreath} Fire dmg — Save vs Breath halves)!`,
          'danger'
        );
        for (const p of targets) {
          const save = this.rollSavingThrow(p, 'breath');
          const breathDmg = save.passed ? Math.max(1, Math.floor(rawBreath / 2)) : rawBreath;
          this.vfx.spawnBurst(p.x, p.y, 12, ['#ff3333', '#ff7b29', '#ffe07d'], 90, 380);
          this.spawnFloat(p.x, p.y, save.passed ? `SAVED -${breathDmg}` : `FIRE BREATH -${breathDmg}!`, '#ff5c5c');
          this.damagePartyMember(p, breathDmg, 'Red Dragon Fire Breath');
        }
      }
    } else if (m.special === 'siren_snare') {
      // B6 Room 4 Sirenflower: Crushing barbed branches (-4 to hit while snared) + slow digestive acid (1d4)!
      target.snaredRounds = Math.max(target.snaredRounds ?? 0, 2);
      const acidDmg = rollDie(4);
      this.vfx.spawnBurst(target.x, target.y, 10, ['#b784ff', '#6be04c'], 65, 300);
      this.spawnFloat(target.x, target.y, `SNARED -${acidDmg}!`, '#b784ff');
      this.addLog(
        `SIRENFLOWER SNARE!! Barbed vines wrap ${target.name} (-4 ATK for 2 rounds) and sear with digestive sap (-${acidDmg} HP — burn its root with Oil/Fire)!`,
        'danger'
      );
      this.damagePartyMember(target, acidDmg, 'Sirenflower Acid Vines');
    } else if (m.special === 'drown_grab') {
      // B7 Courtyard Pool Water Weird: Save vs Paralysis or dragged under for extra drowning damage!
      const save = this.rollSavingThrow(target, 'paralysisStone');
      if (!save.passed) {
        const drown = rollDie(4) + 1;
        this.spawnFloat(target.x, target.y, `DROWN -${drown}!`, '#67dcff');
        this.addLog(`${m.name} drags ${target.name} beneath the black pool (-${drown} drowning dmg — hit it with Blunt weapons!)`, 'danger');
        this.damagePartyMember(target, drown, 'Water Weird Drowning');
      }
    } else if (m.special === 'bone_flurry') {
      // B7 Four-Armed Bone Golem: Extra skeletal sword slash!
      const extraDmg = rollDie(8);
      this.spawnFloat(target.x, target.y, `4-ARM SLASH -${extraDmg}!`, '#ff5c5c');
      this.addLog(`${m.name} lashes out with its other skeletal blades for an extra ${extraDmg} dmg! (Siswa robes pacify it!)`, 'danger');
      this.damagePartyMember(target, extraDmg, 'Bone Golem Four-Arm Flurry');
    } else if (m.special === 'panther_rake') {
      const rake = rollDie(4);
      this.spawnFloat(target.x, target.y, `RAKE -${rake}!`, '#ff8844');
      this.damagePartyMember(target, rake, 'Black Panther Rake');
    } else if (m.special === 'tarantella_dance') {
      const save = this.rollSavingThrow(target, 'deathPoison');
      if (!save.passed) {
        target.laughingRounds = Math.max(target.laughingRounds ?? 0, 2);
        this.spawnFloat(target.x, target.y, 'TARANTELLA!', '#ff85d0');
        this.addLog(`${target.name} fails Save vs. Poison and breaks into the uncontrollable Tarantella dance for 2 rounds!`, 'danger');
      }
    } else if (m.special === 'dragon_gas_breath') {
      if (rollDie(3) === 1) {
        const rawGas = rollDice(4, 6);
        const targets = this.getLivingParty().filter((p) => Math.hypot(p.x - m.x, p.y - m.y) <= 4);
        this.addLog(`CHLORINE GAS BREATH!! ${m.name} exhales a billowing emerald cloud of lethal poison!`, 'danger');
        for (const p of targets) {
          const save = this.rollSavingThrow(p, 'breath');
          const gasDmg = save.passed ? Math.max(1, Math.floor(rawGas / 2)) : rawGas;
          this.vfx.spawnBurst(p.x, p.y, 12, ['#4ce06b', '#a8ff78'], 85, 360);
          this.spawnFloat(p.x, p.y, save.passed ? `SAVED -${gasDmg}` : `GAS BREATH -${gasDmg}!`, '#6be04c');
          this.damagePartyMember(p, gasDmg, 'Green Dragon Chlorine Breath');
        }
      }
    } else if (m.special === 'witch_hex' || m.special === 'rahib_curse') {
      if ((target.protEvilRounds ?? 0) > 0) {
        this.spawnFloat(target.x, target.y, 'WARDED!', '#ffe98a');
        this.addLog(`The Talisman of Rahasia / Protection from Evil blocks ${m.name}’s dark spell!`, 'magic');
      } else if (rollDie(3) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'HELD!', '#b784ff');
          this.addLog(`${m.name} casts Hold Person / Witch Hex — ${target.name} freezes stiff for 2 rounds!`, 'danger');
        }
      }
    } else if (m.special === 'harpy_song') {
      if (rollDie(3) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'CHARMED!', '#ff9ce6');
          this.addLog(`HARPY SONG! ${m.name}’s eerie melody entrances ${target.name} for 2 rounds!`, 'danger');
        }
      }
    } else if (m.special === 'chameleon_blink') {
      const currFloor = getCurrentFloor(this.state);
      if (currFloor && rollDie(2) === 1) {
        const occupied = new Set([
          ...this.getLivingParty().map((p) => `${p.x},${p.y}`),
          ...currFloor.monsters.filter((o) => o.alive).map((o) => `${o.x},${o.y}`),
        ]);
        const candidates: Array<{ x: number; y: number }> = [];
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const bx = target.x + dx;
            const by = target.y + dy;
            if (Math.abs(dx) + Math.abs(dy) === 0 || Math.abs(dx) + Math.abs(dy) > 3) continue;
            const tile = currFloor.tiles[by]?.[bx];
            if ((tile === 'floor' || tile === 'crystal_floor') && !occupied.has(`${bx},${by}`)) {
              candidates.push({ x: bx, y: by });
            }
          }
        }
        if (candidates.length > 0) {
          const dest = candidates[rollDie(candidates.length) - 1];
          m.x = dest.x;
          m.y = dest.y;
          this.spawnFloat(m.x, m.y, 'BLINK!', '#79f2ff');
          this.addLog(`${m.name} shimmers through rainbow hues and teleports across the clearing to flank!`, 'magic');
        }
      }
    } else if (m.special === 'wing_slash') {
      const bonusSlash = rollDie(4);
      this.spawnFloat(target.x, target.y, `WING -${bonusSlash}`, '#c8e8ff');
      this.addLog(`${m.name}’s razor-sharp silver wings slice ${target.name} for +${bonusSlash} extra dmg!`, 'warn');
      this.damagePartyMember(target, bonusSlash, 'Winged Warrior Silver Wings');
    } else if (m.special === 'fear_blade') {
      const save = this.rollSavingThrow(target, 'wands');
      if (!save.passed) {
        target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
        this.spawnFloat(target.x, target.y, 'TUMAN DREAD!', '#7effa8');
        this.addLog(`GHOSTLY SABER! ${target.name} reels in terror from ${m.name}’s green blade (stunned 1 round)!`, 'danger');
      }
    } else if (m.special === 'crone_sorcery') {
      const currFloor = getCurrentFloor(this.state);
      const activeDaggers = currFloor
        ? currFloor.monsters.filter((o) => o.alive && o.kind === 'dagger_of_sorcery').length
        : 0;
      if (currFloor && activeDaggers < 2 && rollDie(3) === 1) {
        const rng = new SeededRng(hashSeed(this.state.world.seed, `crone_dag:${this.state.combat.round}`));
        const dag = spawnMonster('dagger_of_sorcery', m.x, m.y, rng);
        dag.alerted = true;
        dag.disposition = 'hostile';
        currFloor.monsters.push(dag);
        this.spawnFloat(m.x, m.y, 'DAGGER CONJURED!', '#e5c2ff');
        this.addLog(`${m.name} cackles and conjures another ghostly floating Dagger of Sorcery!`, 'danger');
      } else if (rollDie(2) === 1) {
        const bolt = rollDie(6);
        this.spawnFloat(target.x, target.y, `CHAOS -${bolt}`, '#d96bff');
        this.damagePartyMember(target, bolt, 'Crone of Chaos Sorcery');
      }
    } else if (m.special === 'dagger_dizzy') {
      if (rollDie(3) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.stenchedRounds = Math.max(target.stenchedRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'VERTIGO!', '#e5c2ff');
        }
      }
    } else if (m.special === 'shrew_ferocity') {
      const secondBite = rollDie(4);
      this.spawnFloat(target.x, target.y, `FEROCIOUS -${secondBite}`, '#ffae38');
      this.damagePartyMember(target, secondBite, 'Giant Shrew Frenzy');
      if (target.alive && target.level <= 3 && rollDie(2) === 1) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 1);
          this.spawnFloat(target.x, target.y, 'SHRIEK FEAR!', '#ff85d0');
          this.addLog(`FEROCIOUS SHRIEK! ${m.name}’s rabid lunge terrifies ${target.name} for 1 round!`, 'warn');
        }
      }
    } else if (m.special === 'dragon_acid_breath') {
      if (rollDie(3) === 1) {
        const targets = this.getLivingParty()
          .filter((p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) <= 4)
          .slice(0, 2);
        const rawAcid = rollDice(2, 8);
        sfx.play('fire');
        this.vfx.triggerShake(7, 260);
        this.addLog(`BLACK ACID BREATH!! ${m.name} spits a searing line of sizzling black acid!`, 'danger');
        for (const p of targets) {
          const save = this.rollSavingThrow(p, 'breath');
          const acidDmg = save.passed ? Math.max(1, Math.floor(rawAcid / 2)) : rawAcid;
          this.vfx.spawnBurst(p.x, p.y, 12, ['#8fff6b', '#261438'], 85, 340);
          this.spawnFloat(p.x, p.y, save.passed ? `SAVED -${acidDmg}` : `ACID -${acidDmg}!`, '#8fff6b');
          this.damagePartyMember(p, acidDmg, 'Black Dragon Acid Breath');
        }
      }
    } else if (m.special === 'oliver_spells') {
      if (rollDie(3) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.snaredRounds = Math.max(target.snaredRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'WEBBED!', '#dbe4f0');
          this.addLog(`OLIVER OF HOM casts WEB! Sticky arcane strands pin ${target.name} for 2 rounds!`, 'danger');
        }
      }
    } else if (m.special === 'elwyn_drain') {
      if (rollDie(2) === 1) {
        const save = this.rollSavingThrow(target, 'deathPoison');
        if (!save.passed) {
          const drain = 4;
          m.hp = Math.min(m.maxHp, m.hp + 3);
          this.spawnFloat(target.x, target.y, `LIFE DRAIN -${drain}!`, '#d96bff');
          this.addLog(`MACE OF DRAINING!! Elwyn drains life-force from ${target.name} (-${drain} HP, healing herself +3 HP)!`, 'danger');
          this.damagePartyMember(target, drain, 'Elwyn’s Mace of Draining');
        }
      } else if (rollDie(3) === 1) {
        const save = this.rollSavingThrow(target, 'spells');
        if (!save.passed) {
          target.paralyzedRounds = Math.max(target.paralyzedRounds ?? 0, 2);
          this.spawnFloat(target.x, target.y, 'HOLD PERSON!', '#b784ff');
          this.addLog(`Elwyn casts HOLD PERSON in the name of Leptar — ${target.name} freezes for 2 rounds!`, 'danger');
        }
      }
    }
  }

  private stepMonsterToward(
    floor: DungeonFloor,
    monster: MonsterEntity,
    tx: number,
    ty: number,
    allowOpenClosedDoor = false,
    exactTile = false
  ): boolean {
    if (monster.kind === 'sirenflower') return false;
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const occupiedMonsters = new Set(
      floor.monsters
        .filter((o) => o.alive && o.id !== monster.id)
        .map((o) => `${o.x},${o.y}`)
    );
    const occupiedParty = new Set(this.getLivingParty().map((p) => `${p.x},${p.y}`));

    // True BFS first-step pathfinder (up to 16 tiles) so monsters smoothly round corners & doorways instead of getting stuck!
    const startKey = `${monster.x},${monster.y}`;
    const visited = new Set<string>([startKey]);
    const queue: Array<{ x: number; y: number; firstDx: number; firstDy: number; dist: number }> = [];

    // Seed immediate neighbors sorted by heuristic distance to target
    const sortedDirs = [...dirs].sort((a, b) => {
      const da = Math.abs(monster.x + a[0] - tx) + Math.abs(monster.y + a[1] - ty);
      const db = Math.abs(monster.x + b[0] - tx) + Math.abs(monster.y + b[1] - ty);
      return da - db;
    });

    for (const [dx, dy] of sortedDirs) {
      const nx = monster.x + dx;
      const ny = monster.y + dy;
      const key = `${nx},${ny}`;
      const tile = floor.tiles[ny]?.[nx];
      if (!tile) continue;
      if (!isWalkableTile(tile) && !(allowOpenClosedDoor && tile === 'door_closed')) continue;
      if (occupiedMonsters.has(key) || occupiedParty.has(key)) continue;
      const goalReached = exactTile
        ? nx === tx && ny === ty
        : Math.abs(nx - tx) + Math.abs(ny - ty) <= 1;
      if (goalReached) {
        if (allowOpenClosedDoor && tile === 'door_closed') floor.tiles[ny][nx] = 'door_open';
        monster.facing = this.computeFacing(monster.x, monster.y, nx, ny, monster.facing);
        monster.x = nx;
        monster.y = ny;
        this.checkMonsterStepTrap(floor, monster);
        return monster.alive;
      }
      visited.add(key);
      queue.push({ x: nx, y: ny, firstDx: dx, firstDy: dy, dist: 1 });
    }

    let chosenStep: [number, number] | null = null;
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.dist >= 16) continue;
      for (const [dx, dy] of dirs) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (nx === tx && ny === ty) {
          chosenStep = [curr.firstDx, curr.firstDy];
          break;
        }
        if (visited.has(key)) continue;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile) continue;
        if (!isWalkableTile(tile) && !(allowOpenClosedDoor && tile === 'door_closed')) continue;
        if (occupiedMonsters.has(key)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny, firstDx: curr.firstDx, firstDy: curr.firstDy, dist: curr.dist + 1 });
      }
      if (chosenStep) break;
    }

    if (chosenStep) {
      const nx = monster.x + chosenStep[0];
      const ny = monster.y + chosenStep[1];
      if (allowOpenClosedDoor && floor.tiles[ny]?.[nx] === 'door_closed') {
        floor.tiles[ny][nx] = 'door_open';
      }
      monster.facing = this.computeFacing(monster.x, monster.y, nx, ny, monster.facing);
      monster.x = nx;
      monster.y = ny;
      this.checkMonsterStepTrap(floor, monster);
      return monster.alive;
    }

    // Fallback greedy step if target is slightly beyond BFS cap
    const currDist = Math.abs(monster.x - tx) + Math.abs(monster.y - ty);
    for (const [dx, dy] of sortedDirs) {
      const nx = monster.x + dx;
      const ny = monster.y + dy;
      if (Math.abs(nx - tx) + Math.abs(ny - ty) > currDist) continue;
      const tile = floor.tiles[ny]?.[nx];
      if (!tile) continue;
      if (allowOpenClosedDoor && tile === 'door_closed') {
        floor.tiles[ny][nx] = 'door_open';
      } else if (!isWalkableTile(tile)) {
        continue;
      }
      if (occupiedMonsters.has(`${nx},${ny}`) || occupiedParty.has(`${nx},${ny}`)) continue;
      monster.facing = this.computeFacing(monster.x, monster.y, nx, ny, monster.facing);
      monster.x = nx;
      monster.y = ny;
      this.checkMonsterStepTrap(floor, monster);
      return monster.alive;
    }
    return false;
  }

  private checkMonsterStepTrap(floor: DungeonFloor, monster: MonsterEntity): void {
    if (!monster.alive) return;
    const trap = floor.traps.find(
      (t) => !t.disarmed && (t.kind === 'pit' || !t.triggered) && t.x === monster.x && t.y === monster.y
    );
    if (!trap) return;
    trap.detected = true;
    trap.triggered = true;
    sfx.play('trap');
    if (trap.kind === 'gas_vent') {
      this.spawnGasCloud(floor, trap.x, trap.y);
      if (monster.undead) {
        this.addLog(`HISSS! ${monster.name} trips a Gas Vent — green fumes erupt, but undead do not breathe!`, 'warn');
      } else {
        const dmg = rollDie(6);
        this.spawnFloat(monster.x, monster.y, `GAS -${dmg}!`, '#7dff8e');
        this.addLog(`HISSS! ${monster.name} steps onto a Gas Vent and chokes for ${dmg} dmg!`, 'gold');
        this.damageMonster(monster, dmg, false);
      }
    } else if (trap.kind === 'poison_needle') {
      this.vfx.spawnPoisonBurst(trap.x, trap.y);
      const dmg = rollDie(4) + (monster.undead ? 0 : rollDie(4));
      this.spawnFloat(monster.x, monster.y, `DART -${dmg}!`, '#6be04c');
      this.addLog(`SNAP! ${monster.name} triggers a Poison Needle Trap for ${dmg} dmg!`, 'gold');
      this.damageMonster(monster, dmg, false);
    } else {
      const dmg = rollDie(trap.damageSides);
      this.vfx.spawnBurst(trap.x, trap.y, 12, ['#ff5c5c', '#966338'], 85, 320);
      this.spawnFloat(monster.x, monster.y, `PIT -${dmg}!`, '#ff5c5c');
      this.addLog(`CLICK! ${monster.name} plunges into a concealed Pit Trap for ${dmg} dmg!`, 'gold');
      this.damageMonster(monster, dmg, false);
    }
  }

  private tryCallReinforcements(
    floor: DungeonFloor,
    m: MonsterEntity,
    engagedCount: number,
    livingPartyCount: number
  ): boolean {
    if (m.alarmSounded || m.fleeing || m.asleep || m.undead) return false;
    const fac = this.getMonsterFaction(m);
    if (fac !== 'goblinoid' && fac !== 'humanoid' && fac !== 'cult') return false;
    // Only call reinforcements once the fight turns serious (casualties taken or not outnumbering the party)
    if (!this.state.combat.firstMonsterKilledThisCombat && engagedCount > livingPartyCount) {
      return false;
    }

    const reserves = floor.monsters
      .filter((o) => {
        if (!o.alive || o.id === m.id || o.alerted || o.asleep || o.fleeing) return false;
        if (o.disposition === 'truce' || o.disposition === 'surrendered') return false;
        if (this.getMonsterFaction(o) !== fac) return false;
        const d = Math.hypot(o.x - m.x, o.y - m.y);
        return d > 2 && d <= 14;
      })
      .sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))
      .slice(0, 3);

    if (reserves.length === 0) return false;
    if (!m.boss && rollDie(3) !== 1) return false;

    m.alarmSounded = true;
    // Prevent the entire squad from spamming horns on back-to-back turns
    for (const squadMate of floor.monsters) {
      if (
        squadMate.alive &&
        this.getMonsterFaction(squadMate) === fac &&
        Math.hypot(squadMate.x - m.x, squadMate.y - m.y) <= 5
      ) {
        squadMate.alarmSounded = true;
      }
    }

    sfx.play('alarm');
    this.vfx.spawnAlarmWave(m.x, m.y);
    this.spawnFloat(m.x, m.y, 'ALARM!!', '#ff9d3b');
    for (const ally of reserves) {
      ally.alerted = true;
      ally.disposition = 'hostile';
      ally.patrolTarget = { x: m.x, y: m.y };
      this.stepMonsterToward(floor, ally, m.x, m.y, true);
      this.stepMonsterToward(floor, ally, m.x, m.y, true);
    }
    this.addLog(
      `REINFORCEMENTS! ${m.name} sounds the alarm — ${reserves.length} nearby ${getFactionLabel(fac)} ally(ies) throw open doors and rush toward the battle!`,
      'danger'
    );
    return true;
  }

  private advanceFleeingMonster(floor: DungeonFloor, monster: MonsterEntity, maxSteps = 2): void {
    if (!monster.alive || !monster.fleeing) return;
    const livingParty = this.getLivingParty();
    const leader = this.getLeader();
    if (!leader || livingParty.length === 0) return;

    const fac = this.getMonsterFaction(monster);
    const isExitTile = (x: number, y: number): boolean => {
      const t = floor.tiles[y]?.[x];
      if (t === 'stairs_up' || t === 'stairs_down') return true;
      return Boolean((floor.portals ?? []).some((p) => p.x === x && p.y === y));
    };

    const escapeNow = (viaExit: boolean): void => {
      const tile = floor.tiles[monster.y]?.[monster.x];
      monster.alive = false;
      monster.hp = 0;
      monster.fleeing = false;
      monster.patrolTarget = undefined;
      const xp = this.awardMonsterDefeatXp(monster);
      const exitDesc =
        tile === 'stairs_down'
          ? 'down the lower stairs'
          : tile === 'stairs_up'
            ? 'up the entry stairs'
            : viaExit
              ? 'through a dungeon passage'
              : 'deep into the shadows';
      this.addLog(
        `${monster.name} flees ${exitDesc} and vanishes for good${xp > 0 ? ` (+${xp} XP)` : ''}!`,
        'gold'
      );
    };

    // Already on an exit tile? Vanish immediately!
    if (isExitTile(monster.x, monster.y)) {
      escapeNow(true);
      return;
    }

    // Collect candidate exits (stairs & portals) not directly blocked by a party member
    const exits: Array<{ x: number; y: number }> = [];
    if (floor.stairsDown) exits.push(floor.stairsDown);
    if (floor.stairsUp) exits.push(floor.stairsUp);
    for (const p of floor.portals ?? []) exits.push({ x: p.x, y: p.y });

    const viableExits = exits
      .filter((ex) => !livingParty.some((p) => p.x === ex.x && p.y === ex.y))
      .sort((a, b) => {
        const monDistA = Math.abs(a.x - monster.x) + Math.abs(a.y - monster.y);
        const monDistB = Math.abs(b.x - monster.x) + Math.abs(b.y - monster.y);
        const partyDistA = Math.min(...livingParty.map((p) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y)));
        const partyDistB = Math.min(...livingParty.map((p) => Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
        // Prefer exits that are closer to the fleeing monster and farther from the party!
        return monDistA - partyDistA * 0.65 - (monDistB - partyDistB * 0.65);
      });

    let stepsMoved = 0;
    for (let s = 0; s < maxSteps; s++) {
      if (!monster.alive) return;
      let moved = false;

      // 1. Try BFS straight toward the best reachable exit (opening unlocked doors!)
      for (const ex of viableExits) {
        const beforeX = monster.x;
        const beforeY = monster.y;
        const ok = this.stepMonsterToward(floor, monster, ex.x, ex.y, true, true);
        if (ok && (monster.x !== beforeX || monster.y !== beforeY)) {
          // Ensure we didn't walk straight into a hero if another direction exists
          const prevMinP = Math.min(...livingParty.map((p) => Math.abs(beforeX - p.x) + Math.abs(beforeY - p.y)));
          const nowMinP = Math.min(...livingParty.map((p) => Math.abs(monster.x - p.x) + Math.abs(monster.y - p.y)));
          if (nowMinP < prevMinP && nowMinP <= 1 && !isExitTile(monster.x, monster.y)) {
            monster.x = beforeX;
            monster.y = beforeY;
            continue;
          }
          moved = true;
          break;
        }
      }

      // 2. Fallback: step greedily to the open walkable/closed-door tile farthest from the nearest hero
      if (!moved) {
        const currMinDist = Math.min(...livingParty.map((p) => Math.abs(monster.x - p.x) + Math.abs(monster.y - p.y)));
        const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        dirs.sort((a, b) => {
          const da = Math.min(...livingParty.map((p) => Math.abs(monster.x + a[0] - p.x) + Math.abs(monster.y + a[1] - p.y)));
          const db = Math.min(...livingParty.map((p) => Math.abs(monster.x + b[0] - p.x) + Math.abs(monster.y + b[1] - p.y)));
          return db - da;
        });
        for (const [dx, dy] of dirs) {
          const nx = monster.x + dx;
          const ny = monster.y + dy;
          const tile = floor.tiles[ny]?.[nx];
          if (!tile || (!isWalkableTile(tile) && tile !== 'door_closed')) continue;
          if (floor.monsters.some((o) => o.alive && o.id !== monster.id && o.x === nx && o.y === ny)) continue;
          if (livingParty.some((p) => p.x === nx && p.y === ny)) continue;
          const nextMinDist = Math.min(...livingParty.map((p) => Math.abs(nx - p.x) + Math.abs(ny - p.y)));
          if (nextMinDist < currMinDist) continue;
          if (tile === 'door_closed') {
            floor.tiles[ny][nx] = 'door_open';
          }
          monster.facing = this.computeFacing(monster.x, monster.y, nx, ny, monster.facing);
          monster.x = nx;
          monster.y = ny;
          this.checkMonsterStepTrap(floor, monster);
          moved = true;
          break;
        }
      }

      if (!moved) break;
      stepsMoved += 1;

      if (!monster.alive) return;

      // Reached stairs or exit portal -> vanish for good!
      if (isExitTile(monster.x, monster.y)) {
        escapeNow(true);
        return;
      }

      // Fleeing organized runner warns nearby unalerted allies of the same faction!
      if (fac === 'goblinoid' || fac === 'humanoid' || fac === 'cult') {
        const warned = floor.monsters
          .filter((o) => {
            if (!o.alive || o.id === monster.id || o.alerted || o.asleep || o.fleeing) return false;
            if (o.disposition === 'truce' || o.disposition === 'surrendered') return false;
            if (this.getMonsterFaction(o) !== fac) return false;
            return Math.hypot(o.x - monster.x, o.y - monster.y) <= 4.2;
          })
          .slice(0, 2);
        if (warned.length > 0) {
          for (const w of warned) {
            w.alerted = true;
            w.disposition = 'hostile';
            w.patrolTarget = { x: leader.x, y: leader.y };
            this.spawnFloat(w.x, w.y, 'WARNED!', '#ff9d3b');
          }
          this.addLog(
            `RUNNER WARNING! Fleeing ${monster.name} alerts ${warned.length} nearby ${getFactionLabel(fac)} guard(s) as it bolts past!`,
            'warn'
          );
        }
      }
    }

    const isTurned = (monster.turnedRounds ?? 0) > 0;

    // Cornered with 0 movement steps available!
    if (stepsMoved === 0) {
      if (isTurned) {
        monster.turnedRounds = Math.max(0, (monster.turnedRounds ?? 1) - 1);
        if (monster.turnedRounds > 0) {
          this.spawnFloat(monster.x, monster.y, `COWER (${monster.turnedRounds}r)`, '#ffe98a');
          this.addLog(
            `${monster.name} cowers in the corner, held at bay by holy power (${monster.turnedRounds}r remaining)!`,
            'gold'
          );
        } else {
          monster.fleeing = false;
          monster.alerted = true;
          this.spawnFloat(monster.x, monster.y, 'TURN ENDED!', '#ff9d5c');
          this.addLog(`The Cleric's turning fades — ${monster.name} shakes off the holy dread!`, 'warn');
        }
        return;
      }
      if (isIntelligentFaction(fac) && !monster.boss) {
        this.makeMonsterSurrender(monster, 'is cornered with nowhere left to run');
      } else {
        monster.fleeing = false;
        monster.alerted = true;
        this.spawnFloat(monster.x, monster.y, 'CORNERED!', '#ff6e52');
        this.addLog(`Cornered with no escape, ${monster.name} turns fiercely to fight!`, 'warn');
      }
      return;
    }

    // Track unseen fleeing turns: after 5 turns out of sight, it slips away into the dungeon depths!
    if (!this.visibility.visible.has(`${monster.x},${monster.y}`)) {
      monster.fleeTurnsOutOfSight = (monster.fleeTurnsOutOfSight ?? 0) + 1;
      if (monster.fleeTurnsOutOfSight >= 5) {
        escapeNow(false);
        return;
      }
    } else {
      monster.fleeTurnsOutOfSight = 0;
    }

    // Decrement Turn Undead duration after moving (if still alive & visible)
    if (isTurned && monster.alive) {
      monster.turnedRounds = Math.max(0, (monster.turnedRounds ?? 1) - 1);
      if (monster.turnedRounds === 0) {
        monster.fleeing = false;
        monster.alerted = true;
        this.spawnFloat(monster.x, monster.y, 'TURN ENDED!', '#ff9d5c');
        this.addLog(`The Cleric's turning fades — ${monster.name} shakes off the holy dread!`, 'warn');
      }
    }
  }

  // =========================================================================
  // Reusable Classic B/X Dungeon Trigger, Spawn & Setpiece Primitives (B1+)
  // =========================================================================

  private spawnMonstersAround(
    floor: DungeonFloor,
    kind: MonsterKind,
    count: number,
    cx: number,
    cy: number,
    customName?: string
  ): MonsterEntity[] {
    const rng = new SeededRng(hashSeed(this.state.world.seed, `spawn:${floor.depth}:${kind}:${cx}:${cy}:${floor.monsters.length}`));
    const spawned: MonsterEntity[] = [];
    const offsets: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ];
    for (let i = 0; i < count; i++) {
      let sx = cx;
      let sy = cy;
      for (const [ox, oy] of offsets) {
        const tx = cx + ox;
        const ty = cy + oy;
        const tile = floor.tiles[ty]?.[tx];
        if (!tile || !isWalkableTile(tile)) continue;
        if (floor.monsters.some((m) => m.alive && m.x === tx && m.y === ty)) continue;
        if (this.getLivingParty().some((p) => p.x === tx && p.y === ty)) continue;
        sx = tx;
        sy = ty;
        break;
      }
      const mon = spawnMonster(kind, sx, sy, rng, count > 1 ? i + 1 : undefined);
      if (customName) mon.name = count > 1 ? `${customName} #${i + 1}` : customName;
      mon.disposition = 'hostile';
      mon.reactionRolled = true;
      mon.alerted = true;
      floor.monsters.push(mon);
      this.spawnFloat(sx, sy, 'AMBUSH!', '#ff5c5c');
      spawned.push(mon);
    }
    return spawned;
  }

  private snuffPartyTorches(message: string): void {
    if ((this.state.supplies.lightSpellTurns ?? 0) > 0) {
      this.addLog(`${message} Your magical Light spell blazes steadily through the gale!`, 'magic');
      return;
    }
    if (this.state.supplies.torchTurnsLeft > 0) {
      this.state.supplies.torchTurnsLeft = 0;
      sfx.play('miss');
      if (this.state.supplies.torches > 0) {
        this.state.supplies.torches -= 1;
        this.state.supplies.torchTurnsLeft = 60;
        this.addLog(`${message} You scramble to strike flint and light a fresh torch (${this.state.supplies.torches} spare left).`, 'warn');
      } else {
        this.addLog(`${message} PITCH DARKNESS — you have no spare torches left!`, 'danger');
      }
    }
  }

  /**
   * Fires reusable step triggers (Magic Mouths, Wind Corridor, Dead-End Portcullis Trap,
   * Silent Teleporter Rooms, Cross-Floor Pit Drop, Day/Night Bat Cavern, Spore Garden, Exit Cave).
   * Returns true if the trigger relocated the party or exited the dungeon.
   */
  private checkFloorTriggers(floor: DungeonFloor, nx: number, ny: number): boolean {
    if (!floor.triggers || floor.triggers.length === 0) return false;
    const leader = this.getLeader();
    if (!leader) return false;

    for (const trig of floor.triggers) {
      if (trig.x !== nx || trig.y !== ny) continue;
      if (trig.once && trig.triggered) continue;

      if (trig.kind === 'magic_mouth') {
        trig.triggered = true;
        sfx.play('magic');
        this.vfx.spawnHolyWave(nx, ny);
        this.spawnFloat(nx, ny, 'MAGIC MOUTH!', '#b784ff');
        this.addLog(
          trig.message ?? 'A booming spectral voice echoes from the stone walls!',
          'magic'
        );
      } else if (trig.kind === 'wind_corridor') {
        if (Math.random() < 0.8) {
          this.vfx.triggerShake(3, 140);
          this.spawnFloat(nx, ny, 'HOWLING WIND!', '#62e5ff');
          this.snuffPartyTorches(
            trig.message ?? 'HOWLING WIND CORRIDOR! Ceiling vents shriek as an icy blast snuffs your torch!'
          );
        } else {
          this.addLog('An eerie gust whistles through the ceiling vents, making your torchlight gutter wildly.', 'warn');
        }
      } else if (trig.kind === 'portcullis_trap') {
        trig.triggered = true;
        const gx = trig.gateX ?? nx;
        const gy = trig.gateY ?? ny;
        if (floor.tiles[gy]?.[gx] && floor.tiles[gy][gx] !== 'gate_closed') {
          floor.tiles[gy][gx] = 'gate_closed';
          floor.explored[gy][gx] = true;
          sfx.play('trap');
          this.vfx.triggerShake(7, 260);
          this.spawnFloat(gx, gy, 'CLAAANG!!', '#ff5c5c');
          this.addLog(
            trig.message ?? 'CLAAANG!! A concealed iron portcullis slams shut behind you! Search the alcove for a counterweight lever!',
            'danger'
          );
          this.recomputeVisibility();
        }
      } else if (trig.kind === 'silent_teleport') {
        if (typeof trig.targetX === 'number' && typeof trig.targetY === 'number') {
          // Authentic B1 Rooms XV & XVI: silent swap without loud flash or fanfare!
          this.deployPartyNear(floor, trig.targetX, trig.targetY);
          this.recomputeVisibility();
          this.addLog(
            trig.message ?? 'A faint shiver tickles your neck as the sparkling crystal walls hum softly around you...',
            'normal'
          );
          return true;
        }
      } else if (trig.kind === 'cross_floor_pit') {
        trig.triggered = true;
        const destDepth = trig.targetDepth ?? floor.depth + 1;
        const enc = computePartyEncumbrance(this.state);
        sfx.play('trap');
        this.vfx.triggerShake(8, 300);
        this.addLog(
          trig.message ?? 'THE FLOOR SPLITS OPEN! Your entire party plunges 40 feet down a dark chute—SPLASHING into a deep underground Water Pit on Floor 2!',
          'danger'
        );
        // Apply water-cushioned fall damage (heavier packs risk drowning bruise!)
        for (const m of this.getLivingParty()) {
          const save = this.rollSavingThrow(m, 'breath');
          const dmg =
            enc.tier === 'overloaded'
              ? save.passed
                ? rollDie(4)
                : rollDie(6) + 2
              : save.passed
                ? 1
                : rollDie(3);
          this.damagePartyMember(m, dmg, 'Quasqueton Pit Chute');
        }
        if (!this.isPartyWiped()) {
          let landX = trig.targetX;
          let landY = trig.targetY;
          if (landX === undefined || landY === undefined) {
            const curDungeon = getCurrentDungeon(this.state);
            if (curDungeon) {
              const df = getOrGenerateFloor(curDungeon, destDepth);
              outer: for (let wy = 0; wy < df.height; wy++) {
                for (let wx = 0; wx < df.width; wx++) {
                  if (df.tiles[wy][wx] === 'water_shallow') {
                    landX = wx;
                    landY = wy;
                    break outer;
                  }
                }
              }
            }
          }
          this.teleportPartyToFloor(destDepth, landX, landY, undefined, 'Hidden Pit Chute');
        }
        return true;
      } else if (trig.kind === 'bat_cavern') {
        const tod = this.state.world.timeOfDay ?? 'day';
        if (tod === 'dusk' || tod === 'night') {
          if (!trig.triggered) {
            trig.triggered = true;
            this.addLog(
              'GRAND CAVERN OF THE BATS: Cool night air drifts down through the high skylight—the bats have flown out to hunt! The cavern is blissfully quiet.',
              'good'
            );
          }
        } else {
          // Daytime roosting bats agitated by torches/Light!
          trig.triggered = true;
          const hasLight = !this.isPartyInDarkness();
          if (hasLight) {
            sfx.play('trap');
            this.vfx.triggerShake(4, 200);
            this.spawnFloat(nx, ny, 'BAT SWARM!', '#b784ff');
            const scratch = rollDie(3);
            this.addLog(
              `GRAND CAVERN OF THE BATS (${tod.toUpperCase()}): Bright torchlight awakens thousands of roosting bats! Swirling wings scratch ${leader.name} (-${scratch} HP) and alert nearby monsters! (Visit at Dusk/Night for empty skies!)`,
              'danger'
            );
            this.damagePartyMember(leader, scratch, 'Agitated Bat Swarm');
            this.emitDungeonNoise(floor, nx, ny, 9, false);
          } else {
            this.addLog(
              'Thousands of bats rustle overhead in the darkened cavern—without torchlight, they stay asleep.',
              'good'
            );
          }
        }
      } else if (trig.kind === 'spore_garden') {
        trig.triggered = true;
        const save = this.rollSavingThrow(leader, 'deathPoison');
        if (!save.passed && !this.isMemberPoisonImmune(leader)) {
          leader.blindedRounds = 2;
          this.spawnFloat(nx, ny, 'SPORE CLOUD!', '#8fff6b');
          this.addLog(
            `FUNGAL GARDEN: Disturbed rainbow mushrooms burst in choking spores — ${leader.name} fails Save vs Poison (${save.roll} vs ${save.target}) and is BLINDED for 2 rounds!`,
            'warn'
          );
        } else {
          this.addLog('Bioluminescent mushroom caps puff harmless glittering spores past your boots.', 'normal');
        }
      } else if (trig.kind === 'exit_surface') {
        this.addLog(
          trig.message ?? 'SECRET EXIT CAVE! Daylight filters through a concealed hillside boulder—you slip safely out of Quasqueton back to Oakhaven!',
          'gold'
        );
        this.returnToTown(false);
        return true;
      } else if (trig.kind === 'tripwire_net') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        this.spawnFloat(nx, ny, 'NET TRAP!!', '#ff9447');
        for (const m of this.getLivingParty()) {
          const save = this.rollSavingThrow(m, 'breath');
          if (!save.passed) m.paralyzedRounds = 1;
        }
        this.addLog(
          trig.message ?? 'CLANG-WHUMP!! Your boots snap an invisible tripwire — a heavy tarred net crashes down while tin bells alert the Orcs!',
          'danger'
        );
        this.emitDungeonNoise(floor, nx, ny, 10, false);
        this.checkForCombatTrigger();
      } else if (trig.kind === 'bell_alarm') {
        trig.triggered = true;
        this.state.partyDisguise = null;
        sfx.play('trap');
        this.vfx.triggerShake(8, 360);
        this.spawnFloat(nx, ny, 'DOOM BELL!!', '#ff5c5c');
        const wave = this.spawnMonstersAround(floor, 'skeleton', 2, nx, ny, 'Temple Skeleton');
        const wave2 = this.spawnMonstersAround(floor, 'zombie', 2, nx, ny, 'Temple Zombie');
        this.addLog(
          trig.message ?? 'BONG!! BONG!! The Great Iron Bell of Chaos tolls across the Temple — Skeletons & Zombies pour forth from Hall 57!',
          'danger'
        );
        const first = wave[0] ?? wave2[0];
        if (first && !this.state.combat.active) {
          this.engageMonster(first);
        }
      } else if (trig.kind === 'labyrinth_haze') {
        const save = this.rollSavingThrow(leader, 'spells');
        if (!save.passed) {
          sfx.play('magic');
          this.spawnFloat(nx, ny, 'DISORIENTED!', '#b784ff');
          for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
              if (Math.abs(dx) + Math.abs(dy) >= 2 && floor.explored[ny + dy]?.[nx + dx]) {
                floor.explored[ny + dy][nx + dx] = false;
              }
            }
          }
          this.addLog(
            `MINOTAUR LABYRINTH HAZE! Dizzying magic twists your sense of direction (${save.roll} vs ${save.target}) — portions of your map blur!`,
            'magic'
          );
          this.recomputeVisibility();
        } else {
          trig.triggered = true;
          this.addLog(`${leader.name} shakes off the Minotaur Labyrinth's confusion spell (${save.roll} vs ${save.target})!`, 'good');
        }
      } else if (trig.kind === 'throne_skeletons') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        const spawned = this.spawnMonstersAround(floor, 'skeleton', 4, nx, ny, 'Hall Skeleton');
        this.addLog(
          trig.message ?? 'CLATTER!! The moment you approach the ruby-studded throne, the silent skeletons propped along the walls jerk upright with rusted scimitars!',
          'danger'
        );
        if (spawned[0] && !this.state.combat.active) {
          this.engageMonster(spawned[0]);
        }
      } else if (trig.kind === 'cube_ambush') {
        trig.triggered = true;
        sfx.play('trap');
        const spawned = this.spawnMonstersAround(floor, 'gelatinous_cube', 1, nx, ny, 'Gelatinous Cube');
        this.addLog(
          trig.message ?? 'SHLURP!! A nearly invisible 10-foot GELATINOUS CUBE glides silently out of the shadows, sealing the storage corridor!',
          'danger'
        );
        if (spawned[0] && !this.state.combat.active) {
          this.engageMonster(spawned[0]);
        }
      } else if (trig.kind === 'ruby_glow_warning') {
        trig.triggered = true;
        sfx.play('magic');
        this.vfx.spawnHolyWave(nx, ny);
        this.spawnFloat(nx, ny, 'RUBY GLOW!', '#ff6e59');
        this.addLog(
          trig.message ?? 'A pulsing wall of crimson light shimmers behind the archway. Faerie Protectors whisper: "We hold the breach open for you—shatter the Eye of Arik and leave Princess Argenta’s royal chambers untouched!"',
          'magic'
        );
      } else if (trig.kind === 'haunted_ballroom') {
        trig.triggered = true;
        sfx.play('magic');
        this.vfx.spawnBurst(nx, ny, 16, ['#dbe4f0', '#b784ff', '#62e5ff'], 75, 360);
        this.spawnFloat(nx, ny, 'PHANTOM WALTZ!', '#b784ff');
        let spooked = 0;
        for (const m of this.getLivingParty()) {
          const save = this.rollSavingThrow(m, 'spells');
          if (!save.passed) {
            spooked += 1;
            const chill = rollDie(4);
            m.stenchedRounds = Math.max(m.stenchedRounds ?? 0, 2);
            this.damagePartyMember(m, chill, 'Haunted Ballroom Phantoms');
          }
        }
        if (spooked > 0) {
          this.addLog(
            `HAUNTED BALLROOM! Spectral waltzing nobles spin through your ranks — ${spooked} companion(s) reel in icy dread (-1d4 HP & shaken)!`,
            'danger'
          );
        } else {
          this.addLog('Ghostly noble dancers glide silently across the marble ballroom, but your party steels its nerve!', 'good');
        }
      } else if (trig.kind === 'guillotine_blade') {
        trig.triggered = true;
        const thiefSpot = leader.heroClass === 'thief' && rollDie(6) <= 4;
        const save = this.rollSavingThrow(leader, 'paralysisStone');
        if (thiefSpot || save.passed) {
          sfx.play('door');
          this.spawnFloat(nx, ny, 'DODGED BLADE!', '#ffe07d');
          this.addLog(
            `SWOOSH-CLANG!! A bronze guillotine blade drops from the corridor ceiling — ${leader.name} dives clear in the nick of time!`,
            'good'
          );
        } else {
          const dmg = rollDie(10);
          sfx.play('trap');
          this.vfx.triggerShake(6, 240);
          this.spawnFloat(nx, ny, `GUILLOTINE -${dmg}!`, '#ff5c5c');
          this.addLog(
            `SWOOSH-CRACK!! A hidden ceiling guillotine slashes down on ${leader.name} for -${dmg} HP!`,
            'danger'
          );
          this.damagePartyMember(leader, dmg, 'Palace Guillotine Trap', true);
        }
      } else if (trig.kind === 'oil_pit_trap') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        const dmg = rollDie(6);
        this.spawnFloat(nx, ny, `OIL PIT -${dmg}!`, '#ff9447');
        if (!floor.hazards) floor.hazards = [];
        floor.hazards.push({ x: nx, y: ny, kind: 'fire', roundsLeft: 4 });
        this.addLog(
          `WHOOSH!! The floor gives way into an oil-slicked pit — sparks ignite the fumes as ${leader.name} scrambles out (-${dmg} HP)!`,
          'danger'
        );
        this.damagePartyMember(leader, dmg, 'Palace Oil Pit Trap');
      } else if (trig.kind === 'rolling_boulder') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(9, 420);
        const save = this.rollSavingThrow(leader, 'breath');
        if (save.passed) {
          this.spawnFloat(nx, ny, 'DODGED BOULDER!', '#ffe07d');
          this.addLog(
            'RUMBLE-CRAAASH!! A 10-foot stone boulder roars down the burial corridor — your party dives into a side alcove just in time!',
            'good'
          );
        } else {
          const dmg = rollDice(2, 6);
          this.spawnFloat(nx, ny, `BOULDER -${dmg}!`, '#ff5c5c');
          this.addLog(
            `RUMBLE-CRAAASH!! A 10-foot rolling boulder clips ${leader.name} for -${dmg} HP before slamming into the far wall!`,
            'danger'
          );
          this.damagePartyMember(leader, dmg, 'Rolling Boulder Trap', true);
        }
      } else if (trig.kind === 'pendulum_blades') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        const save = this.rollSavingThrow(leader, 'breath');
        if (save.passed) {
          this.spawnFloat(nx, ny, 'DUCKED BLADES!', '#ffe07d');
          this.addLog('SWOOSH-SWOOSH!! Three slime-coated pendulum scythes swing from the tomb ceiling — you duck clean beneath them!', 'good');
        } else {
          const dmg = rollDie(10);
          this.spawnFloat(nx, ny, `PENDULUM -${dmg}!`, '#ff5c5c');
          this.addLog(`SWOOSH!! Swinging ceiling pendulum blades slash ${leader.name} for -${dmg} HP! (The green goo on the blades is harmless!)`, 'danger');
          this.damagePartyMember(leader, dmg, 'Pendulum Blade Trap', true);
        }
      } else if (trig.kind === 'b6_collapsing_beam') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(6, 280);
        const save = this.rollSavingThrow(leader, 'breath');
        if (save.passed) {
          this.spawnFloat(nx, ny, 'DODGED BEAM!', '#ffe07d');
          this.addLog('CRACK!! The kobolds yank away their makeshift timber prop, dropping the cellar ceiling beam — you leap clear!', 'good');
        } else {
          const dmg = rollDie(6);
          this.spawnFloat(nx, ny, `BEAM -${dmg}!`, '#ff5c5c');
          this.addLog(`CRACK-BOOM!! The kobolds’ tricked cellar beam crashes onto ${leader.name} for -${dmg} HP!`, 'danger');
          this.damagePartyMember(leader, dmg, 'Kobold Collapsing Beam');
        }
      } else if (trig.kind === 'b6_refuse_pit') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(4, 200);
        const save = this.rollSavingThrow(leader, 'paralysisStone');
        if (save.passed) {
          this.spawnFloat(nx, ny, 'LEAPED CLEAR!', '#ffe07d');
          this.addLog('SPLORCH!! The inn’s rotting refuse cistern bursts open above you — your party leaps clear of the filth!', 'good');
        } else {
          leader.stenchedRounds = Math.max(leader.stenchedRounds ?? 0, 4);
          this.spawnFloat(nx, ny, 'STENCH (-2 ATK)!', '#8fff6b');
          this.addLog(`SPLORCH!! Foul inn slops deluge ${leader.name} from a collapsing refuse pit (-2 ATK for 4 rounds)!`, 'warn');
        }
      } else if (trig.kind === 'b6_veiled_ambush_lamps') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(4, 180);
        this.state.supplies.torchTurnsLeft = Math.min(this.state.supplies.torchTurnsLeft, 6);
        this.spawnFloat(nx, ny, 'LAMPS OUT!', '#b784ff');
        this.addLog('CLICK-WHOOSH!! Hooded figures shutter every Specularum streetlamp at once — darkness falls over Lantern Alley for the Veiled Society ambush!', 'danger');
      } else if (trig.kind === 'b6_collapsing_booth') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        const save = this.rollSavingThrow(leader, 'breath');
        if (save.passed) {
          this.spawnFloat(nx, ny, 'VAULTED BOOTH!', '#ffe07d');
          this.addLog('CRASH!! Fleeing Society crossbowmen topple a fruit vendor’s stall across the alley — you vault cleanly over the wreckage!', 'good');
        } else {
          const dmg = rollDie(6);
          this.spawnFloat(nx, ny, `BOOTH -${dmg}!`, '#ff5c5c');
          this.addLog(`CRASH!! A sabotaged merchant booth slams into ${leader.name} (-${dmg} HP) during the alley chase!`, 'danger');
          this.damagePartyMember(leader, dmg, 'Collapsing Vendor Booth');
        }
      } else if (trig.kind === 'b6_riot_crowd') {
        trig.triggered = true;
        sfx.play('step');
        this.spawnFloat(nx, ny, 'RIOT CROWD!', '#ffb347');
        this.addLog('PANICKED CROWD!! Dozens of fleeing market-goers surge through the lane — push through carefully so the hooded killers don’t slip away!', 'warn');
      } else if (trig.kind === 'b6_runaway_cart') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(7, 300);
        const bestHero = [...this.getLivingHeroes()].sort((a, b) => getEffectiveStr(b) - getEffectiveStr(a))[0];
        if (bestHero && getEffectiveStr(bestHero) >= 16) {
          this.state.delveMonsterXp += 75;
          this.spawnFloat(nx, ny, 'CART STOPPED! +75 XP', '#ffe07d');
          this.addLog(`HEROIC FEAT!! A runaway fishmonger’s cart barrels down the cobbles — ${bestHero.name} braces and halts it bare-handed, saving two bystanders (+75 XP)!`, 'gold');
        } else {
          const save = this.rollSavingThrow(leader, 'breath');
          if (save.passed) {
            this.spawnFloat(nx, ny, 'DODGED CART!', '#ffe07d');
            this.addLog('CLATTER-SMASH!! A runaway fishmonger’s cart hurtles down the hill — you dive into a doorway as mackerel rain across the cobbles!', 'good');
          } else {
            const dmg = rollDie(8);
            this.spawnFloat(nx, ny, `CART -${dmg}!`, '#ff5c5c');
            this.addLog(`CLATTER-SMASH!! A runaway fishmonger’s cart clips ${leader.name} for -${dmg} HP as it smashes down the slope!`, 'danger');
            this.damagePartyMember(leader, dmg, 'Runaway Fishmonger Cart');
          }
        }
      } else if (trig.kind === 'water_trap') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        const dmg = rollDie(6);
        this.spawnFloat(nx, ny, `FLOOD -${dmg}!`, '#5ea6ff');
        this.addLog(
          `SLAAAM!! Stone doors lock as churning water floods the chamber! You brace and wedge a drain open after taking -${dmg} battering dmg!`,
          'danger'
        );
        this.damagePartyMember(leader, dmg, 'Tier 3 Water Trap');
      } else if (trig.kind === 'crashing_walls') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(7, 320);
        const save = this.rollSavingThrow(leader, 'breath');
        const dmg = save.passed ? 2 : rollDie(8);
        this.spawnFloat(nx, ny, `CRASHING WALLS -${dmg}!`, '#ff9447');
        this.addLog(
          `BOOM!! The corridor walls slam together and spring apart (-${dmg} HP) — the thunderous echo alerts Evil Cleric Darius ahead!`,
          'danger'
        );
        this.damagePartyMember(leader, dmg, 'Crashing Walls Trap', true);
        this.emitDungeonNoise(floor, nx, ny, 10, false);
      } else if (trig.kind === 'ghostly_haunts') {
        trig.triggered = true;
        sfx.play('magic');
        this.vfx.spawnHolyWave(nx, ny);
        this.spawnFloat(nx, ny, 'ROYAL HAUNTS!', '#62e5ff');
        const save = this.rollSavingThrow(leader, 'spells');
        if (!save.passed) {
          leader.stenchedRounds = Math.max(leader.stenchedRounds ?? 0, 2);
          this.addLog(
            'GHOSTLY HAUNTS: Shimmering phantoms of King Alexander & Queen Zenobia warn "Turn back; only death awaits you!" — icy dread rattles your nerves!',
            'magic'
          );
        } else {
          this.addLog(
            'GHOSTLY HAUNTS: Spectral visions of King Alexander & Queen Zenobia warn you away, yet your band stands resolute!',
            'magic'
          );
        }
      } else if (trig.kind === 'zargon_slide') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(6, 260);
        this.spawnFloat(nx, ny, 'SLIDE TO ZARGON!', '#ff5c5c');
        this.addLog(
          trig.message ?? 'WHOOOSH!! The stone hallway tilts into a greased chute — tumbling you straight toward Room 100, the slime-covered LAIR OF ZARGON!',
          'danger'
        );
      } else if (trig.kind === 'steam_geyser') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(5, 220);
        const save = this.rollSavingThrow(leader, 'breath');
        const dmg = save.passed ? Math.max(1, Math.floor(rollDie(6) / 2)) : rollDie(6);
        this.spawnFloat(nx, ny, `STEAM JET -${dmg}!`, '#ff9f43');
        this.addLog(
          trig.message ?? `HSSSSSH!! A volcanic Steam Geyser erupts beneath ${leader.name} (${save.passed ? 'Save vs Breath halves' : 'full scald'} — ${dmg} Steam Burn)!`,
          'danger'
        );
        this.damagePartyMember(leader, dmg, 'Volcanic Steam Burn');
      } else if (trig.kind === 'trapdoor_chute') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(7, 300);
        const save = this.rollSavingThrow(leader, 'breath');
        const fallDmg = save.passed ? Math.max(1, Math.floor(rollDie(6) / 2)) : rollDie(6);
        this.damagePartyMember(leader, fallDmg, 'Trapdoor Chute Fall');
        const targetDepth = trig.targetDepth ?? 4;
        this.addLog(
          trig.message ?? `WHOOOSH!! The iron floor drops open — plummeting your party 300 feet down a smooth chute into the Twisting Labyrinth (Level II)! (${leader.name} takes ${fallDmg} tumble dmg)`,
          'danger'
        );
        if (!this.isPartyWiped()) {
          this.teleportPartyToFloor(targetDepth, trig.targetX, trig.targetY, undefined, 'Trapdoor Chute');
        }
        return true;
      } else if (trig.kind === 'chamber_darkness') {
        trig.triggered = true;
        const hasMagicLight =
          (this.state.supplies.lightSpellTurns ?? 0) > 0 ||
          this.getLivingParty().some(
            (m) => m.weaponTrait === 'glowing_light' || m.trinketTrait === 'revealing'
          );
        if (hasMagicLight) {
          this.spawnFloat(nx, ny, 'DARKNESS PIERCED!', '#ffe07d');
          this.addLog(
            'CHAMBER OF DARKNESS (#91): Unnatural gloom clings to the cavern, but your magical radiance pierces it—revealing a fallen Cleric’s pouch!',
            'magic'
          );
        } else {
          this.state.supplies.torchTurnsLeft = 0;
          this.spawnFloat(nx, ny, 'PITCH DARK!', '#b784ff');
          this.addLog(
            trig.message ?? 'CHAMBER OF DARKNESS (#91): Magical darkness snuffs your mundane torchlight! Cast Light or wield a Glowing Blade to search clearly.',
            'warn'
          );
        }
      } else if (trig.kind === 'b7_gas_room') {
        // B7 Room 77: Explosive Gas-Filled Room — explodes 2d6 if carrying an open torch (safe with Lantern of Revealing or Light spell / no open flame)!
        const hasSafeLight =
          (this.state.supplies.lightSpellTurns ?? 0) > 0 ||
          this.getLivingParty().some((m) => m.trinketTrait === 'revealing' || m.weaponTrait === 'glowing_light');
        const hasOpenFlame = this.state.supplies.torchTurnsLeft > 0 && !hasSafeLight;
        if (hasOpenFlame && !trig.triggered) {
          trig.triggered = true;
          sfx.play('fire');
          this.vfx.triggerShake(9, 360);
          this.vfx.spawnBurst(nx, ny, 22, ['#ff4422', '#ffaa33', '#fff0a0'], 110, 420);
          this.addLog(
            'KABOOM!! Your open torch ignites the leaking alchemical gas in Area 77 (2d6 blast — Save vs. Death for half; hooded lanterns or Light spells prevent ignition)!',
            'danger'
          );
          for (const h of this.getLivingParty()) {
            const raw = rollDice(2, 6);
            const save = this.rollSavingThrow(h, 'deathPoison');
            const dmg = save.passed ? Math.max(1, Math.floor(raw / 2)) : raw;
            this.spawnFloat(h.x, h.y, `GAS BLAST -${dmg}!`, '#ff5c5c');
            this.damagePartyMember(h, dmg, 'Gas-Filled Room Explosion');
          }
        } else if (!trig.triggered) {
          trig.triggered = true;
          this.spawnFloat(nx, ny, 'GAS SAFE!', '#8fff6b');
          this.addLog('Room 77 reeks of explosive chemical vapor—thankfully your safe magical light / unlit flame does not ignite it!', 'good');
        }
      } else if (trig.kind === 'b7_transmuter_arch') {
        // B7 Rooms 87/102/105: Glowing Silver Archway turns greedy delvers into Platinum Statues!
        if (!this.getWorldFlag('b7_witches_banished')) {
          sfx.play('trap');
          this.vfx.triggerShake(7, 280);
          const victim = this.getLeader();
          if (victim) {
            const save = this.rollSavingThrow(victim, 'paralysisStone');
            if (!save.passed) {
              victim.petrified = true;
              this.spawnFloat(victim.x, victim.y, 'PLATINUM STATUE!', '#e2f1ff');
              this.addLog(
                `TRANSMUTER ARCHWAY!! ${victim.name} steps through the glowing silver arch and turns into a gleaming PLATINUM STATUE! (Banishing the Three Witches with the Black Opal Eye—or Stone-to-Flesh—will restore them!)`,
                'danger'
              );
            } else {
              this.spawnFloat(victim.x, victim.y, 'DODGED ARCH!', '#ffe07d');
              this.addLog(
                `${victim.name} jerks back at the blinding silver flash of Elyas’s Transmuter Arch just in time—do NOT cross the glowing arches!`,
                'warn'
              );
            }
          }
        }
      } else if (trig.kind === 'b7_trilena_compulsion') {
        trig.triggered = true;
        if (!this.getWorldFlag('b7_witches_banished')) {
          const candidates = this.getLivingHeroes().filter((h) => h.abilities.cha >= 15);
          const target = candidates.sort((a, b) => b.abilities.cha - a.abilities.cha)[0];
          if (target) {
            const save = this.rollSavingThrow(target, 'spells');
            if (!save.passed) {
              this.setWorldFlag('b7_trilena_freed', true);
              sfx.play('magic');
              this.spawnFloat(target.x, target.y, 'TRILENA AWAKENS!', '#ff5c5c');
              this.addLog(
                `TRILENA’S COMPULSION!! ${target.name} (CHA ${target.abilities.cha}) is pulled toward the pulsing RED western dragon eye! Red light flares as TRILENA manifests—socket the purified Black Opal Eye in the Dragon Throne to banish her and restore ${target.name}’s spirit!`,
                'danger'
              );
              const boss = spawnNamedBoss('b7_trilena', Math.max(3, nx - 1), ny);
              if (boss) {
                boss.alerted = true;
                floor.monsters.push(boss);
              }
            } else {
              this.spawnFloat(target.x, target.y, 'RESISTED TRILENA!', '#ffe98a');
              this.addLog(
                `${target.name} shakes off the pulsing red dragon eye’s mental lure — Trilena remains trapped inside the stone!`,
                'magic'
              );
            }
          } else {
            this.addLog(trig.message ?? 'The pulsing red eye of Trilena’s western dragon statue glares hungrily across the Sanctum!', 'warn');
          }
        }
      } else if (trig.kind === 'b7_rahib_escape') {
        trig.triggered = true;
        sfx.play('fire');
        this.vfx.spawnBurst(nx, Math.max(1, ny - 1), 16, ['#ff5c22', '#ffaa33', '#b784ff'], 90, 380);
        this.addLog(
          trig.message ?? 'THE RAHIB vanishes in a roaring flash of flame down the altar trapdoor! The 15-foot clay statue cracks open into a FOUR-ARMED BONE GOLEM!',
          'warn'
        );
      } else if (trig.kind === 'b7_bandit_ambush') {
        trig.triggered = true;
        this.spawnFloat(nx, ny, 'NOT SISWA!', '#ffe07d');
        this.addLog(
          trig.message ?? 'Four ragged bandits spill out of the north portal, then halt: "Hold! They aren’t Siswa!" Talk to Teikus nearby!',
          'gold'
        );
      } else if (trig.kind === 'b7_well_chute') {
        sfx.play('trap');
        this.addLog(
          trig.message ?? 'You drop 50 feet down the Well of Punishment onto stuffed leather mats in Area 48 (Floor 3)!',
          'warn'
        );
        this.teleportPartyToFloor(trig.targetDepth ?? 3, trig.targetX ?? 27, trig.targetY ?? 17, undefined, 'Well of Punishment');
        return true;
      } else if (trig.kind === 'b7_slide_stairs') {
        const leader = this.getLeader();
        if (leader) {
          const roll = rollDie(20);
          if (roll > Math.max(3, leader.abilities.dex - 4)) {
            sfx.play('trap');
            this.spawnFloat(nx, ny, 'SLIDE CHUTE!', '#ffae38');
            this.addLog(
              trig.message ?? 'The East Stairs flatten into a slick chute — your party tumbles down into the East Vault (-2 HP)!',
              'warn'
            );
            this.damagePartyMember(leader, 2, 'East Stairs Slide');
          }
        }
      } else if (trig.kind === 'b7_father_haunt') {
        trig.triggered = true;
        sfx.play('magic');
        this.vfx.spawnHolyWave(nx, ny);
        this.spawnFloat(nx, ny, 'FATHER’S HAUNT', '#a8e6ff');
        this.addLog(
          trig.message ?? 'The Haunt of Rahasia’s Father whispers: "Hasan is in the dungeon south; my gold is toward the north; an ally in the dragon guard waits before the gold. The Rahib is but a pawn!"',
          'magic'
        );
      } else if (trig.kind === 'b8_avalanche') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(9, 320);
        this.addLog(
          trig.message ?? 'ROCKSLIDE!! Loose boulders thunder across the Northern Trail — roll Save vs. Death or suffer 2d4 damage!',
          'danger'
        );
        for (const h of this.getLivingParty()) {
          const save = this.rollSavingThrow(h, 'deathPoison');
          if (save.passed) {
            this.spawnFloat(h.x, h.y, 'DODGED!', '#7ef5a8');
          } else {
            const rockDmg = rollDice(2, 4);
            this.spawnFloat(h.x, h.y, `ROCKSLIDE -${rockDmg}!`, '#ff6b4a');
            this.damagePartyMember(h, rockDmg, 'Krayzen Mountain Avalanche');
          }
        }
      } else if (trig.kind === 'b8_tuma_fear') {
        trig.triggered = true;
        sfx.play('turn');
        this.vfx.spawnHolyWave(nx, ny);
        this.spawnFloat(nx, ny, 'GHOSTLY HORDE!', '#7effa8');
        this.addLog(
          trig.message ?? 'Phantom trumpets echo between Tuma’s silent doorless metal towers — inspect the charging Ghostly Horde ahead! (Remember: fear feeds them; blindfolds or Remove Fear break the illusion!)',
          'magic'
        );
      } else if (trig.kind === 'b8_singing_skulls') {
        trig.triggered = true;
        sfx.play('trap');
        this.spawnFloat(nx, ny, 'SINGING SKULLS!', '#ffae38');
        this.addLog(
          trig.message ?? 'WHOOO-EEEE!! Two dozen Singing Skulls Goblins whirl bone whistles on the ridge ahead — inspect them! (Capt. Sternslate warned they flee in terror from ANY display of magic!)',
          'warn'
        );
      } else if (trig.kind === 'b9_elwyn_trap_door') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(8, 300);
        this.spawnFloat(nx, ny, 'IRON DOOR SLAMS!', '#ff6b4a');
        this.addLog(
          trig.message ?? 'BOOM!! A musical, low-pitched female voice echoes through the dark iron spire: "Who dares enter the Shrine of Elwyn unbidden? TURN BACK NOW, for ahead lies certain death!"',
          'danger'
        );
      } else if (trig.kind === 'b9_elwyn_hinge_floor') {
        trig.triggered = true;
        sfx.play('trap');
        this.vfx.triggerShake(9, 320);
        this.state.supplies.torchTurnsLeft = 0;
        this.deployPartyNear(floor, 5, 2);
        this.recomputeVisibility();
        this.spawnFloat(5, 2, 'HINGED FLOOR DROP!', '#ffae38');
        this.addLog(
          trig.message ?? 'WHOOSH!! The hinged stone floor of Room 5 swings open beneath your boots, tumbling you into the dark Lower Orc Lair (5b) while blowing out your torches!',
          'danger'
        );
        this.checkForCombatTrigger();
      }
    }

    return false;
  }

  /** Sleeper Traitor Companions turn hostile mid-combat inside their module dungeons (B2 Brother Malvyn, B3 Doppelganger & Candella)! */
  private checkTraitorBetrayal(floor: DungeonFloor): void {
    const curDungeon = getCurrentDungeon(this.state);
    if (!curDungeon) return;
    const traitorIdx = this.state.party.findIndex((m) => {
      if (!m.alive || !m.traitorId) return false;
      if (m.traitorId === 'keep_evil_priest_7b') {
        return curDungeon.id === 'caverns_of_chaos' || curDungeon.id === 'borderlands_wilds';
      }
      if (m.traitorId === 'b3_doppelganger_traitor' || m.traitorId === 'b3_candella_thief') {
        return curDungeon.id === 'palace_of_silver_princess';
      }
      return true;
    });
    if (traitorIdx === -1) return;

    const traitor = this.state.party[traitorIdx];
    const tid = traitor.traitorId!;
    this.state.party.splice(traitorIdx, 1);
    const hostileBoss = spawnNamedBoss(tid, traitor.x, traitor.y);
    if (hostileBoss) {
      hostileBoss.alerted = true;
      hostileBoss.disposition = 'hostile';
      hostileBoss.reactionRolled = true;
      floor.monsters.push(hostileBoss);
      sfx.play('trap');
      this.vfx.triggerShake(8, 340);
      this.spawnFloat(traitor.x, traitor.y, 'BETRAYAL!!', '#ff5c5c');
      if (tid === 'keep_evil_priest_7b') {
        this.setWorldFlag('b2_priest_betrayed', true);
        this.addLog(
          `TREACHERY!! ${traitor.name} laughs darkly and raises his Mace +1 against YOUR backs! "FOOLS! The Curate warned you—Chaos claims your souls!"`,
          'danger'
        );
      } else if (tid === 'b3_doppelganger_traitor') {
        this.setWorldFlag('b3_doppelganger_revealed', true);
        this.addLog(
          `SHAPESHIFTER AMBUSH!! "${traitor.name}" melts into a gaunt gray-skinned DOPPELGANGER and lunges at your backs mid-battle!`,
          'danger'
        );
      } else if (tid === 'b3_candella_thief') {
        const stolen = Math.min(this.state.carriedGp, 75);
        this.state.carriedGp = Math.max(0, this.state.carriedGp - stolen);
        this.setWorldFlag('b3_candella_betrayed', true);
        this.addLog(
          `BACKSTAB!! ${traitor.name} flashes a cutpurse grin${stolen > 0 ? `, snatches ${stolen} GP from your belt,` : ''} and draws a hidden dagger! "Sorry darlings—every thief for herself!"`,
          'danger'
        );
      }
    }
  }

  /** Authentic B3 Room 76 Finale: Shatter the Eye of Arik via any of 3 canonical methods + Palace Honor Anti-Looting Check! */
  private resolveB3EyeOfArikFinale(method: 'harp' | 'statuettes' | 'sword'): void {
    if (this.getWorldFlag('b3_eye_destroyed')) return;
    this.setWorldFlag('b3_eye_destroyed', true);
    this.setWorldFlag('b3_victory_method', method);

    const leader = this.getLeader();
    sfx.play('levelup');
    if (leader) {
      this.vfx.spawnBurst(leader.x, leader.y, 28, ['#ffffff', '#62e5ff', '#ffe07d', '#ff6e59'], 120, 560);
      this.spawnFloat(leader.x, leader.y, 'EYE SHATTERED!!', '#ffe07d');
    }

    if (method === 'harp') {
      this.addLog(
        'THREE CRYSTAL NOTES!! You strike Rowena’s pure silver chord on the Ice Harp — the Eye of Arik resonates violently and SHATTERS into harmless crimson dust!',
        'gold'
      );
    } else if (method === 'statuettes') {
      this.addLog(
        'ARIKSBANE AWAKENS!! Holding aloft the two Silver Dragon Statuettes shatters the Dimensional Ice — the magnificent white dragon ARIKSBANE roars through the Throne Room and freezes the Eye of Arik to glittering splinters!',
        'gold'
      );
    } else {
      // Disintegrate the Ruby Sword of Arik from pack or hero hand
      const rubyTplName = NAMED_ITEMS.b3_ruby_sword_arik.name;
      const packIdx = this.state.pack.findIndex(
        (i) => i.namedId === 'b3_ruby_sword_arik' || i.name === rubyTplName
      );
      if (packIdx >= 0) {
        this.state.pack.splice(packIdx, 1);
      } else {
        for (const h of this.getLivingHeroes()) {
          if (h.weaponDisplayName === rubyTplName) {
            h.weaponId = 'longsword';
            h.weaponMagicBonus = 0;
            h.weaponDisplayName = undefined;
            h.weaponTrait = undefined;
            break;
          }
        }
      }
      this.addLog(
        'THE RUBY SWORD STRIKES HOME!! The moment Arik’s cursed blade touches the Eye of Arik, both artifacts flare blinding scarlet and DISINTEGRATE into nothingness!',
        'gold'
      );
    }

    // Mark dungeon conquered & complete quest_b3_eye_of_arik!
    const palace = this.state.world.dungeons['palace_of_silver_princess'];
    if (palace) {
      this.applyBossThreatRelief(palace, true);
    }
    const q = this.state.world.quests['quest_b3_eye_of_arik'];
    if (q && (q.status === 'active' || q.status === 'available')) {
      q.progress = q.targetCount;
      if (q.status === 'active') q.status = 'completed';
    }

    // Palace Honor Anti-Looting Check!
    const lootedRoyal = Boolean(this.getWorldFlag('b3_palace_looted'));
    const royalRewardGp = lootedRoyal ? 1500 : 3000;
    this.state.carriedGp += royalRewardGp;
    this.state.delveMonsterXp += 800;

    if (!lootedRoyal) {
      const medal = instantiateNamedItem('b3_silver_honor_medal');
      if (medal) this.state.pack.push(medal);
      this.addLog(
        `PRINCESS ARGENTA & ELLIS THE STRONG ARE FREE!! The petrified court awakens and the Ruby Glow fades from Haven! Seeing her royal chambers untouched, Argenta awards your honorable band +${royalRewardGp} GP, +800 XP, and the SILVER HONOR MEDAL OF HAVEN!`,
        'gold'
      );
    } else {
      this.addLog(
        `PRINCESS ARGENTA & ELLIS THE STRONG ARE FREE!! Haven is saved — yet Argenta notes with quiet sorrow that her personal royal chambers were pilfered. She grants a halved reward of +${royalRewardGp} GP & +800 XP (Silver Honor Medal withheld).`,
        'warn'
      );
    }
  }

  /** Authentic B4 Expert Finale: Cast Zargon's Indestructible Black Horn into the Volcanic Eye of Zargon! */
  private resolveB4DestroyZargonHorn(): void {
    if (this.getWorldFlag('b4_horn_destroyed')) return;
    this.setWorldFlag('b4_horn_destroyed', true);

    // Consume Zargon's Black Horn from pack
    const hornIdx = this.state.pack.findIndex(
      (i) => i.namedId === 'b4_zargon_horn' || i.templateId === 'b4_zargon_horn'
    );
    if (hornIdx >= 0) this.state.pack.splice(hornIdx, 1);

    const leader = this.getLeader();
    sfx.play('levelup');
    if (leader) {
      this.vfx.spawnBurst(leader.x, leader.y, 30, ['#ff7b29', '#ffe07d', '#ff3333', '#ffffff'], 130, 600);
      this.spawnFloat(leader.x, leader.y, 'ZARGON UNMADE!!', '#ffe07d');
    }

    const lostCity = this.state.world.dungeons['lost_city_cynidicea'];
    if (lostCity) {
      this.applyBossThreatRelief(lostCity, true);
    }
    const q = this.state.world.quests['quest_b4_zargon_horn'];
    if (q && (q.status === 'active' || q.status === 'available')) {
      q.progress = q.targetCount;
      if (q.status === 'active') q.status = 'completed';
    }

    // Bonus if the party united all 3 Pyramid Factions (Gorm, Usamigaras & Madarua)!
    const unitedAll =
      Boolean(this.getWorldFlag('b4_joined_gorm')) &&
      Boolean(this.getWorldFlag('b4_joined_usamigaras')) &&
      Boolean(this.getWorldFlag('b4_joined_madarua'));
    const rewardGp = unitedAll ? 3500 : 2500;
    this.state.carriedGp += rewardGp;
    this.state.delveMonsterXp += 1200;

    const signet = instantiateNamedItem('b4_cynidicea_crown');
    if (signet) this.state.pack.push(signet);

    this.addLog(
      `THE EYE OF ZARGON CLAIMS THE HORN!! Zargon’s Black Horn shatters in volcanic fire — the ancient horror can NEVER regenerate! The dream-fog lifts from Underground Cynidicea! You earn +${rewardGp} GP${unitedAll ? ' (incl. +1,000 GP Three-Faction Unity Bonus!)' : ''}, +1,200 XP, and the ROYAL SIGNET OF RESTORED CYNIDICEA (+2 AC & Saves)!`,
      'gold'
    );
  }

  /** Authentic B5 Area 30 Table 4: Garden of the Magic Fountain (1d8 permanent gamble, once per hero!) */
  private resolveB5MagicFountain(): void {
    const heroes = this.getLivingHeroes();
    const eligible = heroes.filter((h) => !this.getWorldFlag(`b5_fountain_${h.id}`));
    if (eligible.length === 0) {
      this.addLog('Every living hero has already drunk from the Monastery Magic Fountain — its clear waters offer no further magic.', 'normal');
      return;
    }

    for (const h of eligible) {
      this.setWorldFlag(`b5_fountain_${h.id}`, true);
      const roll = rollDie(8);
      sfx.play(roll >= 4 ? 'levelup' : 'magic');

      if (roll === 1) {
        h.abilities.str = Math.max(3, h.abilities.str - 1);
        h.abilities.int = Math.max(3, h.abilities.int - 1);
        h.abilities.wis = Math.max(3, h.abilities.wis - 1);
        h.abilities.con = Math.max(3, h.abilities.con - 1);
        h.abilities.dex = Math.max(3, h.abilities.dex - 1);
        h.abilities.cha = Math.max(3, h.abilities.cha - 1);
        this.spawnFloat(h.x, h.y, '-1 ALL STATS!', '#ff5c5c');
        this.addLog(`Magic Fountain (1d8=1): Bitter chill saps ${h.name} — permanent -1 to ALL ability scores!`, 'danger');
      } else if (roll === 2) {
        h.maxHp = Math.max(1, h.maxHp - 1);
        h.hp = Math.min(h.hp, h.maxHp);
        this.spawnFloat(h.x, h.y, '-1 MAX HP!', '#ff7b29');
        this.addLog(`Magic Fountain (1d8=2): Acrid water burns ${h.name} — permanent -1 Max HP (now ${h.maxHp})!`, 'danger');
      } else if (roll === 3) {
        h.paralyzedRounds = 2;
        this.spawnFloat(h.x, h.y, 'PARALYZED!', '#b784ff');
        this.addLog(`Magic Fountain (1d8=3): ${h.name} stiffens in sudden paralysis for 2 turns!`, 'warn');
      } else if (roll === 4) {
        h.maxHp += 2;
        h.hp = Math.min(h.maxHp, h.hp + 2);
        this.spawnFloat(h.x, h.y, '+2 MAX HP!', '#58c96b');
        this.addLog(`Magic Fountain (1d8=4): Golden warmth surges through ${h.name} — permanent +2 Max HP (now ${h.maxHp})!`, 'gold');
      } else if (roll === 5) {
        const prime = h.heroClass ? CLASS_META[h.heroClass].primeReq : 'str';
        h.abilities[prime] = Math.min(18, h.abilities[prime] + 1);
        this.spawnFloat(h.x, h.y, `+1 ${prime.toUpperCase()}!`, '#ffe07d');
        this.addLog(`Magic Fountain (1d8=5): Monastic clarity sharpens ${h.name} — permanent +1 ${prime.toUpperCase()} (now ${h.abilities[prime]})!`, 'gold');
      } else if (roll === 6) {
        h.abilities.dex = Math.min(18, h.abilities.dex + 2);
        this.spawnFloat(h.x, h.y, '+2 DEX!', '#62e5ff');
        this.addLog(`Magic Fountain (1d8=6): Quicksilver grace fills ${h.name} — permanent +2 DEX (now ${h.abilities.dex})!`, 'gold');
      } else if (roll === 7) {
        h.abilities.str = Math.min(18, h.abilities.str + 2);
        h.abilities.con = Math.min(18, h.abilities.con + 2);
        this.spawnFloat(h.x, h.y, '+2 STR & CON!', '#ffe07d');
        this.addLog(`Magic Fountain (1d8=7): Titanic vitality floods ${h.name} — permanent +2 STR & +2 CON!`, 'gold');
      } else {
        h.abilities.str = Math.min(18, h.abilities.str + 1);
        h.abilities.int = Math.min(18, h.abilities.int + 1);
        h.abilities.wis = Math.min(18, h.abilities.wis + 1);
        h.abilities.con = Math.min(18, h.abilities.con + 1);
        h.abilities.dex = Math.min(18, h.abilities.dex + 1);
        h.abilities.cha = Math.min(18, h.abilities.cha + 1);
        this.spawnFloat(h.x, h.y, '+1 ALL STATS!!', '#ffe07d');
        this.addLog(`Magic Fountain (1d8=8): MIRACULOUS ELIXIR!! ${h.name} gains permanent +1 to ALL ability scores!!`, 'gold');
      }
    }
  }

  /** Authentic B5 Area 101: Subdue / Outwit the Young Red Dragon into truce & tribute! */
  private resolveB5SubdueDragon(floor: DungeonFloor | null): void {
    this.setWorldFlag('b5_dragon_subdued', true);
    if (floor) {
      for (const m of floor.monsters) {
        if (m.alive && (m.bossId === 'b5_red_dragon' || m.kind === 'red_dragon')) {
          m.disposition = 'surrendered';
          m.alerted = false;
          this.spawnFloat(m.x, m.y, 'SUBDUED!', '#ffe07d');
        }
      }
    }
    const hill = this.state.world.dungeons['horror_on_the_hill'];
    if (hill) {
      this.applyBossThreatRelief(hill, true);
    }
    const q = this.state.world.quests['quest_b5_red_dragon'];
    if (q && (q.status === 'active' || q.status === 'available')) {
      q.progress = q.targetCount;
      if (q.status === 'active') q.status = 'completed';
    }
    this.state.delveMonsterXp += 1000;
    sfx.play('levelup');
    this.addLog(
      'RED DRAGON SUBDUED!! Impressed by your daring flattery and Dragonslayer poise, the Young Red Dragon concedes The Hill, yields its hoard’s Rod of Cancellation, and swears peace with Guido’s Fort! (+1,000 XP)',
      'gold'
    );
  }

  /** Authentic B1 Area XLV: Cavern of the Mystical Stone (1 permanent d20 gamble per hero!) */
  private resolveMysticalStoneGamble(floor: DungeonFloor | null): void {
    const heroes = this.getLivingHeroes();
    const eligible = heroes.filter((h) => !this.getWorldFlag(`quasqueton_stone_${h.id}`));
    if (eligible.length === 0) {
      this.addLog('Every living hero has already tasted a chip of the Mystical Stone—its glowing mica stays silent.', 'normal');
      return;
    }

    for (const h of eligible) {
      this.setWorldFlag(`quasqueton_stone_${h.id}`, true);
      const roll = rollDie(20);
      sfx.play(roll >= 11 ? 'levelup' : 'magic');

      if (roll <= 2) {
        h.blindedRounds = 3;
        this.spawnFloat(h.x, h.y, 'BLINDED!', '#ff7b29');
        this.addLog(`Mystical Stone (d20=${roll}): ${h.name}'s eyes flash white — temporarily BLINDED for 3 turns!`, 'warn');
      } else if (roll <= 4) {
        h.stenchedRounds = 6;
        this.spawnFloat(h.x, h.y, 'NAUSEA -2', '#8fff6b');
        this.addLog(`Mystical Stone (d20=${roll}): Bitter mineral fumes sicken ${h.name} (-2 ATK for 6 turns)!`, 'warn');
      } else if (roll === 5) {
        h.abilities.cha = Math.max(3, h.abilities.cha - 1);
        this.spawnFloat(h.x, h.y, '-1 CHA!', '#b784ff');
        this.addLog(`Mystical Stone (d20=${roll}): Violet freckles spread across ${h.name}'s brow — permanent -1 CHA (now ${h.abilities.cha})!`, 'danger');
      } else if (roll === 6) {
        h.silencedRounds = 8;
        this.spawnFloat(h.x, h.y, 'MUTED!', '#62e5ff');
        this.addLog(`Mystical Stone (d20=${roll}): ${h.name}'s voice vanishes in a shimmer — SILENCED for 8 turns!`, 'warn');
      } else if (roll <= 8) {
        h.hp = h.maxHp;
        h.poisoned = false;
        h.diseased = false;
        this.spawnFloat(h.x, h.y, 'FULL HEAL!', '#58c96b');
        this.addLog(`Mystical Stone (d20=${roll}): Warm light floods ${h.name}'s veins — FULL HP restored & ailments cured!`, 'good');
      } else if (roll <= 10) {
        h.invisible = true;
        this.spawnFloat(h.x, h.y, 'INVISIBLE!', '#67dcff');
        this.addLog(`Mystical Stone (d20=${roll}): ${h.name} fades into crystal mist — INVISIBLE (+4 ATK first strike)!`, 'magic');
      } else if (roll <= 12) {
        this.state.carriedGp += 500;
        this.spawnFloat(h.x, h.y, '+500 GP PEARL!', '#ffd859');
        this.addLog(`Mystical Stone (d20=${roll}): A flawless 500 GP iridescent pearl materializes inside ${h.name}'s palm!`, 'gold');
      } else if (roll === 13) {
        h.abilities.str = Math.min(18, h.abilities.str + 1);
        this.spawnFloat(h.x, h.y, '+1 STR!', '#ffd859');
        this.addLog(`Mystical Stone (d20=${roll}): Titan vigor surges into ${h.name} — permanent +1 STR (now ${h.abilities.str})!`, 'gold');
      } else if (roll === 14) {
        h.abilities.dex = Math.min(18, h.abilities.dex + 1);
        this.spawnFloat(h.x, h.y, '+1 DEX!', '#ffd859');
        this.addLog(`Mystical Stone (d20=${roll}): Quicksilver reflexes bless ${h.name} — permanent +1 DEX (now ${h.abilities.dex})!`, 'gold');
      } else if (roll === 15) {
        h.abilities.con = Math.min(18, h.abilities.con + 1);
        h.maxHp += 2;
        h.hp += 2;
        this.spawnFloat(h.x, h.y, '+1 CON +2 HP!', '#ffd859');
        this.addLog(`Mystical Stone (d20=${roll}): Stone resilience fortifies ${h.name} — permanent +1 CON & +2 Max HP!`, 'gold');
      } else if (roll === 16) {
        h.abilities.int = Math.min(18, h.abilities.int + 1);
        this.spawnFloat(h.x, h.y, '+1 INT!', '#62e5ff');
        this.addLog(`Mystical Stone (d20=${roll}): Arcane insight awakens in ${h.name} — permanent +1 INT (now ${h.abilities.int})!`, 'gold');
      } else if (roll === 17) {
        h.abilities.wis = Math.min(18, h.abilities.wis + 1);
        this.spawnFloat(h.x, h.y, '+1 WIS!', '#62e5ff');
        this.addLog(`Mystical Stone (d20=${roll}): Ancient clarity fills ${h.name} — permanent +1 WIS (now ${h.abilities.wis})!`, 'gold');
      } else if (roll === 18) {
        h.abilities.cha = Math.min(18, h.abilities.cha + 1);
        this.spawnFloat(h.x, h.y, '+1 CHA!', '#ffd859');
        this.addLog(`Mystical Stone (d20=${roll}): Regal presence crowns ${h.name} — permanent +1 CHA (now ${h.abilities.cha})!`, 'gold');
      } else if (roll === 19) {
        h.weaponMagicBonus = Math.min(3, (h.weaponMagicBonus ?? 0) + 1);
        this.spawnFloat(h.x, h.y, 'WEAPON +1!', '#ffe98a');
        this.addLog(`Mystical Stone (d20=${roll}): Runes blaze along ${h.name}'s weapon — permanently enchanted to +${h.weaponMagicBonus}!`, 'gold');
      } else {
        // d20 = 20: Full Heal + Permanent +2 Max HP + 250 GP crystal!
        h.maxHp += 2;
        h.hp = h.maxHp;
        this.state.carriedGp += 250;
        this.spawnFloat(h.x, h.y, 'BLESSED +2 HP!', '#ffe98a');
        this.addLog(`Mystical Stone (NATURAL 20!): ${h.name} absorbs pure starlight — +2 permanent Max HP, Full Heal & a 250 GP star-gem!`, 'gold');
      }
    }
    if (floor) this.recomputeVisibility();
  }

  /** Authentic B1 Area XXXII: Advisor Marevak's Locked Desk (d12 random curio/magic table!) */
  private resolveMarevakDeskLoot(): void {
    if (this.getWorldFlag('quasqueton_marevak_looted')) {
      this.addLog('Advisor Marevak’s mahogany drawers are already picked clean.', 'normal');
      return;
    }
    this.setWorldFlag('quasqueton_marevak_looted', true);
    const roll = rollDie(12);
    const giveNamed = (id: string) => {
      const it = instantiateNamedItem(id);
      if (it) {
        this.state.pack.push(it);
        this.addLog(`Marevak’s Desk (d12=${roll}): Found ${it.identified ? it.name : `${it.unidentifiedName ?? it.name} (Unidentified)`}!`, 'gold');
      }
    };

    sfx.play('chest');
    if (roll <= 2) {
      giveNamed('ring_prot_1');
    } else if (roll <= 4) {
      giveNamed('quasqueton_dagger_1');
    } else if (roll <= 6) {
      giveNamed('boots_of_silence');
    } else if (roll <= 8) {
      giveNamed('potion_invisibility');
    } else if (roll === 9) {
      this.state.pack.push({
        id: makeId('item'),
        category: 'scroll',
        templateId: 'scroll_web',
        name: 'Scroll of Web',
        identified: true,
        weightCn: 2,
        valueGp: 150,
        spellId: 'web',
      });
      this.addLog(`Marevak’s Desk (d12=${roll}): Found an arcane Scroll of Web tucked beneath leather ledgers!`, 'magic');
    } else if (roll === 10) {
      giveNamed('false_magic_wand');
    } else if (roll === 11) {
      giveNamed('cursed_scroll_cha');
    } else {
      giveNamed('bag_of_devouring');
    }
  }

  // =========================================================================
  // B7: RAHASIA — SPECIAL MECHANICS, CODED TELEPORT MAZES & CLIMAX
  // =========================================================================

  /** Captures the party via Siswa sleeping gas and places them inside Floor 3 Prison Cells (Area 49)! */
  private resolveB7CaptureToCells(message?: string): void {
    const temple = this.state.world.dungeons['temple_of_gray_mountain'];
    if (!temple) return;
    this.activeDialogue = null;
    this.state.world.currentLocation = { kind: 'dungeon', dungeonId: temple.id, depth: 3 };
    const floor = getOrGenerateFloor(temple, 3);
    const cellX = 12;
    const cellY = 17;
    this.deployPartyNear(floor, cellX, cellY);
    this.recomputeVisibility();
    sfx.play('sleep');
    this.addLog(
      message ?? 'Sleeping-gas vials shatter around you! You awaken locked in Temple Prison Cells (Floor 3, Area 49) — pick the lock or grab spare gear from unlocked Cell S!',
      'danger'
    );
  }

  /** Combines Elyas's Black Jade Ring + Rahasia's Pendant into the 3-charge Talisman of Rahasia! */
  private resolveB7JoinTalisman(): void {
    if (this.getWorldFlag('b7_talisman_forged')) return;
    const ringIdx = this.state.pack.findIndex(
      (i) => i.namedId === 'b7_black_jade_ring' || i.templateId === 'b7_black_jade_ring'
    );
    if (ringIdx >= 0) this.state.pack.splice(ringIdx, 1);
    const talisman = instantiateNamedItem('b7_talisman_rahasia');
    if (talisman) this.state.pack.push(talisman);
    this.setWorldFlag('b7_talisman_forged', true);
    const q = this.state.world.quests['quest_b7_rahasia_talisman'];
    if (q && (q.status === 'available' || q.status === 'active')) {
      q.progress = q.targetCount;
      q.status = 'completed';
    }
    sfx.play('levelup');
    const leader = this.getLeader();
    if (leader) {
      this.vfx.spawnHolyWave(leader.x, leader.y);
      this.spawnFloat(leader.x, leader.y, 'TALISMAN FORGED!', '#ffe98a');
    }
    this.addLog(
      'BRIGHT FLASH!! Pressing the Black Jade Ring into the golden pendant fuses them into the TALISMAN OF RAHASIA (3 charges: speaks "RAHASIA" for a 10-round anti-evil-magic ward)!',
      'gold'
    );
  }

  /** Purifies the Black Opal Eye atop the Speaking Obelisk (Area 96)! */
  private resolveB7PurifyOpal(): void {
    const idx = this.state.pack.findIndex(
      (i) => i.namedId === 'b7_black_opal_eye' || i.templateId === 'b7_black_opal_eye'
    );
    if (idx >= 0) this.state.pack.splice(idx, 1);
    const purified = instantiateNamedItem('b7_black_opal_purified');
    if (purified) this.state.pack.push(purified);
    this.setWorldFlag('b7_opal_purified', true);
    sfx.play('turn');
    const leader = this.getLeader();
    if (leader) {
      this.vfx.spawnHolyWave(leader.x, leader.y);
      this.spawnFloat(leader.x, leader.y, 'OPAL PURIFIED!', '#ffffff');
    }
    this.addLog(
      'STARLIGHT IGNITES!! A radiant spark flares deep inside the PURIFIED BLACK OPAL EYE! Carry it to the Dragon Throne in the Inner Sanctum (Area 100)!',
      'gold'
    );
  }

  /** Climax: Sockets the Purified Black Opal Eye into the Dragon Throne — banishing all 3 Witches forever! */
  private resolveB7SocketOpal(floor: DungeonFloor | null): void {
    if (this.getWorldFlag('b7_witches_banished')) return;
    const idx = this.state.pack.findIndex(
      (i) => i.namedId === 'b7_black_opal_purified' || i.templateId === 'b7_black_opal_purified'
    );
    if (idx >= 0) this.state.pack.splice(idx, 1);
    this.setWorldFlag('b7_witches_banished', true);

    // Restore any petrified / platinum-statue heroes & heal the party!
    for (const h of this.state.party) {
      if (h.alive) {
        h.petrified = false;
        h.paralyzedRounds = 0;
        h.hp = h.maxHp;
      }
    }

    // Banish any active witches on the current floor & free all Siswa!
    const dungeon = this.state.world.dungeons['temple_of_gray_mountain'];
    const activeFloorNow = getCurrentFloor(this.state);
    let banishedBossBannerFired = false;
    if (dungeon) {
      this.applyBossThreatRelief(dungeon, true);
      for (const fl of Object.values(dungeon.floors)) {
        for (const m of fl.monsters) {
          if (m.kind === 'witch_sister') {
            const wasAlive = m.alive;
            m.alive = false;
            m.hp = 0;
            if (wasAlive && activeFloorNow && fl.depth === activeFloorNow.depth) {
              if (!banishedBossBannerFired) {
                banishedBossBannerFired = true;
                this.triggerBossDeathSpectacle(m, false, 'Banished by the Black Opal Eye!');
              } else {
                const sp = getSpriteAtlas().canvases[m.kind] ?? null;
                this.vfx.spawnBossDeath(m.x, m.y, sp, 'eldritch', Boolean(m.boss));
              }
            }
          } else if (m.kind === 'siswa' || m.kind === 'siswa_guard') {
            m.disposition = 'truce';
            m.alerted = false;
          }
        }
      }
    }

    // Complete B7 finale quest + award milestone XP!
    const q = this.state.world.quests['quest_b7_banish_witches'];
    if (q && (q.status === 'available' || q.status === 'active')) {
      q.progress = q.targetCount;
      q.status = 'completed';
    }
    this.state.delveMonsterXp += 1500;
    sfx.play('levelup');
    const leader = this.getLeader();
    if (leader && floor) {
      this.vfx.spawnHolyWave(leader.x, leader.y);
      this.vfx.spawnBurst(leader.x, leader.y, 28, ['#67dcff', '#ffe98a', '#ffffff'], 120, 500);
      this.spawnFloat(leader.x, leader.y, 'WITCHES BANISHED!', '#ffe98a');
    }
    this.addLog(
      'VICTORY OVER THE BLACK OPAL!! A blinding wave of blue starlight shatters the three dragon heads, permanently banishing Karelena, Solorena, and Trilena! Merisa, Sylva, and every platinum adventurer statue return to life, the Siswa awaken from their trance, and the Rahib flees Hantu Valley forever! (+1,500 Bonus XP)',
      'gold'
    );
  }

  /** Wine Taster Statue unlocks North (3132), West (331422), or South (14231241) Teleport Maze! */
  private resolveB7OpenMazePortcullis(maze: 'north' | 'west' | 'south'): void {
    const consumeId =
      maze === 'north' ? 'b7_wine_superb' : maze === 'west' ? 'b7_wine_good' : 'b7_wine_sour';
    const idx = this.state.pack.findIndex((i) => i.namedId === consumeId || i.templateId === consumeId);
    if (idx >= 0) this.state.pack.splice(idx, 1);

    this.setWorldFlag('b7_maze_unlocked_north', maze === 'north');
    this.setWorldFlag('b7_maze_unlocked_west', maze === 'west');
    this.setWorldFlag('b7_maze_unlocked_south', maze === 'south');
    sfx.play('door');
    const labels = {
      north: 'NORTH MAZE (92 — 4 steps, Champagne du le Stomp code!)',
      west: 'WEST MAZE (93 — 6 steps, Red Dragon Crush code!)',
      south: 'SOUTH MAZE (94 — 8 steps, Sour Grapemash code!)',
    };
    this.addLog(
      `The Wine Taster smacks its stone lips! The steel portcullis grinds open to the ${labels[maze]} — step to the Teleport Maze Archways west!`,
      'gold'
    );
  }

  /** Executes a numbered archway guess in B7 Teleport Mazes 92/93/94 — right wins, wrong warps to The Arena! */
  private resolveB7TeleportMazeStep(maze: 'north' | 'west' | 'south', step: number, choice: number): void {
    const sequences: Record<'north' | 'west' | 'south', number[]> = {
      north: [3, 1, 3, 2],
      west: [3, 3, 1, 4, 2, 2],
      south: [1, 4, 2, 3, 1, 2, 4, 1],
    };
    const seq = sequences[maze];
    const correct = seq[step] === choice;
    this.activeDialogue = null;

    if (correct && step === seq.length - 1) {
      sfx.play('magic');
      this.addLog(
        'TELEPORT MAZE SOLVED!! A shower of silver starlight carries your band cleanly into Area 96: THE OUTER TEMPLE & SPEAKING OBELISK (Floor 6)!',
        'gold'
      );
      this.teleportPartyToFloor(6, 26, 10, undefined, 'Teleport Maze Exit');
      return;
    }

    // Wrong archway -> dump into Area 95 (The Arena) on Floor 5 with Table 4 monster wave!
    const tiers: Array<'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'> = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const tier = tiers[Math.min(tiers.length - 1, step)];
    const floor = getCurrentFloor(this.state);
    sfx.play('trap');
    if (floor) {
      this.deployPartyNear(floor, 8, 17);
      this.spawnB7ArenaWave(floor, tier);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
    }
    this.addLog(
      `WRONG ARCHWAY (#${choice})!! A blinding white flash hurls you onto the southern platform of AREA 95: THE ARENA (Tier ${tier})! Fight to the North Arena Platform to teleport back to the Wine Taster!`,
      'danger'
    );
  }

  /** Spawns authentic B7 Table 4 Arena Opponents for Maze Chamber A–H! */
  private spawnB7ArenaWave(floor: DungeonFloor, tier: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'): void {
    // Clear any leftover Arena monsters first so players don't stack multiple Arena waves
    floor.monsters = floor.monsters.filter((m) => !(m.x >= 3 && m.x <= 13 && m.y >= 13 && m.y <= 18));
    const ax = 8;
    const ay = 15;
    if (tier === 'A') this.spawnMonstersAround(floor, 'skeleton', 4, ax, ay, 'Arena Skeleton');
    else if (tier === 'B') this.spawnMonstersAround(floor, 'orc', 4, ax, ay, 'Arena Orc');
    else if (tier === 'C') this.spawnMonstersAround(floor, 'tarantella', 1, ax, ay, 'Arena Tarantella Spider');
    else if (tier === 'D') this.spawnMonstersAround(floor, 'zombie', 5, ax, ay, 'Arena Zombie');
    else if (tier === 'E') this.spawnMonstersAround(floor, 'ogre', 2, ax, ay, 'Arena Ogre');
    else if (tier === 'F') this.spawnMonstersAround(floor, 'black_panther', 2, ax, ay, 'Arena Panther');
    else if (tier === 'G') this.spawnMonstersAround(floor, 'minotaur', 2, ax, ay, 'Arena Minotaur');
    else {
      const dragon = spawnNamedBoss('b7_arena_green_dragon', ax, ay);
      if (dragon) {
        dragon.alerted = true;
        floor.monsters.push(dragon);
      }
    }
  }

  /** Re-traps a captured witch-sister in her Dragon Statue (Area 100) and frees Merisa or Sylva! */
  private resolveB7ForceWitchIntoStatue(witch: 'karelena' | 'solorena'): void {
    const flag = witch === 'karelena' ? 'b7_karelena_retrapped' : 'b7_solorena_retrapped';
    this.setWorldFlag(flag, true);
    const maiden = witch === 'karelena' ? 'Merisa' : 'Sylva';
    const witchName = witch === 'karelena' ? 'Karelena' : 'Solorena';
    this.state.delveMonsterXp += 350;
    sfx.play('turn');
    this.addLog(
      `SPIRIT SWAPPED!! Forcing ${witchName}’s hand into the dragon imprint seals the witch back inside the stone eye (glowing RED) and restores ${maiden}’s spirit to her own body (+350 Bonus XP)!`,
      'gold'
    );
  }

  /** Retrieves the Black Opal Eye suspended 40' up on a chain in South Treasury (Area 105)! */
  private resolveB7RetrieveOpalEye(method: 'thief' | 'rope' | 'levitate'): void {
    if (this.getWorldFlag('b7_opal_claimed')) return;
    if (method === 'levitate') {
      const idx = this.state.pack.findIndex(
        (i) => i.namedId === 'b7_scroll_levitate' || i.templateId === 'b7_scroll_levitate'
      );
      if (idx >= 0) this.state.pack.splice(idx, 1);
    }
    const opal = instantiateNamedItem('b7_black_opal_eye');
    if (opal) this.state.pack.push(opal);
    this.setWorldFlag('b7_opal_claimed', true);
    sfx.play('chest');
    const leader = this.getLeader();
    if (leader) {
      this.spawnFloat(leader.x, leader.y, 'BLACK OPAL EYE!', '#b784ff');
    }
    const how =
      method === 'thief'
        ? 'Your Thief scales the carved stone ceiling like a spider and pries loose'
        : method === 'levitate'
          ? 'Floating effortlessly up via Levitate, your caster plucks'
          : 'Snagging a ceiling carving with rope and spikes, your delver climbs up and frees';
    this.addLog(
      `${how} THE BLACK OPAL EYE!! Now carry it back to Floor 6 (Area 96: Speaking Obelisk) to purify it before socketing it in the Dragon Throne!`,
      'gold'
    );
  }

  // =========================================================================
  // MODULE B8: JOURNEY TO THE ROCK — DUNNAK, CRONE, SINGING SKULLS & 7 CHESTS
  // =========================================================================

  /** W7 Dunnak Ironhammer's friendly dwarven weapon-throwing contest! */
  private resolveB8DunnakContest(): void {
    this.setWorldFlag('b8_dunnak_done', true);
    const spend = Math.min(20, this.state.carriedGp + this.state.treasuryGp);
    if (this.state.carriedGp >= spend) {
      this.state.carriedGp -= spend;
    } else {
      const rem = spend - this.state.carriedGp;
      this.state.carriedGp = 0;
      this.state.treasuryGp = Math.max(0, this.state.treasuryGp - rem);
    }
    const living = this.getLivingHeroes();
    const champ =
      living.reduce<PartyMember | null>((best, h) => {
        if (!best) return h;
        return Math.max(h.abilities.str, h.abilities.dex) > Math.max(best.abilities.str, best.abilities.dex) ? h : best;
      }, null) ?? this.getLeader();
    const stat = champ ? Math.max(champ.abilities.str, champ.abilities.dex) : 12;
    const heroRoll = rollDie(20) + abilityMod(stat) + (champ?.heroClass === 'fighter' || champ?.heroClass === 'dwarf' ? 2 : 0);
    const dunnakRoll = rollDie(20) + 2;
    if (heroRoll >= dunnakRoll) {
      this.state.carriedGp += 80;
      this.state.delveMonsterXp += 120;
      sfx.play('chest');
      if (champ) this.spawnFloat(champ.x, champ.y, 'BULLSEYE! +80 GP', '#ffe98a');
      this.addLog(
        `BULLSEYE!! ${champ?.name ?? 'Your champion'} splits Dunnak’s target stump (${heroRoll} vs ${dunnakRoll})! Dunnak roars with laughter and tosses over 4 sparkling gems (+80 GP & +120 XP)!`,
        'gold'
      );
    } else {
      this.state.carriedGp += 10;
      sfx.play('hit');
      if (champ) this.spawnFloat(champ.x, champ.y, 'DUNNAK WINS!', '#c8d6e5');
      this.addLog(
        `CLOSE THROW! Dunnak’s handaxe clips the center knot (${dunnakRoll} vs ${heroRoll}), though the good-natured dwarf refunds 10 GP for a worthy bout!`,
        'normal'
      );
    }
  }

  /** R1 The Crone of Chaos drops her Chained Maiden disguise and unleashes Daggers of Sorcery! */
  private resolveB8CroneReveal(floor: DungeonFloor): void {
    const dlg = this.activeDialogue;
    let cx = 9;
    let cy = 8;
    if (dlg?.dungeonNpcId) {
      const npcEnt = floor.npcs?.find((n) => n.id === dlg.dungeonNpcId);
      if (npcEnt) {
        cx = npcEnt.x;
        cy = npcEnt.y;
        npcEnt.removed = true;
      }
    }
    this.activeDialogue = null;
    sfx.play('trap');
    this.vfx.triggerShake(8, 300);
    const crone = spawnNamedBoss('b8_crone_of_chaos', cx, cy);
    if (crone) {
      crone.alerted = true;
      crone.disposition = 'hostile';
      floor.monsters.push(crone);
    }
    const rng = new SeededRng(hashSeed(this.state.world.seed, `b8_crone_daggers:${this.state.world.day}`));
    const offsets: Array<[number, number]> = [
      [cx - 1, cy - 1],
      [cx - 1, cy + 1],
      [cx, cy - 1],
    ];
    for (const [dx, dy] of offsets) {
      const tile = floor.tiles[dy]?.[dx];
      const tx = tile === 'floor' ? dx : cx;
      const ty = tile === 'floor' ? dy : cy;
      const dag = spawnMonster('dagger_of_sorcery', tx, ty, rng);
      dag.alerted = true;
      dag.disposition = 'hostile';
      floor.monsters.push(dag);
    }
    this.spawnFloat(cx, cy, 'CRONE OF CHAOS!!', '#d96bff');
    this.addLog(
      'ILLUSION SHATTERED!! The weeping maiden’s chains dissolve into smoke—THE CRONE OF CHAOS cackles wildly and summons THREE ghostly DAGGERS OF SORCERY (AC 18, 1 HP)!',
      'danger'
    );
    this.checkForCombatTrigger();
  }

  /** S6 Singing Skulls Goblins flee in superstitious terror at any display of magic! */
  private resolveB8MagicScareGoblins(floor: DungeonFloor): void {
    this.setWorldFlag('b8_skulls_scattered', true);
    if (this.activeDialogue?.propId) {
      const prop = floor.props?.find((p) => p.id === this.activeDialogue?.propId);
      if (prop) prop.used = true;
    }
    const hasMagic =
      this.getLivingHeroes().some(
        (h) =>
          h.heroClass === 'magic-user' ||
          h.heroClass === 'elf' ||
          h.heroClass === 'cleric' ||
          (h.weaponMagicBonus ?? 0) > 0 ||
          h.spellsRemaining.length > 0 ||
          h.scrolls.length > 0
      ) || this.state.pack.some((i) => (i.magicBonus ?? 0) > 0 || i.category === 'scroll');

    const leader = this.getLeader();
    if (hasMagic) {
      this.state.delveMonsterXp += 180;
      sfx.play('magic');
      if (leader) {
        this.vfx.spawnHolyWave(leader.x, leader.y);
        this.spawnFloat(leader.x, leader.y, 'GOBLINS ROUTED! +180 XP', '#67dcff');
      }
      this.addLog(
        'SUPERSTITIOUS ROUT!! Sparks of arcane and divine light crackle across the ridge — all 24 Singing Skulls Goblins drop their bone whistles and stampede away in sheer terror (+180 XP)!',
        'gold'
      );
    } else {
      sfx.play('trap');
      const rng = new SeededRng(hashSeed(this.state.world.seed, `b8_skulls_fight:${this.state.world.day}`));
      for (let i = 0; i < 3; i++) {
        const gx = Math.min(floor.width - 2, (leader?.x ?? 24) + (i - 1));
        const gy = (leader?.y ?? 2) + 1;
        const g = spawnMonster('goblin', gx, gy, rng, i + 1);
        g.name = `Singing Skulls Goblin #${i + 1}`;
        g.alerted = true;
        g.disposition = 'hostile';
        floor.monsters.push(g);
      }
      this.addLog(
        'NO MAGIC DISPLAY! Having no spellcaster or enchanted gear to conjure magic sparks, your waving torch fails to fool the Singing Skulls — 3 Goblins leap down to attack!',
        'danger'
      );
      this.activeDialogue = null;
      this.checkForCombatTrigger();
    }
  }

  /** R2 Ending B — The Test of the Seven Chests in The Hall of The Rock! */
  private resolveB8SevenChests(floor: DungeonFloor, chestIndex: number): void {
    if (this.getWorldFlag('b8_secret_won') || this.getWorldFlag('b8_hall_sealed')) return;
    if (this.activeDialogue?.propId) {
      const prop = floor.props?.find((p) => p.id === this.activeDialogue?.propId);
      if (prop) prop.used = true;
    }
    this.setWorldFlag('b8_ward_broken', true);

    if (chestIndex === 1) {
      this.setWorldFlag('b8_secret_won', true);
      this.state.carriedGp += 2400;
      this.state.delveMonsterXp += 500;
      for (const itemId of ['b8_arkayz_talisman', 'b8_rope_of_climbing', 'b8_tuma_dagger_1', 'ring_prot_1', 'potion_heal']) {
        const it = instantiateNamedItem(itemId);
        if (it) this.state.pack.push(it);
      }
      const q = this.state.world.quests.quest_b8_secret_of_the_rock;
      if (q && (q.status === 'available' || q.status === 'active')) {
        q.progress = q.targetCount;
        q.status = 'completed';
      }
      const d = this.state.world.dungeons.journey_to_the_rock;
      if (d) {
        this.applyBossThreatRelief(d, true);
      }
      sfx.play('levelup');
      const leader = this.getLeader();
      if (leader) {
        this.vfx.spawnHolyWave(leader.x, leader.y);
        this.spawnFloat(leader.x, leader.y, 'SECRET OF THE ROCK!!', '#ffe98a');
      }
      this.addLog(
        'CHEST #1 — THE SECRET OF THE ROCK!! Inside the humble wooden box lie 2,400 GP, a Rope of Climbing, Tuma Dagger +1, Ring of Protection +1, Potion of Healing, and Lirdrium Arkayz’s T-Shaped Red-Stone Talisman! The Talisman speaks: "Judge not by what is seen, but by what is truly there... Glitter does not make a golden prize; hidden in the heart the answer lies!" (+500 Bonus XP)',
        'gold'
      );
    } else {
      this.setWorldFlag('b8_hall_sealed', true);
      sfx.play('trap');
      this.vfx.triggerShake(12, 400);
      for (const h of this.getLivingParty()) {
        const blast = rollDice(2, 4);
        this.spawnFloat(h.x, h.y, `BEGONE! -${blast}`, '#ff5c5c');
        this.damagePartyMember(h, blast, 'Wrath of The Seven Chests');
      }
      // Seal the monolith entrance and expel the party outside The Rock!
      for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
          if (floor.tiles[y][x] === 'gate_open') {
            floor.tiles[y][x] = 'gate_closed';
          }
        }
      }
      this.deployPartyNear(floor, 4, 7);
      this.recomputeVisibility();
      this.addLog(
        `CHEST #${chestIndex} — "FOOLISH, GREEDY CREATURES! BEGONE!!" A thunderous shockwave hurls your band outside The Rock and seals the Hall! Still, stepping inside shattered the ancient ward — report back to Jenlar Temlin at Arkayz’s Manor!`,
        'danger'
      );
    }
  }

  // =========================================================================
  // MODULE B9: CASTLE CALDWELL & BEYOND — COFFINS, POOL, VIALS & SACRED BELL
  // =========================================================================

  /** Adventure #2 Room 14 — The Ten Stone Sarcophagi & Switching Coffin! */
  private resolveB9OpenCoffin(floor: DungeonFloor, coffin: number): void {
    const leader = this.getLeader();
    const cx = leader?.x ?? 18;
    const cy = leader?.y ?? 6;
    const rng = new SeededRng(hashSeed(this.state.world.seed, `b9_coffin:${coffin}`));

    if (coffin === 1) {
      this.setWorldFlag('b9_switching_coffin_open', true);
      sfx.play('magic');
      this.vfx.spawnHolyWave(cx, cy);
      this.spawnFloat(cx, cy, 'TELEPORTER FLIPPED!', '#7ef5a8');
      this.addLog(
        'SWITCHING COFFIN (#1) OPENED!! A pale green flash sweeps across the inscribed floor circle — the Room 14 Teleport Circle now beams you safely BACK to Room 5!',
        'gold'
      );
    } else if (coffin === 7) {
      this.setWorldFlag('b9_coffin_7_open', true);
      this.state.supplies.floatingDiscActive = true;
      sfx.play('chest');
      this.spawnFloat(cx, cy, 'OWAH TAGOO SIAM!', '#ffe98a');
      this.addLog(
        'COFFIN #7 OPENED!! Inside lie a Treasure Map (500 GP behind Room 1’s west secret wall!), a Scroll of Floating Disc (+500 cn carry activated!), and the Escape Riddle Scroll: "To exit from this awful place, the eastern corridor you must pace, and chant the magic words: OWAH TAGOO SIAM!"',
        'gold'
      );
    } else if (coffin === 3) {
      this.setWorldFlag('b9_coffin_3_open', true);
      this.state.carriedGp += 1000;
      const wight = spawnMonster('wight', cx, cy, rng);
      wight.name = 'Tomb Sarcophagus Wight (#3)';
      wight.alerted = true;
      wight.disposition = 'hostile';
      floor.monsters.push(wight);
      sfx.play('trap');
      this.activeDialogue = null;
      this.addLog('COFFIN #3: A Barrow Wight lunges from atop 200 platinum pieces (+1,000 GP claimed)!', 'danger');
      this.checkForCombatTrigger();
    } else if (coffin === 5) {
      this.setWorldFlag('b9_coffin_5_open', true);
      this.state.carriedGp += 300;
      sfx.play('trap');
      this.addLog('COFFIN #5 — RUST-SPRAY TRAP!! Corrosive reddish vapor hisses over +300 GP (roll Save vs. Death)!', 'warn');
      for (const h of this.getLivingParty()) {
        const save = this.rollSavingThrow(h, 'deathPoison');
        if (!save.passed) {
          this.spawnFloat(h.x, h.y, 'RUST BURN -4!', '#ff7b29');
          this.damagePartyMember(h, 4, 'Coffin #5 Rust-Spray');
        }
      }
    } else if (coffin === 8) {
      this.setWorldFlag('b9_coffin_8_open', true);
      this.state.carriedGp += 1200;
      const wight = spawnMonster('wight', cx, cy, rng);
      wight.name = 'Tomb Sarcophagus Wight (#8)';
      wight.alerted = true;
      wight.disposition = 'hostile';
      floor.monsters.push(wight);
      sfx.play('trap');
      this.activeDialogue = null;
      this.addLog('COFFIN #8: A second Barrow Wight rises amid gold bracelets and gems (+1,200 GP claimed)!', 'danger');
      this.checkForCombatTrigger();
    } else {
      this.setWorldFlag('b9_coffin_coins_open', true);
      this.state.carriedGp += 480;
      sfx.play('chest');
      this.spawnFloat(cx, cy, '+480 GP COINS!', '#ffe98a');
      this.addLog('Swept Coffins #2, #4, #6, #9 & #10 cleanly (+480 GP in silver and electrum coins)!', 'gold');
    }
  }

  /** Adventure #3 Room 13 — Sample Oliver of Hom's 8 Unlabeled Alchemy Vials! */
  private resolveB9OliverVialSip(): void {
    const sips = Number(this.getWorldFlag('b9_vials_sipped') ?? 0);
    if (sips >= 4) {
      this.setWorldFlag('b9_vials_emptied', true);
      return;
    }
    this.setWorldFlag('b9_vials_sipped', sips + 1);
    if (sips + 1 >= 4) this.setWorldFlag('b9_vials_emptied', true);
    const leader = this.getLeader();
    const roll = rollDie(8);
    if (roll === 8) {
      sfx.play('trap');
      if (leader) {
        const save = this.rollSavingThrow(leader, 'deathPoison');
        const dmg = save.passed ? 3 : rollDice(2, 6);
        this.spawnFloat(leader.x, leader.y, `POISON VIAL -${dmg}!`, '#8fff6b');
        this.damagePartyMember(leader, dmg, 'Oliver’s Poison Vial');
        this.addLog(`ACK! That unlabeled vial was POISON!! ${leader.name} coughs up ${dmg} dmg${save.passed ? ' (saved!)' : ''}!`, 'danger');
      }
      return;
    }
    const pool = ['potion_heal', 'b8_potion_invis', 'b6_potion_diminution', 'b7_potion_gaseous'];
    const pickedId = pool[roll % pool.length];
    const item = instantiateNamedItem(pickedId);
    if (item) {
      item.identified = true;
      this.state.pack.push(item);
      sfx.play('chest');
      if (leader) this.spawnFloat(leader.x, leader.y, item.name, '#67dcff');
      this.addLog(`A careful sip identifies the vial: ${item.name} added to your Pack!`, 'gold');
    }
  }

  /** Adventure #3 Rooms 8-9 — Dive the Lizard Men's 8-Foot Spring-Fed Pool! */
  private resolveB9LizardPoolDive(method: 'light' | 'swim'): void {
    if (this.getWorldFlag('b9_pool_looted')) return;
    this.setWorldFlag('b9_pool_looted', true);
    this.state.carriedGp += 2000;
    sfx.play('chest');
    const leader = this.getLeader();
    if (method === 'swim' && leader && leader.abilities.con < 12) {
      this.damagePartyMember(leader, 2, 'Icy Pool Breath-Hold');
    }
    if (leader) this.spawnFloat(leader.x, leader.y, '+2,000 GP HOARD!', '#ffe98a');
    this.addLog(
      `SUNKEN LIZARD-MEN HOARD!! ${method === 'light' ? 'Magical light illuminates the clear pool floor — ' : 'Holding your breath through the icy water, '}your party salvages 1,500 gp and 5,000 sp (+2,000 GP total)!`,
      'gold'
    );
  }

  /** Adventure #5 Area 21 — Lift the Clapperless Sacred Platinum Bell of Namyats! */
  private resolveB9RingSacredBell(floor: DungeonFloor): void {
    if (this.getWorldFlag('b9_bell_taken')) return;
    this.setWorldFlag('b9_bell_taken', true);
    const bell = instantiateNamedItem('b9_bell_of_namyats');
    if (bell) this.state.pack.push(bell);
    const q = this.state.world.quests.quest_b9_elwyn_sanctuary;
    if (q && (q.status === 'available' || q.status === 'active')) {
      q.progress = q.targetCount;
      q.status = 'completed';
    }
    sfx.play('levelup');
    const leader = this.getLeader();
    const cx = leader?.x ?? 12;
    const cy = leader?.y ?? 6;
    this.vfx.spawnHolyWave(cx, cy);
    this.spawnFloat(cx, cy, 'BELL OF NAMYATS!!', '#ffe98a');

    // Ringing the Sacred Bell summons 2 Flying Gargoyles & 2 Shadows from the one-way secret doors!
    const rng = new SeededRng(hashSeed(this.state.world.seed, 'b9_bell_ambush'));
    const spawns: Array<{ kind: MonsterKind; dx: number; dy: number }> = [
      { kind: 'gargoyle', dx: -1, dy: 2 },
      { kind: 'gargoyle', dx: 1, dy: 2 },
      { kind: 'shadow', dx: -2, dy: 1 },
      { kind: 'shadow', dx: 2, dy: 1 },
    ];
    for (const sp of spawns) {
      const tx = Math.max(3, Math.min(floor.width - 4, cx + sp.dx));
      const ty = Math.max(2, Math.min(floor.height - 3, cy + sp.dy));
      const m = spawnMonster(sp.kind, floor.tiles[ty]?.[tx] === 'floor' ? tx : cx, floor.tiles[ty]?.[tx] === 'floor' ? ty : cy, rng);
      m.alerted = true;
      m.disposition = 'hostile';
      floor.monsters.push(m);
    }
    this.activeDialogue = null;
    this.addLog(
      'DONG—DONG!! As you lift the clapperless SACRED PLATINUM BELL OF NAMYATS, it rings magically — TWO FLYING GARGOYLES and TWO SHADOWS swoop down through the sanctuary walls!! (Magic weapons required!)',
      'danger'
    );
    this.checkForCombatTrigger();
  }
}
