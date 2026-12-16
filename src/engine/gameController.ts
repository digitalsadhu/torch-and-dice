import {
  ActiveDialogueState,
  ActiveWorldEvent,
  ArtisanId,
  BuildingId,
  BuildingState,
  CampaignState,
  CombatActionMode,
  DialogueChoice,
  DialogueCondition,
  DialogueEffect,
  DungeonFloor,
  DungeonNpcEntity,
  FloatingText,
  HirelingRole,
  InteriorStationId,
  LogTone,
  MonsterEntity,
  MonsterKind,
  NpcDefinition,
  PartyMember,
  PortalEntity,
  PropEntity,
  SaveCategory,
  SpellId,
  TimeOfDay,
  TrapEntity,
  VisualEffect,
  WorldEventEffect,
} from './types';
import { BIOMES } from '../data/biomes';
import { spawnNamedBoss } from '../data/bosses';
import { instantiateNamedItem, NAMED_ITEMS } from '../data/items';
import { ALL_NPCS, NPCS } from '../data/npcs';
import {
  findBuildingDoorAt,
  findBuildingPlotAt,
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
import { VfxSystem } from '../render/vfx';
import { sfx } from '../audio/sfx';
import {
  abilityMod,
  applyLevelUp,
  ARCANE_SPELLS,
  areFactionsRival,
  ARMORS,
  canLevelUp,
  CLASS_META,
  computePartyEncumbrance,
  createHero,
  createHireling,
  createLootItem,
  getDefaultFactionForKind,
  getDelveMomentum,
  getEffectiveStr,
  getFactionLabel,
  getMasteryBonuses,
  getMasteryWeaponKey,
  getMemberAc,
  getMemberAttackBonus,
  getMemberMaxMoves,
  getMemberWeapon,
  getPrimeReqXpMultiplier,
  getRoleLabel,
  getSavingThrows,
  getScrollCaseCapacity,
  getSpellSlotLevels,
  getTurnUndeadRequirement,
  isArcaneCaster,
  isIntelligentFaction,
  makeId,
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
  rollTavernRecruits,
  saveCampaign,
} from './world';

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

export type TownPanelAction =
  | { kind: 'building'; buildingId: BuildingId; stationId?: InteriorStationId | null }
  | { kind: 'station'; buildingId: BuildingId; stationId: InteriorStationId | null }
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
  public townPendingAction: TownPanelAction | null = null;
  public activeInteriorStationId: InteriorStationId | null = null;
  public onTownPanelAction?: (action: TownPanelAction) => void;

  private lastTownStepAt = 0;
  private endedTurnUndoStack: EndedTurnSnapshot[] = [];
  private nextFxId = 1;
  private listeners: Array<() => void> = [];
  private monsterTurnTimer: number | null = null;

  constructor() {
    this.state = loadCampaign() ?? createNewCampaign();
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
    saveCampaign(this.state);
    for (const fn of this.listeners) fn();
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
    return JSON.stringify(this.state, null, 2);
  }

  public importCampaignJson(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw) as CampaignState;
      if (!parsed || !parsed.world || !parsed.party || !Array.isArray(parsed.party)) {
        return false;
      }
      this.state = parsed;
      this.recomputeVisibility();
      this.addLog('Imported saved Borderlands campaign!', 'gold');
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  public startNewCampaign(): void {
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
      this.monsterTurnTimer = null;
    }
    clearSavedCampaign();
    this.state = createNewCampaign();
    this.floatingTexts = [];
    this.effects = [];
    this.ensureTownPartyPositions(true);
    this.recomputeVisibility();
    this.emit();
  }

  // ---------------------------------------------------------------------------
  // Party & Saving Throw Helpers
  // ---------------------------------------------------------------------------

  public getLivingParty(): PartyMember[] {
    return this.state.party.filter((m) => m.alive);
  }

  public getLivingHeroes(): PartyMember[] {
    return this.state.party.filter((m) => m.alive && m.kind === 'hero');
  }

  public getLivingHirelings(): PartyMember[] {
    return this.state.party.filter((m) => m.alive && m.kind === 'hireling');
  }

  public getLeader(): PartyMember | null {
    return this.getLivingHeroes()[0] ?? this.getLivingParty()[0] ?? null;
  }

  public getActiveCombatMember(): PartyMember | null {
    if (!this.state.combat.active || !this.state.combat.activeMemberId) return null;
    return this.state.party.find((m) => m.id === this.state.combat.activeMemberId && m.alive) ?? null;
  }

  public isPartyWiped(): boolean {
    return this.getLivingHeroes().length === 0;
  }

  private rollSavingThrow(member: PartyMember, category: SaveCategory): { passed: boolean; roll: number; target: number } {
    const saves = getSavingThrows(member);
    const target = saves[category];
    const buffBonus =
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

  public isPartyInDarkness(): boolean {
    if (this.state.world.currentLocation.kind !== 'dungeon') return false;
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

  public setHeroTorchCarrier(memberId: string): void {
    const hero = this.getLivingHeroes().find((h) => h.id === memberId);
    if (!hero) return;
    this.state.torchCarrierId = hero.id;
    const shieldWarn = hero.hasShield ? ' (Shield stowed while holding torch!)' : '';
    const twoHandWarn = getMemberWeapon(hero).twoHanded ? ' (-2 ATK with 2H weapon while holding torch!)' : '';
    this.addLog(`${hero.name} takes the party torch in their off-hand.${shieldWarn}${twoHandWarn}`, 'gold');
    this.recomputeVisibility();
    this.emit();
  }

  public getTorchLightRadius(): number {
    if (!this.isPartyInDarkness()) {
      return this.hasActiveTorchbearer() ? 6.2 : 4.8;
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
    this.ensureTownPartyPositions(false);

    this.addLog(
      `${candidate.member.name} (${getRoleLabel(candidate.member)} Lv1) joins the expedition!`,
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
    const baseCost = role === 'porter' ? 15 : 10;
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

  public getShopPriceMultiplier(): number {
    const townId = getCurrentTown(this.state)?.id;
    let mult = 1.0;
    if (this.hasWorldEffect('price_hike', townId)) mult *= 1.25;
    if (this.hasWorldEffect('festival_discount', townId)) mult *= 0.85;
    if (townId === 'oakhaven' && this.getWorldFlag('oakhaven_smith_haggle')) mult *= 0.95;
    return mult;
  }

  // ---------------------------------------------------------------------------
  // Roleplay Dialogue Engine & World Memory Flags
  // ---------------------------------------------------------------------------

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

  public getNpcQuestBadge(npc: NpcDefinition): 'claim' | 'available' | null {
    if (!npc.questIds || npc.questIds.length === 0) return null;
    for (const qId of npc.questIds) {
      if (this.state.world.quests[qId]?.status === 'completed') return 'claim';
    }
    for (const qId of npc.questIds) {
      if (this.state.world.quests[qId]?.status === 'available') return 'available';
    }
    return null;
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
    node.choices.forEach((choice, idx) => {
      if (this.evaluateDialogueCondition(choice.condition)) {
        choices.push({ index: idx, choice });
      }
    });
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
        this.returnToTown(false);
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

  /** Outfitter mundane pricing: Lv 2 gives -15%, Lv 3 gives -25% (stacks with world Shortage/Festival). */
  public getOutfitterPrice(baseGp: number): number {
    const town = getCurrentTown(this.state);
    const outfLv = town?.buildings.outfitter?.level ?? 1;
    const outfMult = outfLv >= 3 ? 0.75 : outfLv === 2 ? 0.85 : 1.0;
    return Math.max(1, Math.round(baseGp * outfMult * this.getShopPriceMultiplier()));
  }

  private refreshThreatWorldEvents(): void {
    const day = this.state.world.day;
    const events: ActiveWorldEvent[] = (this.state.world.events ?? []).filter(
      (e) => e.effect === 'festival_discount' && (!e.expiresDay || day <= e.expiresDay)
    );

    const activeDungeons = Object.values(this.state.world.dungeons).filter((d) => !d.bossDefeated);
    const maxThreat = activeDungeons.reduce((acc, d) => Math.max(acc, d.threat ?? 0), 0);

    if (maxThreat >= 36) {
      events.push({
        id: 'evt_road_danger',
        title: 'Roadside Raiders',
        description: 'Unchecked dungeon threats make borderland roads perilous (travel risks ambush).',
        severity: 'warn',
        effect: 'road_danger',
        startedDay: day,
      });
    }
    if (maxThreat >= 60) {
      events.push({
        id: 'evt_supply_shortage',
        title: 'Supply Shortage (+25% Gear)',
        description: 'Raided caravans drive Outfitter prices up 25% until a Dungeon Boss falls!',
        severity: 'crisis',
        effect: 'price_hike',
        startedDay: day,
      });
    }
    if (maxThreat >= 84) {
      events.push({
        id: 'evt_blood_moon',
        title: 'Blood Moon Rising',
        description: 'Dark omens empower the dead: Undead gain +1 Attack until a Boss is slain!',
        severity: 'crisis',
        effect: 'blood_moon',
        startedDay: day,
      });
    }

    this.state.world.events = events;
  }

  private advanceWorldDay(): void {
    this.state.world.day += 1;
    const day = this.state.world.day;

    this.tickTownConstruction();
    this.tickBankInterest();

    for (const d of Object.values(this.state.world.dungeons)) {
      if (d.bossDefeated) continue;
      const hostTown = this.state.world.towns[d.connectedTownId];
      const watchLv = hostTown?.buildings.watch?.level ?? 0;
      const threatGain = watchLv >= 2 ? 4 : watchLv === 1 ? 6 : 12;
      d.threat = Math.min(100, Math.round(((d.threat ?? 0) + threatGain) * 10) / 10);

      // Every 4 days, un-pacified dungeons reinforce cleared outer rooms ("The Dark Stirs")
      const lastReinf = d.lastReinforcedDay ?? 1;
      if (day - lastReinf >= 4) {
        d.lastReinforcedDay = day;
        const f1 = d.floors[1];
        if (f1) {
          const aliveCount = f1.monsters.filter((m) => m.alive).length;
          if (aliveCount < 6 && f1.rooms.length > 1) {
            const targetRoom = f1.rooms[1];
            const rng = new SeededRng(hashSeed(d.seed, `reinf:${day}`));
            const pool: MonsterKind[] = BIOMES[d.theme].wanderingPool;
            let spawned = 0;
            for (let i = 0; i < 2; i++) {
              const mx = Math.min(f1.width - 2, Math.max(1, targetRoom.cx + i));
              const my = Math.min(f1.height - 2, Math.max(1, targetRoom.cy));
              if (
                f1.tiles[my]?.[mx] === 'floor' &&
                !f1.monsters.some((m) => m.alive && m.x === mx && m.y === my)
              ) {
                const m = spawnMonster(rng.pick(pool), mx, my, rng);
                m.name = `${m.name} Reinforcement`;
                f1.monsters.push(m);
                spawned += 1;
              }
            }
            if (spawned > 0) {
              f1.clearedThreatAwarded = false;
              this.addLog(
                `The Dark Stirs (Day ${day}): Fresh raiders slipped back into ${d.name} Floor 1!`,
                'warn'
              );
            }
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

  public getTimeOfDay(): TimeOfDay {
    return this.state.world.timeOfDay ?? 'dawn';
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
    this.state.lastReturnSummary = null;
    this.ensureTownPartyPositions(true);

    // Road Ambush Pressure when Regional Threat is active OR when departing at Night (mitigated by Town Watch!)
    const maxWatch = Math.max(
      currTown.buildings.watch?.level ?? 0,
      destTown.buildings.watch?.level ?? 0
    );
    const baseAmbush = this.hasWorldEffect('road_danger')
      ? maxWatch >= 2
        ? 0
        : maxWatch === 1
          ? 0.1
          : 0.35
      : 0;
    const nightAmbushPenalty = departedAtNight && maxWatch < 2 ? 0.15 : 0;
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
    const layout = getBuildingInterior(bid);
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
    const bid = this.getCurrentBuildingId();
    if (!bid) return;
    this.activeInteriorStationId = stationId;
    if (stationId) {
      const leader = this.getLeader();
      const layout = getBuildingInterior(bid);
      const st = layout.stations.find((s) => s.id === stationId);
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

  public ensureTownPartyPositions(forceSpawn = false): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const living = this.getLivingParty();
    if (living.length === 0) return;

    this.townAutoPath = [];
    this.townPendingAction = null;

    const bid = this.getCurrentBuildingId();
    if (bid) {
      const bState = town.buildings[bid];
      if (!bState || bState.level === 0) {
        this.state.world.currentLocation = { kind: 'town', townId: town.id };
        this.activeInteriorStationId = null;
      } else {
        const layout = getBuildingInterior(bid);
        const placedNpcs = this.getPlacedInteriorNpcs(bid);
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
        living[0].x = anchorX;
        living[0].y = anchorY;
        this.state.townInteriorPos = { townId: town.id, buildingId: bid, x: anchorX, y: anchorY };

        const offsets = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [-1, -1],
          [1, -1],
          [-2, 0],
          [2, 0],
        ];
        for (let i = 1; i < living.length; i++) {
          let placed = false;
          for (const [ox, oy] of offsets) {
            const nx = anchorX + ox;
            const ny = anchorY + oy;
            const k = `${nx},${ny}`;
            if (taken.has(k)) continue;
            if (isInteriorTileWalkable(layout, placedNpcs, nx, ny) && !isInteriorExitTile(layout, nx, ny)) {
              living[i].x = nx;
              living[i].y = ny;
              taken.add(k);
              placed = true;
              break;
            }
          }
          if (!placed) {
            living[i].x = anchorX;
            living[i].y = anchorY;
          }
        }
        return;
      }
    }

    const layout = getTownMapLayout(town.id);
    const saved = this.state.townPos;
    const canKeepSaved =
      !forceSpawn &&
      saved &&
      saved.townId === town.id &&
      isTownTileWalkable(layout, town, this.state.world.flags, saved.x, saved.y);

    const anchorX = canKeepSaved ? saved.x : layout.spawnX;
    const anchorY = canKeepSaved ? saved.y : layout.spawnY;

    const taken = new Set<string>([`${anchorX},${anchorY}`]);
    living[0].x = anchorX;
    living[0].y = anchorY;
    this.state.townPos = { townId: town.id, x: anchorX, y: anchorY };

    const offsets = [
      [0, 1],
      [-1, 1],
      [1, 1],
      [0, -1],
      [-1, 0],
      [1, 0],
      [-1, -1],
      [1, -1],
      [0, 2],
      [-1, 2],
      [1, 2],
    ];
    for (let i = 1; i < living.length; i++) {
      let placed = false;
      for (const [ox, oy] of offsets) {
        const nx = anchorX + ox;
        const ny = anchorY + oy;
        const k = `${nx},${ny}`;
        if (taken.has(k)) continue;
        if (isTownTileWalkable(layout, town, this.state.world.flags, nx, ny)) {
          living[i].x = nx;
          living[i].y = ny;
          taken.add(k);
          placed = true;
          break;
        }
      }
      if (!placed) {
        living[i].x = anchorX;
        living[i].y = anchorY;
      }
    }
  }

  private stepTownLeaderTo(nx: number, ny: number): void {
    const town = getCurrentTown(this.state);
    const living = this.getLivingParty();
    if (!town || living.length === 0) return;

    let prevX = living[0].x;
    let prevY = living[0].y;
    living[0].x = nx;
    living[0].y = ny;

    const bid = this.getCurrentBuildingId();
    if (bid) {
      this.state.townInteriorPos = { townId: town.id, buildingId: bid, x: nx, y: ny };
    } else {
      this.state.townPos = { townId: town.id, x: nx, y: ny };
    }

    for (let i = 1; i < living.length; i++) {
      const mx = living[i].x;
      const my = living[i].y;
      if (mx === prevX && my === prevY) continue;
      living[i].x = prevX;
      living[i].y = prevY;
      prevX = mx;
      prevY = my;
    }
    sfx.play('step');
  }

  private executeTownAction(action: TownPanelAction): void {
    if (action.kind === 'npc') {
      this.startNpcDialogue(action.npcId);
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

    // 3. Bumping into a building's front wall enters that building (or inspects unbuilt plot)!
    const bumpedPlot = findBuildingPlotAt(layout, nx, ny);
    if (bumpedPlot && !isTownTileWalkable(layout, town, this.state.world.flags, nx, ny)) {
      this.enterTownBuilding(bumpedPlot.buildingId);
      return;
    }

    // 4. Walk onto tile if passable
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

    // 7. Stepping onto a Building Doorstep enters that building (or opens unbuilt plot)!
    const doorPlot = findBuildingDoorAt(layout, nx, ny);
    if (doorPlot) {
      this.enterTownBuilding(doorPlot.buildingId);
      return;
    }

    this.emit();
  }

  private moveInteriorInput(bid: BuildingId, dx: number, dy: number): void {
    const leader = this.getLeader();
    if (!leader) return;
    const layout = getBuildingInterior(bid);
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

    // 2. Clicked a Building footprint or doorstep -> walk to doorstep & enter building!
    const plot = findBuildingPlotAt(layout, tx, ty) ?? findBuildingDoorAt(layout, tx, ty);
    if (plot) {
      if (Math.abs(leader.x - plot.doorX) + Math.abs(leader.y - plot.doorY) <= 1) {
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
      } else {
        this.enterTownBuilding(plot.buildingId);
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
    const leader = this.getLeader();
    if (!leader) return;
    const layout = getBuildingInterior(bid);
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
    if (now - this.lastTownStepAt < 85) return;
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
      const layout = getBuildingInterior(bid);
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

    // Standing on or adjacent to a Building Doorstep
    for (const b of layout.buildings) {
      if (Math.abs(b.doorX - leader.x) + Math.abs(b.doorY - leader.y) <= 1) {
        const bs = town.buildings[b.buildingId];
        const verb = bs && bs.level === 0 ? 'Inspect Plot' : 'Enter';
        return {
          label: `${verb}: ${bs?.name ?? b.shortLabel}`,
          action: { kind: 'building', buildingId: b.buildingId },
        };
      }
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
      if (buildingId === 'watch' || buildingId === 'bank' || buildingId === 'house') {
        return 'mason';
      }
      return 'carpenter';
    }
    if (currentLevel === 2) return 'mason';
    return null;
  }

  /** Whether a building has been converted to dressed stone (Lv 3, or fortified Stone Watch/Bank/Estate Lv 2). */
  public isBuildingStoneConverted(buildingId: BuildingId, level: number): boolean {
    if (buildingId === 'mason' || buildingId === 'graveyard') return level >= 1;
    if (level >= 3) return true;
    if (level >= 2 && (buildingId === 'watch' || buildingId === 'bank' || buildingId === 'house')) {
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
    if (kind === 'potion_heal') {
      return apothLv >= 2 ? 25 : apothLv === 1 ? 35 : 50;
    }
    return apothLv >= 2 ? 15 : apothLv === 1 ? 25 : 40;
  }

  public getScrollScribeCost(spellId: SpellId): number {
    const town = getCurrentTown(this.state);
    const empLv = town?.buildings.emporium?.level ?? 0;
    const spellLv = SPELLS[spellId]?.level ?? 1;
    const basePerLv = empLv >= 3 ? 60 : empLv === 2 ? 75 : 100;
    return this.getEffectivePrice(basePerLv * spellLv);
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
        m.shieldBuffRounds = 0;
        m.protEvilRounds = 0;
        m.mirrorImages = 0;
        m.invisible = false;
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

    sfx.play('heal');
    const homeLabel =
      houseLv >= 3 ? `${town.name} Manor` : houseLv === 2 ? `${town.name} Guildhouse` : `${town.name} Cottage`;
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
    this.emit();
  }

  public acceptQuest(questId: string): void {
    const q = this.state.world.quests[questId];
    if (!q || q.status !== 'available') return;
    q.status = 'active';
    // If player already holds the target relic, mark complete immediately!
    if (q.objectiveType === 'retrieve_relic') {
      if (this.state.pack.some((i) => i.templateId === q.targetId || i.questId === q.id)) {
        q.progress = q.targetCount;
        q.status = 'completed';
      }
    }
    this.addLog(`Accepted Quest: "${q.title}" from ${q.giverName}.`, 'gold');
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
    this.state.treasuryGp += q.rewardGp;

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

    sfx.play('quest');
    this.addLog(
      `Quest Complete: "${q.title}"! Claimed ${q.rewardGp} GP, +${q.rewardXpEach} XP each${itemText}!`,
      'gold'
    );
    this.emit();
  }

  public getIdentifyCost(): number {
    const town = getCurrentTown(this.state);
    const lv = town?.buildings.temple.level ?? 1;
    return lv >= 3 ? 10 : lv === 2 ? 15 : 25;
  }

  public restInTown(): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const tavernLv = town.buildings.tavern.level;
    const fee = tavernLv >= 2 ? 0 : this.getAvailableTownGp() >= 5 ? 5 : 0;
    this.spendTownGold(fee);
    this.advanceWorldDay();
    this.state.world.timeOfDay = 'dawn';

    for (const m of this.getLivingParty()) {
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
      m.blessCombatRounds = 0;
      m.fearWardRounds = 0;
    }

    town.tavernRecruits = rollTavernRecruits(
      hashSeed(this.state.world.seed, `tavern:${town.id}:day${this.state.world.day}`),
      6,
      town.buildings.tavern.level
    );

    this.addLog(
      fee > 0
        ? `Rested overnight at ${town.buildings.tavern.name} (${fee} GP). Wounds healed, poison cured & spells memorized.`
        : `Rested free of charge at ${town.buildings.tavern.name}. HP healed, spells memorized & new travelers arrived.`,
      'good'
    );
    this.emit();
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

    const cost = tier === 'grand' ? 300 : 100;
    if (!this.spendTownGold(cost)) {
      this.addLog(`Need ${cost} GP to host a ${tier} feast at ${town.buildings.tavern.name}.`, 'warn');
      this.emit();
      return;
    }

    this.state.world.lastCarouseDay = this.state.world.day;
    this.state.world.timeOfDay = 'night';

    const baseXp =
      tier === 'grand'
        ? 220 + rollDice(4, 40)
        : 60 + rollDice(2, 25);

    for (const h of heroes) {
      const gained = Math.round(baseXp * getPrimeReqXpMultiplier(h));
      h.xp += gained;
    }

    // Classic OSR Carousing Mishap / Boon Table!
    const eventRoll = rollDie(6);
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
      }
      eventNote = 'A tavern brawl breaks out at midnight — bruised knuckles (-1 HP), legendary tales!';
    } else if (eventRoll === 5) {
      town.tavernRecruits = rollTavernRecruits(
        hashSeed(this.state.world.seed, `carouse:${this.state.world.day}`),
        6,
        Math.min(3, town.buildings.tavern.level + 1)
      );
      eventNote = 'Your tales attract seasoned adventurers to the Tavern roster!';
    } else {
      eventNote = 'Locals toast your band until dawn — spirits are sky-high!';
    }

    sfx.play('quest');
    this.addLog(
      `Caroused at ${town.buildings.tavern.name} (${cost} GP): +${baseXp} XP each! ${eventNote}`,
      'gold'
    );
    this.emit();
  }

  public getBlessingCost(): number {
    const town = getCurrentTown(this.state);
    return (town?.buildings.temple.level ?? 1) >= 2 ? 75 : 100;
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
    this.emit();
  }

  public levelUpHero(memberId: string): void {
    const member = this.state.party.find((m) => m.id === memberId);
    if (!member || !canLevelUp(member)) return;
    const res = applyLevelUp(member);
    sfx.play('levelup');
    this.addLog(
      `${member.name} reaches Level ${res.newLevel} (${res.newTitle})! +${res.hpGained} Max HP (now ${member.maxHp}).`,
      'gold'
    );
    this.emit();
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
        h.xp += Math.max(1, Math.round(xpEach * getPrimeReqXpMultiplier(h)));
      }
      sfx.play('quest');
      this.addLog(
        `Appraised & sold ${item.name} for ${payout} GP — +${xpEach} Treasure XP per hero!`,
        'gold'
      );
      this.emit();
      return;
    }

    // Merchants won't pay thousands for an unappraised mystery relic — identify at the Chapel Sage first!
    const payout = !item.identified
      ? Math.min(50, Math.max(5, Math.floor(item.valueGp * 0.5)))
      : Math.max(5, Math.floor(item.valueGp * 0.5));
    this.state.treasuryGp += payout;
    this.addLog(
      `Sold ${item.identified ? item.name : (item.unidentifiedName ?? item.name)} for ${payout} GP${!item.identified ? ' (unidentified appraisal)' : ''}.`,
      'gold'
    );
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
        const heal = rollDie(6) + 1;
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
      }
      if (this.state.combat.active && this.state.combat.activeMemberId === member.id) {
        this.markMemberActed(member);
        this.checkCombatEndOrAdvance();
      }
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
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
        const heal = rollDie(6) + 1;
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
        if (!member.spellbook.includes(item.spellId)) {
          member.spellbook.push(item.spellId);
        }
        const msg = `${member.name} tucks ${item.name} into their Scroll Case (${member.scrolls.length}/${cap}).`;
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
    const cost =
      kind === 'potion_heal' || kind === 'antidote' || kind === 'holy_water'
        ? this.getEffectivePrice(basePrices[kind])
        : this.getOutfitterPrice(basePrices[kind]);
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
    this.state.party = this.state.party.filter((m) => m.alive);
    const dungeon = this.state.world.dungeons[dungeonId];
    if (!dungeon) return;

    const clampedDepth = Math.max(1, Math.min(dungeon.maxDepth, targetDepth));
    this.state.lastReturnSummary = null;
    this.state.delveStreak = 0;
    this.state.world.currentLocation = { kind: 'dungeon', dungeonId, depth: clampedDepth };
    const floor = getOrGenerateFloor(dungeon, clampedDepth);

    if (this.state.supplies.torchTurnsLeft <= 0 && this.state.supplies.torches > 0) {
      this.state.supplies.torches -= 1;
      this.state.supplies.torchTurnsLeft = 60;
    }

    this.deployPartyNear(floor, floor.stairsUp.x, floor.stairsUp.y);
    this.resetCombatState();
    this.recomputeVisibility();

    this.addLog(`Descended into ${dungeon.name} — Floor ${clampedDepth}. Watch for traps & locked vaults.`, 'gold');
    this.emit();
  }

  public useStairs(): void {
    const leader = this.getLeader();
    const floor = getCurrentFloor(this.state);
    const dungeon = getCurrentDungeon(this.state);
    if (!leader || !floor || !dungeon) return;

    const anyHeroOnStairsUp = this.getLivingHeroes().some(
      (h) => floor.tiles[h.y]?.[h.x] === 'stairs_up'
    );

    // Allow fighting retreat straight up Stairs Up during combat (adjacent foes take parting blows)!
    if (this.state.combat.active) {
      if (this.state.combat.phase !== 'party') return;
      if (!anyHeroOnStairsUp) {
        this.addLog(
          'Move any hero onto the Entry Stairs Up to flee up/out of the dungeon, or use [R] Retreat!',
          'warn'
        );
        this.emit();
        return;
      }

      const enc = computePartyEncumbrance(this.state);
      const overloaded = enc.tier === 'overloaded';
      const engaged = this.getEngagedMonsters(floor);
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
          this.damagePartyMember(adj, dmg, m.name);
        }
      }

      if (this.isPartyWiped()) {
        this.resetCombatState();
        this.emit();
        return;
      }

      if (overloaded && this.state.carriedGp > 0) {
        const droppedGp = Math.min(this.state.carriedGp, Math.max(10, Math.round(this.state.carriedGp * 0.2)));
        this.state.carriedGp -= droppedGp;
        this.addLog(`Dropped ${droppedGp} GP on the stairwell to escape while Overloaded!`, 'warn');
      }

      for (const m of floor.monsters) m.alerted = false;
      this.resetCombatState();

      if (floor.depth === 1 || floor.scriptState?.collapseActive) {
        this.returnToTown();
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
        this.emit();
      }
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
      if (floor.depth === 1 || floor.scriptState?.collapseActive) {
        this.returnToTown();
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
        this.addLog(`Ascended back to ${dungeon.name} — Floor ${prevDepth}.`, 'good');
        this.emit();
      }
      return;
    }

    if (tile === 'stairs_down' && floor.depth < dungeon.maxDepth) {
      const nextDepth = floor.depth + 1;
      this.state.world.currentLocation = {
        kind: 'dungeon',
        dungeonId: dungeon.id,
        depth: nextDepth,
      };
      const nextFloor = getOrGenerateFloor(dungeon, nextDepth);
      this.deployPartyNear(nextFloor, nextFloor.stairsUp.x, nextFloor.stairsUp.y);
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 2;
      const mom = getDelveMomentum(this.state.delveStreak);
      this.recomputeVisibility();
      this.addLog(
        `Descended into ${dungeon.name} — Floor ${nextDepth}! Delve Momentum rises to ${mom.label}!`,
        'gold'
      );
      this.emit();
      return;
    }

    this.addLog('Move your party leader onto stairs or a portal to travel.', 'normal');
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
      this.checkForCombatTrigger();
    }
  }

  public returnToTown(afterWipe = false): void {
    if (this.monsterTurnTimer !== null) {
      window.clearTimeout(this.monsterTurnTimer);
      this.monsterTurnTimer = null;
    }
    const dungeon = getCurrentDungeon(this.state);
    const townId = dungeon?.connectedTownId ?? 'oakhaven';
    this.state.world.currentLocation = { kind: 'town', townId };
    this.activeDialogue = null;
    this.resetCombatState();
    this.ensureTownPartyPositions(true);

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
      m.blessCombatRounds = 0;
      m.fearWardRounds = 0;
      m.blessedDelve = false;
    }
    this.state.supplies.floatingDiscActive = false;

    let delveSpentDay = afterWipe;
    if (afterWipe) {
      this.state.carriedGp = 0;
      this.state.delveMonsterXp = 0;
      this.state.lastReturnSummary = null;
      this.addLog('No heroes returned from the dark. Recruit a fresh band at The Rusty Torch.', 'danger');
    } else {
      const livingHeroes = this.getLivingHeroes();
      const goldBanked = this.state.carriedGp;
      const monsterXpBanked = this.state.delveMonsterXp;
      if (goldBanked > 0 || monsterXpBanked > 0) {
        delveSpentDay = true;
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
    this.emit();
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
  }

  // ---------------------------------------------------------------------------
  // Exploration Mode (Marching Order, Locks, Secret Doors, Wandering Monsters)
  // ---------------------------------------------------------------------------

  public moveInput(dx: number, dy: number): void {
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

    // Bump locked door -> Iron Key (silent!), Thief picks lock, or Fighter forces it!
    if (tile === 'door_locked') {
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

    // Bump destructible bricked-up masonry wall (e.g. Area 1-17 Anchorite Cubicles!)
    if (tile === 'rubble_wall') {
      const hasCrowbar = Boolean(this.state.supplies.hasCrowbar);
      const bestStr = Math.max(...this.getLivingHeroes().map((h) => abilityMod(h.abilities.str)), 0);
      const roll = rollDie(6) + bestStr + (hasCrowbar ? 4 : 0);
      if (hasCrowbar || roll >= 4) {
        floor.tiles[ny][nx] = 'floor';
        sfx.play('door');
        this.vfx.triggerShake(4, 180);
        this.spawnFloat(nx, ny, 'SMASHED!', '#ffd859');
        this.addLog(
          hasCrowbar
            ? `${leader.name} pries down the crumbling mortared brick wall with the Iron Crowbar!`
            : `${leader.name} bashes through the mortared brick wall (${roll} vs 4)!`,
          'gold'
        );
        this.emitDungeonNoise(floor, nx, ny, 5, false);
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        this.checkForCombatTrigger();
      } else {
        sfx.play('miss');
        this.addLog(`The mortared brick wall holds firm (${roll} vs 4) — try again or use an Iron Crowbar!`, 'warn');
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

    // Bump friendly Dungeon NPC -> start roleplay conversation!
    const npcAtTarget = (floor.npcs ?? []).find((n) => !n.removed && n.x === nx && n.y === ny);
    if (npcAtTarget) {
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
      if (propAtTarget.kind === 'lever' || propAtTarget.kind === 'shrine' || propAtTarget.kind === 'toan_egg' || propAtTarget.kind === 'obstacle') {
        this.interactWithAdjacentProp(nx, ny);
        return;
      }
      // Notes & Key Caches trigger on step AND allow walking straight onto the tile!
      if (propAtTarget.kind === 'note' || propAtTarget.kind === 'key_cache') {
        this.interactWithAdjacentProp(nx, ny);
      }
    }

    // Bump unopened chest -> pick lock if locked, then open!
    const chestAtTarget = floor.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
    if (chestAtTarget) {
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
    sfx.play('step');
    const living = this.getLivingParty();
    const prevPositions = living.map((m) => ({ x: m.x, y: m.y }));
    living[0].x = nx;
    living[0].y = ny;

    for (let i = 1; i < living.length; i++) {
      living[i].x = prevPositions[i - 1].x;
      living[i].y = prevPositions[i - 1].y;
    }

    // Passive Elf Secret Door Sense & Dwarf Stonework Trap Sense!
    this.runPassiveClassSenses(floor, nx, ny);

    const chestHere = floor.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
    if (chestHere) {
      this.tryOpenChest(floor, chestHere);
    }

    // Trap checks across ALL moving party members (leader gets Thief/Dwarf instinct dodge; trailing allies also trigger undetected traps!)
    for (let i = 0; i < living.length; i++) {
      const m = living[i];
      if (!m.alive) continue;
      this.checkAndTriggerPartyTrap(floor, m, i === 0);
    }

    if (tile === 'stairs_up') {
      this.addLog(
        floor.depth === 1
          ? 'At the stairs back to town. Press [E] to return & tally all XP!'
          : floor.scriptState?.collapseActive
            ? 'SUNLIT ESCAPE SHAFT! Press [E] to scramble out of the collapsing Pit to Town!'
            : `At stairs up to Floor ${floor.depth - 1}. Press [E] to ascend.`,
        'gold'
      );
    } else if (tile === 'stairs_down') {
      this.addLog(`Stone stairs descend to Floor ${floor.depth + 1}. Press [E] to descend.`, 'warn');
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

    // Shallow/deep underground water check (B1 Area L Water Pit)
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
      this.checkForCombatTrigger();
    }
    this.emit();
  }

  private checkAndTriggerPartyTrap(
    floor: DungeonFloor,
    member: PartyMember,
    allowInstinctDodge = false
  ): void {
    if (!member.alive) return;
    const trap = floor.traps.find(
      (t) => !t.triggered && !t.disarmed && t.x === member.x && t.y === member.y
    );
    if (!trap) return;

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
          this.damagePartyMember(member, dmg, 'Poison Dart Trap');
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
        `CLICK! ${member.name} plunges into a concealed pit trap for ${dmg} damage!`,
        'danger'
      );
      this.damagePartyMember(member, dmg, 'Pit Trap');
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
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'REVEALED!', '#62e5ff');
            this.addLog(`The ${relicLabel} illuminates a hidden SECRET DOOR!`, 'magic');
          }
        }
      }
    }

    // OSR Thief on Point: leading the marching order unlocks passive scouting for traps & secret doors!
    if (leader && leader.alive && leader.heroClass === 'thief') {
      const trapSpotChance = Math.min(0.85, 0.5 + (leader.level - 1) * 0.06);
      for (const trap of floor.traps) {
        if (trap.detected || trap.triggered || trap.disarmed) continue;
        if (Math.abs(trap.x - x) + Math.abs(trap.y - y) <= 2 && Math.random() < trapSpotChance) {
          trap.detected = true;
          this.spawnFloat(trap.x, trap.y, 'SCOUTED!', '#ffd859');
          this.addLog(
            `${leader.name} scouts ahead on point and marks a hidden trap! Press [R] or click it to Disarm.`,
            'gold'
          );
        }
      }

      const secretSpotChance = Math.min(0.7, 0.35 + (leader.level - 1) * 0.05);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if ((floor.tiles[sy]?.[sx] === 'door_secret' || floor.tiles[sy]?.[sx] === 'door_secret_oneway') && Math.random() < secretSpotChance) {
            floor.tiles[sy][sx] = 'door_secret_open';
            floor.explored[sy][sx] = true;
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'SECRET DOOR!', '#62e5ff');
            this.addLog(`${leader.name} scouts ahead on point and spots a hidden SECRET DOOR!`, 'gold');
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
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'SECRET DOOR!', '#62e5ff');
            this.addLog(`${elf.name}'s elven eyes spot a hidden SECRET DOOR in the masonry!`, 'gold');
          }
        }
      }
    }

    const dwarf = this.getLivingHeroes().find((m) => m.heroClass === 'dwarf');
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
  }

  private attemptUnlockDoor(floor: DungeonFloor, nx: number, ny: number): void {
    // 1. Named Dungeon Key unlocks silently with 100% success and 0 noise!
    if (this.state.keys && this.state.keys.length > 0) {
      const key = this.state.keys[0];
      floor.tiles[ny][nx] = 'door_open';
      sfx.play('door');
      this.spawnFloat(nx, ny, 'KEY UNLOCK!', '#ffd859');
      this.addLog(`Unlocked the iron-bound door silently using ${key.name}!`, 'good');
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
      return;
    }

    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    if (thief) {
      const toolsBonus = this.state.supplies.hasThievesTools ? 0.15 : 0;
      const chance = Math.min(0.95, 0.58 + thief.level * 0.08 + abilityMod(thief.abilities.dex) * 0.05 + toolsBonus);
      if (Math.random() < chance) {
        floor.tiles[ny][nx] = 'door_open';
        this.spawnFloat(nx, ny, 'UNLOCKED!', '#ffd859');
        this.addLog(
          `${thief.name} deftly picks the door lock${toolsBonus > 0 ? " with Thieves' Tools" : ''}!`,
          'good'
        );
        this.advanceExplorationTurn(floor);
        this.recomputeVisibility();
        this.checkForCombatTrigger();
        return;
      }
      this.addLog(`${thief.name}'s pick slips — bump again to retry or force the lock.`, 'warn');
      this.advanceExplorationTurn(floor);
      return;
    }

    // Non-thief forces the lock loudly (STR check + Crowbar leverage, advances wandering monster clock!)
    const strongest = [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
    const strMod = strongest ? abilityMod(strongest.abilities.str) : 0;
    const crowbarBonus = this.state.supplies.hasCrowbar ? 4 : 0;
    const roll = rollDie(20) + strMod + crowbarBonus;
    floor.turnClock = (floor.turnClock ?? 0) + 4;
    if (roll >= 13) {
      floor.tiles[ny][nx] = 'door_open';
      this.spawnFloat(nx, ny, crowbarBonus > 0 ? 'PRIED!' : 'SMASHED!', '#ff9447');
      this.addLog(
        crowbarBonus > 0
          ? `${strongest?.name ?? 'Party'} leverages the Crowbar to pry the locked door open!`
          : `${strongest?.name ?? 'Party'} shoulders the locked door open with a loud crash!`,
        'warn'
      );
      this.emitDungeonNoise(floor, nx, ny, crowbarBonus > 0 ? 5 : 8);
      this.recomputeVisibility();
      this.checkForCombatTrigger();
    } else {
      this.addLog(
        `The iron-bound door holds fast (STR roll ${roll} vs 13${crowbarBonus > 0 ? ', incl. +4 Crowbar' : ''}) — the noise echoes down the hall!`,
        'warn'
      );
      this.emitDungeonNoise(floor, nx, ny, 7);
      this.advanceExplorationTurn(floor);
    }
  }

  private tryOpenChest(
    floor: DungeonFloor,
    chest: DungeonFloor['chests'][number],
    combatActor?: PartyMember
  ): void {
    if (chest.locked) {
      const thief = combatActor
        ? combatActor.heroClass === 'thief'
          ? combatActor
          : undefined
        : this.getLivingHeroes().find((m) => m.heroClass === 'thief');
      if (thief) {
        const toolsBonus = this.state.supplies.hasThievesTools ? 0.15 : 0;
        const chance = Math.min(0.95, 0.62 + thief.level * 0.08 + abilityMod(thief.abilities.dex) * 0.05 + toolsBonus);
        if (Math.random() < chance) {
          chest.locked = false;
          this.addLog(
            `${thief.name} clicks open the chest lock cleanly${toolsBonus > 0 ? " with Thieves' Tools" : ''}!`,
            'good'
          );
        } else {
          this.addLog(`${thief.name} fumbles the chest lock — try again!`, 'warn');
          if (!combatActor) this.advanceExplorationTurn(floor);
          return;
        }
      } else {
        const forcer =
          combatActor ??
          [...this.getLivingHeroes()].sort((a, b) => b.abilities.str - a.abilities.str)[0];
        const crowbarBonus = this.state.supplies.hasCrowbar ? 4 : 0;
        const roll = rollDie(20) + (forcer ? abilityMod(forcer.abilities.str) : 0) + crowbarBonus;
        floor.turnClock = (floor.turnClock ?? 0) + 3;
        if (roll >= 13) {
          chest.locked = false;
          this.addLog(
            crowbarBonus > 0
              ? `${forcer?.name ?? 'Party'} pries the padlock clean off with the Crowbar!`
              : `${forcer?.name ?? 'Party'} smashes open the padlock!`,
            'warn'
          );
        } else {
          this.addLog(
            `${forcer?.name ?? 'Party'} fails to force the locked chest (roll ${roll} vs 13${crowbarBonus > 0 ? ', incl. +4 Crowbar' : ''})!`,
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
    const boostedGold = Math.round(chest.gold * mom.goldMult);
    this.state.carriedGp += boostedGold;
    sfx.play('chest');
    this.vfx.spawnGoldSparkle(chest.x, chest.y);
    this.spawnFloat(chest.x, chest.y, `+${boostedGold} GP`, '#ffd859');
    const extras: string[] = [];

    if (chest.bonusItem === 'oil') {
      this.state.supplies.oilFlasks += 1;
      extras.push('1 Flask of Oil');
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
            this.addLog(`QUEST OBJECTIVE COMPLETE: Recovered ${chest.lootItem.name}! Return to turn it in.`, 'gold');
          }
        }
      }
    }

    const extraStr = extras.length > 0 ? ` and ${extras.join(', ')}` : '';
    const streakStr = mom.tier > 1 ? ` [${mom.label} Streak!]` : '';
    this.addLog(`Opened treasure chest: found ${boostedGold} GP${extraStr}!${streakStr}`, 'gold');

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

    const thiefOnPoint = leader.heroClass === 'thief';
    const hasThief = this.getLivingHeroes().some((m) => m.heroClass === 'thief');
    const hasDwarf = this.getLivingHeroes().some((m) => m.heroClass === 'dwarf');
    const hasElf = this.getLivingHeroes().some((m) => m.heroClass === 'elf');

    // Putting the Thief on Point (slot #1) drastically improves active Search odds & range!
    const trapChance = thiefOnPoint ? 0.95 : hasDwarf ? 0.78 : hasThief ? 0.6 : 0.45;
    const trapRadius = thiefOnPoint ? 5 : 4;
    const secretChance = hasElf ? 0.88 : thiefOnPoint ? 0.8 : hasThief ? 0.5 : 0.4;

    let foundTraps = 0;
    let foundSecrets = 0;

    for (const trap of floor.traps) {
      if (trap.detected || trap.triggered || trap.disarmed) continue;
      if (Math.hypot(trap.x - leader.x, trap.y - leader.y) <= trapRadius && Math.random() < trapChance) {
        trap.detected = true;
        foundTraps += 1;
        this.spawnFloat(trap.x, trap.y, 'TRAP!', '#ffd859');
      }
    }

    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const sx = leader.x + dx;
        const sy = leader.y + dy;
        if ((floor.tiles[sy]?.[sx] === 'door_secret' || floor.tiles[sy]?.[sx] === 'door_secret_oneway') && Math.random() < secretChance) {
          floor.tiles[sy][sx] = 'door_secret_open';
          floor.explored[sy][sx] = true;
          foundSecrets += 1;
          this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
          this.spawnFloat(sx, sy, 'SECRET DOOR!', '#62e5ff');
        }
      }
    }

    this.advanceExplorationTurn(floor);
    this.recomputeVisibility();

    if (foundTraps > 0 || foundSecrets > 0) {
      const parts: string[] = [];
      if (foundTraps > 0) parts.push(`${foundTraps} trap(s)`);
      if (foundSecrets > 0) parts.push(`${foundSecrets} secret door(s)`);
      this.addLog(
        `Careful search reveals ${parts.join(' and ')}!${foundTraps > 0 && hasThief ? ' Press [R] or click an adjacent trap to Disarm.' : ''}`,
        'gold'
      );
    } else {
      this.addLog('Searched the nearby masonry — nothing hidden found.', 'normal');
    }
    this.emit();
  }

  public getThiefDisarmChance(thief: PartyMember): number {
    const dexBonus = Math.max(0, abilityMod(thief.abilities.dex)) * 5;
    const onPointBonus = this.getLeader()?.id === thief.id ? 10 : 0;
    const toolsBonus = this.state.supplies.hasThievesTools ? 15 : 0;
    return Math.min(95, 55 + (thief.level - 1) * 10 + dexBonus + onPointBonus + toolsBonus);
  }

  public getNearbyDisarmableTrap(targetX?: number, targetY?: number): TrapEntity | null {
    const floor = getCurrentFloor(this.state);
    const leader = this.getLeader();
    if (!floor || !leader) return null;
    const thief = this.getLivingHeroes().find((m) => m.heroClass === 'thief');
    const anchors = thief && thief.id !== leader.id ? [leader, thief] : [leader];

    return (
      floor.traps.find((t) => {
        if (!t.detected || t.triggered || t.disarmed) return false;
        if (targetX !== undefined && targetY !== undefined && (t.x !== targetX || t.y !== targetY)) {
          return false;
        }
        return anchors.some((a) => Math.abs(t.x - a.x) + Math.abs(t.y - a.y) <= 1);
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
    if (!trap) {
      this.addLog('Stand next to a detected, armed trap to disarm it (use [F] Search or [P] 10\' Pole first).', 'normal');
      this.emit();
      return;
    }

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

    // Classic B/X tension: narrow miss jams harmlessly; bad fumble (>20% over) springs the trap!
    if (roll > chance + 20) {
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
          this.damagePartyMember(thief, dmg, 'Poison Dart Trap');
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
        this.damagePartyMember(thief, dmg, 'Pit Trap');
      }
    } else {
      sfx.play('miss');
      this.spawnFloat(trap.x, trap.y, 'JAMMED', '#f5c542');
      this.addLog(
        `${thief.name} fails to unhook the ${trapLabel} (${roll} vs ${chance}%), but avoids springing it. Try again carefully.`,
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

    if (prop.kind === 'note') {
      if (this.isPartyInDarkness()) {
        this.addLog('Too dark to decipher the scrawled parchment — light a torch [T] or cast Light!', 'danger');
        this.emit();
        return;
      }
      prop.used = true;
      sfx.play('quest');
      this.spawnFloat(prop.x, prop.y, 'CLUE!', '#ffd859');
      this.addLog(`${prop.name}: "${prop.text ?? 'Watch the stones ahead.'}"`, 'gold');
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

    if (prop.kind === 'shrine') {
      prop.used = true;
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
      } else if (eff === 'bless') {
        sfx.play('magic');
        for (const h of this.getLivingHeroes()) {
          h.blessedDelve = true;
        }
        this.vfx.spawnHolyWave(prop.x, prop.y);
        this.spawnFloat(prop.x, prop.y, 'BLESSED!', '#ffe98a');
        this.addLog(`${prop.name} blesses your band (+1 ATK & +1 Saving Throws for the rest of this delve)!`, 'magic');
      } else if (eff === 'torch') {
        sfx.play('fire');
        this.state.supplies.torchTurnsLeft = 60;
        this.state.supplies.torches += 1;
        this.spawnFloat(prop.x, prop.y, 'BRIGHT FLAME!', '#ffae38');
        this.addLog(`${prop.name}'s eternal ember kindles your flames (60T Light + 1 spare Torch)!`, 'gold');
        this.recomputeVisibility();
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
      this.detonateOilBarrel(floor, prop, leader.name);
      this.advanceExplorationTurn(floor);
      this.recomputeVisibility();
      if (!this.isPartyWiped()) this.checkForCombatTrigger();
      this.emit();
    }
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

    const thiefOnPoint = leader.heroClass === 'thief';
    const hasKeenEars = this.getLivingHeroes().some(
      (m) =>
        m.heroClass === 'thief' ||
        m.heroClass === 'elf' ||
        m.heroClass === 'dwarf' ||
        m.heroClass === 'halfling'
    );
    const targetRoll = targetDoor.tile === 'gate_closed' ? 6 : thiefOnPoint ? 4 : hasKeenEars ? 3 : 2;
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
      | 'invisibility',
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
      const heal = rollDie(6) + 1;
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
    if (this.state.supplies.rations < rationCost) {
      this.addLog(`Need ${rationCost} Iron Rations to make Field Camp (have ${this.state.supplies.rations}).`, 'warn');
      this.emit();
      return;
    }

    // Consume rations & 10 turns of torchlight (auto-lighting a spare torch if needed)
    this.state.supplies.rations -= rationCost;
    let lightBurn = 10;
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

    const ambushed = !hasSpikedProtection && rollDie(6) <= 2;

    if (ambushed) {
      // Partial bandage (+1 HP) before patrol bursts in!
      for (const m of this.getLivingParty()) {
        if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + 1);
      }
      const rng = new SeededRng(Date.now() >>> 0);
      const dungeon = getCurrentDungeon(this.state);
      const pool: MonsterKind[] = dungeon ? BIOMES[dungeon.theme].wanderingPool : ['goblin', 'skeleton'];
      // Spawn ambush patrol right near the party in LOS
      let spawned: MonsterEntity | null = null;
      for (let dist = 2; dist <= 4 && !spawned; dist++) {
        for (const [dx, dy] of [
          [dist, 0],
          [-dist, 0],
          [0, dist],
          [0, -dist],
        ]) {
          const sx = leader.x + dx;
          const sy = leader.y + dy;
          if (
            floor.tiles[sy]?.[sx] === 'floor' &&
            !this.getLivingParty().some((p) => p.x === sx && p.y === sy) &&
            !floor.monsters.some((m) => m.alive && m.x === sx && m.y === sy)
          ) {
            spawned = spawnMonster(rng.pick(pool), sx, sy, rng);
            spawned.name = `Ambush ${spawned.name}`;
            floor.monsters.push(spawned);
            break;
          }
        }
      }
      sfx.play('trap');
      this.addLog(
        `AMBUSH! Your unspiked camp is interrupted by a wandering patrol (+1 HP bandaged; Streak preserved)!`,
        'danger'
      );
      this.recomputeVisibility();
      if (spawned) this.engageMonster(spawned);
      this.emit();
      return;
    }

    // Safe camp! Heal 1d3 HP to every living member without losing Delve Momentum!
    for (const m of this.getLivingParty()) {
      const heal = rollDie(3);
      const before = m.hp;
      m.hp = Math.min(m.maxHp, m.hp + heal);
      if (m.hp > before) {
        this.vfx.spawnHealCrosses(m.x, m.y);
        this.spawnFloat(m.x, m.y, `+${m.hp - before} HP`, '#58c96b');
      }
    }
    sfx.play('heal');
    this.recomputeVisibility();
    this.addLog(
      hasSpikedProtection
        ? `Spiked doors hold fast! Camped safely (-${rationCost} Rations, -10T Light): healed 1d3 HP each. Streak preserved!`
        : `Made a quiet Field Camp (-${rationCost} Rations, -10T Light): bound wounds (+1d3 HP each). Streak preserved!`,
      'good'
    );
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
    const enc = computePartyEncumbrance(this.state);
    const turnStep = enc.torchMult; // Overloaded trudging burns 2x torch fuel & clock!

    // 1. Torch & magical Light spell fuel
    if ((this.state.supplies.lightSpellTurns ?? 0) > 0) {
      this.state.supplies.lightSpellTurns = Math.max(0, (this.state.supplies.lightSpellTurns ?? 0) - turnStep);
    }
    if (this.state.supplies.torchTurnsLeft > 0) {
      const prevTorch = this.state.supplies.torchTurnsLeft;
      this.state.supplies.torchTurnsLeft = Math.max(0, prevTorch - turnStep);
      if (prevTorch > 10 && this.state.supplies.torchTurnsLeft <= 10 && this.state.supplies.torchTurnsLeft > 0) {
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

  private emitDungeonNoise(
    floor: DungeonFloor,
    nx: number,
    ny: number,
    radius: number,
    quietNote = false
  ): void {
    const listeners = floor.monsters
      .filter((m) => {
        if (!m.alive || m.asleep || m.fleeing) return false;
        if (m.disposition === 'truce' || m.disposition === 'surrendered') return false;
        const d = Math.hypot(m.x - nx, m.y - ny);
        return d > 1.5 && d <= radius;
      })
      .sort((a, b) => Math.hypot(a.x - nx, a.y - ny) - Math.hypot(b.x - nx, b.y - ny));

    let movedCount = 0;
    for (const m of listeners) {
      if (movedCount >= 2) break;
      if (this.stepMonsterToward(floor, m, nx, ny, true)) {
        movedCount += 1;
      }
    }
    if (movedCount > 0 && !quietNote) {
      this.addLog('Noise echoes down the stone halls — footsteps shift in nearby chambers!', 'warn');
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
      }
    }
  }

  private spawnWanderingPatrol(floor: DungeonFloor): void {
    const leader = this.getLeader();
    if (!leader) return;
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

    const spot = candidates[Math.floor(Math.random() * candidates.length)];
    const rng = new SeededRng(Date.now() >>> 0);
    const dungeon = getCurrentDungeon(this.state);
    const pool: MonsterKind[] = dungeon ? BIOMES[dungeon.theme].wanderingPool : ['goblin', 'skeleton'];
    const kind = rng.pick(pool);
    const patrol = spawnMonster(kind, spot.x, spot.y, rng);
    patrol.name = `Wandering ${patrol.name}`;
    floor.monsters.push(patrol);
    this.addLog('Distant footsteps echo down the corridor — a wandering patrol stalks this floor!', 'warn');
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
      p.paralyzedRounds = 0;
      p.guarding = false;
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

  public parleyAction(action: 'bribe' | 'rations' | 'negotiate' | 'incite' | 'attack'): void {
    const cand = this.getParleyCandidate();
    const floor = getCurrentFloor(this.state);
    const partyLeader = this.getLeader();
    if (!cand || !floor || !partyLeader) return;

    const { leader, group, bribeGp, rationCost } = cand;
    const fac = this.getMonsterFaction(leader);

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

    const spotted = floor.monsters.filter(
      (m) =>
        m.alive &&
        !m.fleeing &&
        (m.id === forcedTarget?.id ||
          (this.visibility.visible.has(`${m.x},${m.y}`) &&
            (this.hasWalkablePathToParty(floor, m, 12) || m.range > 1)))
    );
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
        const raw = rollDice(2, 6);
        const total = raw + chaMod;
        if (total <= 5) {
          for (const g of group) {
            if (g.disposition === 'truce' || g.disposition === 'surrendered') continue;
            g.reactionRolled = true;
            g.disposition = 'hostile';
            g.alerted = true;
          }
          this.addLog(
            `Reaction (2d6=${raw}${chaMod >= 0 ? `+${chaMod}` : chaMod} CHA): ${m.name}'s ${getFactionLabel(fac)} band snarls and attacks!`,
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
            `Reaction (2d6=${raw}${chaMod >= 0 ? `+${chaMod}` : chaMod} CHA): ${m.name}'s band eyes you warily — Parley, Bribe, offer Rations, or Attack!`,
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
            `Reaction (2d6=${raw}${chaMod >= 0 ? `+${chaMod}` : chaMod} CHA): ${m.name}'s band lowers weapons and hails you — open to Parley (50% bribe discount)!`,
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
    this.state.combat.round = 0;
    this.state.combat.firstMonsterKilledThisCombat = false;
    this.state.combat.initialMonsterCount = engaged.length;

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

    for (const m of this.getLivingParty()) {
      const onQuickcrete = floor.tiles[m.y]?.[m.x] === 'quickcrete';
      const maxM = Math.max(1, getMemberMaxMoves(m, enc.movePenalty + (onQuickcrete ? 2 : 0)));
      m.maxMoves = maxM;
      m.guarding = false;
      if ((m.shieldBuffRounds ?? 0) > 0) {
        m.shieldBuffRounds = (m.shieldBuffRounds ?? 1) - 1;
      }
      if ((m.protEvilRounds ?? 0) > 0) {
        m.protEvilRounds = (m.protEvilRounds ?? 1) - 1;
      }
      if ((m.blessCombatRounds ?? 0) > 0) {
        m.blessCombatRounds = (m.blessCombatRounds ?? 1) - 1;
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

  public attemptRetreat(): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const floor = getCurrentFloor(this.state);
    if (!floor) return;

    const enc = computePartyEncumbrance(this.state);
    const overloaded = enc.tier === 'overloaded';

    // Adjacent conscious foes get 1 parting swing (-2 penalty normally, FULL attack bonus if Overloaded!)
    const engaged = this.getEngagedMonsters(floor);
    for (const m of engaged) {
      if (!m.alive || m.asleep || (m.heldRounds ?? 0) > 0) continue;
      const adj = this.getLivingParty().find(
        (p) => Math.abs(p.x - m.x) + Math.abs(p.y - m.y) === 1
      );
      if (!adj) continue;
      const d20 = rollDie(20);
      const ac = getMemberAc(adj, m.large, enc.acPenalty);
      const partingMod = overloaded ? 0 : -2;
      if (d20 === 20 || (d20 !== 1 && d20 + m.attackBonus + partingMod >= ac)) {
        const dmg = rollDie(m.damageSides);
        this.spawnFloat(adj.x, adj.y, `PARTING -${dmg}`, '#ff5c5c');
        this.addLog(
          `${m.name} lands a parting blow on ${adj.name} as you retreat${overloaded ? ' (slowed by Overload!)' : ''} (${dmg} dmg)!`,
          'danger'
        );
        this.damagePartyMember(adj, dmg, m.name);
      }
    }

    if (this.isPartyWiped()) {
      this.resetCombatState();
      this.emit();
      return;
    }

    // Classic B/X: fleeing while Overloaded forces dropping 20% of carried gold to distract pursuers!
    let droppedGp = 0;
    if (overloaded && this.state.carriedGp > 0) {
      droppedGp = Math.max(10, Math.round(this.state.carriedGp * 0.2));
      droppedGp = Math.min(this.state.carriedGp, droppedGp);
      this.state.carriedGp -= droppedGp;
    }

    // Disengage cleanly back toward stairsUp
    this.deployPartyNear(floor, floor.stairsUp.x, floor.stairsUp.y);
    for (const m of floor.monsters) {
      m.alerted = false;
    }
    this.resetCombatState();
    this.recomputeVisibility();
    this.addLog(
      droppedGp > 0
        ? `Overloaded retreat! Scattered ${droppedGp} GP to slow pursuers and fell back to the entry stairs.`
        : 'The party breaks contact and falls back to the entry stairs!',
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

  public setCombatActionMode(mode: CombatActionMode): void {
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return;
    const actor = this.getActiveCombatMember();
    if (!actor || actor.hasActed) return;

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
    this.checkCombatEndOrAdvance(false);
    this.emit();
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

  public getTargetableTilesForActive(): Set<string> {
    const targets = new Set<string>();
    if (!this.state.combat.active || this.state.combat.phase !== 'party') return targets;
    const actor = this.getActiveCombatMember();
    const floor = getCurrentFloor(this.state);
    if (!actor || !floor || actor.hasActed) return targets;

    const mode = this.state.combat.actionMode;

    if (mode === 'cast_cure' || mode === 'cast_prot_evil' || mode === 'cast_invis') {
      for (const ally of this.getLivingParty()) {
        const d = Math.abs(ally.x - actor.x) + Math.abs(ally.y - actor.y);
        if (d <= 1) targets.add(`${ally.x},${ally.y}`);
      }
      return targets;
    }

    if (mode === 'cast_sleep' || mode === 'cast_web') {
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

    if (mode === 'cast_mm' || mode === 'cast_hold' || mode === 'cast_charm') {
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
      (mode === 'cast_cure' || mode === 'cast_prot_evil' || mode === 'cast_invis') &&
      targetables.has(key)
    ) {
      const ally = this.getLivingParty().find((p) => p.x === tx && p.y === ty);
      if (ally) {
        if (mode === 'cast_cure') this.performCastCure(actor, ally);
        else if (mode === 'cast_prot_evil') this.performCastProtEvil(actor, ally);
        else this.performCastInvisibility(actor, ally);
        return;
      }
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
        actor.x = tx;
        actor.y = ty;
        actor.movesRemaining = Math.max(0, actor.movesRemaining - stepCost);
        actor.hasMoved = actor.movesRemaining <= 0;
        this.checkAndTriggerPartyTrap(floor, actor, false);
        this.recomputeVisibility();
        this.checkCombatEndOrAdvance();
        this.emit();
      }
    }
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

  private performWeaponAttack(actor: PartyMember, target: MonsterEntity): void {
    const weapon = getMemberWeapon(actor);
    const manhattan = Math.abs(actor.x - target.x) + Math.abs(actor.y - target.y);
    const isMeleeStrike = weapon.range === 1 || manhattan === 1;
    if (!isMeleeStrike && this.isPartyInDarkness()) {
      this.addLog(
        `PITCH DARKNESS! ${actor.name} cannot aim a ranged shot in the dark — move into melee or create light!`,
        'danger'
      );
      this.emit();
      return;
    }
    const holdingTorch = this.isMemberHoldingOffhandTorch(actor);
    let bonus = getMemberAttackBonus(actor, isMeleeStrike, holdingTorch);
    const darkPenalty = this.isPartyInDarkness() ? -4 : 0;
    bonus += darkPenalty;

    const wasInvisible = Boolean(actor.invisible);
    const isBackstab =
      actor.heroClass === 'thief' &&
      manhattan === 1 &&
      (wasInvisible ||
        this.getLivingParty().some(
          (ally) =>
            ally.id !== actor.id && Math.abs(ally.x - target.x) + Math.abs(ally.y - target.y) === 1
        ));

    if (isBackstab) bonus += 2;
    const isDragonBane = actor.weaponTrait === 'dragon_bane' || weapon.trait === 'dragon_bane';
    if (isDragonBane && target.kind === 'red_dragon') {
      bonus += 2; // +1 weapon +2 extra = +3 vs Dragons!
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
    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';

    this.vfx.addEntityBump(actor.id, actor.x, actor.y, target.x, target.y, 7);

    if (!isMeleeStrike) {
      this.spawnEffect('spell_arc', actor.x, actor.y, target.x, target.y, '#e8d5a3', 240);
    }

    if (hit) {
      let dmg =
        rollDice(weapon.damageDice, weapon.damageSides) +
        (actor.weaponMagicBonus ?? 0) +
        (mastery?.dmgBonus ?? 0);
      if (isMeleeStrike) {
        dmg += abilityMod(getEffectiveStr(actor));
      }
      if (isBackstab) dmg *= 2;
      else if (rolledCrit) dmg += rollDice(weapon.damageDice, weapon.damageSides);

      const isSilvered = actor.weaponTrait === 'silvered' || weapon.trait === 'silvered';
      const isPitBane = actor.weaponTrait === 'pit_bane' || weapon.trait === 'pit_bane';
      const isMagicWeapon = (actor.weaponMagicBonus ?? 0) > 0;
      const resist = target.resistMundane ?? (target.kind === 'wight' ? 'half' : undefined);
      let resistNote = '';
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
        resistNote = ' [HALF DMG — needs Silvered or Magic weapon!]';
      }
      dmg = Math.max(1, dmg);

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
        isCrit,
        isMagicWeapon || isSilvered || isPitBane ? '#67dcff' : '#fff4c2'
      );
      this.spawnEffect('hit_flash', target.x, target.y, target.x, target.y, '#ffd859', 260);
      this.spawnFloat(
        target.x,
        target.y,
        isBackstab ? `BACKSTAB -${dmg}!` : rolledCrit ? `CRIT -${dmg}!` : `-${dmg}`,
        isCrit ? '#ffae38' : '#ffd859'
      );

      this.addLog(
        (wasInvisible ? '[FROM INVISIBILITY] ' : '') +
          (isBackstab
            ? `${actor.name} BACKSTABS ${target.name} (${d20}+${bonus} vs AC ${target.ac}) for ${dmg} dmg!`
            : rolledCrit
              ? `${actor.name} scores a CRITICAL HIT on ${target.name} (nat ${d20}) — ${dmg} dmg!`
              : `${actor.name} hits ${target.name} (${d20}${bonus >= 0 ? `+${bonus}` : bonus} vs AC ${target.ac}) — ${dmg} dmg!`) +
          resistNote,
        resistNote ? 'warn' : 'good'
      );

      // Giant Tentacle Recoil rule (DCC #68): dealing >= 5 dmg in one blow makes the tentacle recoil into the pit!
      if (target.recoilThreshold && dmg >= target.recoilThreshold) {
        this.spawnFloat(target.x, target.y, 'RECOILS!', '#ff85d0');
        this.addLog(`${target.name} shrieks from the heavy blow (${dmg} dmg) and recoils back into the abyss!`, 'gold');
        this.damageMonster(target, target.hp);
      } else {
        this.damageMonster(target, dmg);
        if (target.alive && !target.undead && actor.weaponTrait === 'snake_coil' && rollDie(3) === 1) {
          target.heldRounds = 2;
          this.spawnFloat(target.x, target.y, 'SNAKE COIL!', '#8fff6b');
          this.addLog(`${actor.name}'s Snake Staff transforms and coils tightly around ${target.name} (held 2 rounds)!`, 'magic');
        }
      }
    } else {
      sfx.play('miss');
      this.spawnFloat(target.x, target.y, 'MISS', '#9aa7b8');
      this.addLog(
        `${actor.name} misses ${target.name} (${d20}${bonus >= 0 ? `+${bonus}` : bonus} vs AC ${target.ac}).`,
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

    const heal = rollDie(6) + 1;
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
    if (saveRoll >= 14) {
      this.spawnFloat(target.x, target.y, 'SAVED!', '#9aa7b8');
      this.addLog(`${target.name} resists Hold Person (Save ${saveRoll} vs 14)!`, 'magic');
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

      const succeeded = req === 'auto_turn' || req === 'auto_destroy' || roll >= req;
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
        this.spawnFloat(u.x, u.y, 'TURNED!', '#ffe98a');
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
      const rawDmg = rollDie(8);
      const dmg = target.weakFire ? rawDmg * 2 : rawDmg;
      if ((target.regenPerRound ?? 0) > 0) target.fireSuppressedRounds = 2;
      target.asleep = false;
      this.spawnFloat(target.x, target.y, target.weakFire ? `WEAK FIRE -${dmg}!` : `BURN -${dmg}!`, '#ff7b29');
      this.addLog(
        `${actor.name} hurls flaming oil at ${target.name} — ${dmg} fire dmg${target.weakFire ? ' (x2 Fire Weakness!)' : ''}${(target.regenPerRound ?? 0) > 0 ? ' [REGEN HALTED!]' : ''}!`,
        'gold'
      );
      this.damageMonster(target, dmg);

      for (const other of floor.monsters) {
        if (!other.alive || other.id === target.id) continue;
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

  private damageMonster(monster: MonsterEntity, dmg: number, causedByParty = true): void {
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

    if (monster.hp > 0) return;

    monster.hp = 0;
    monster.alive = false;

    // Attacking inside the Shrine of Evil Chaos shatters any Chaos Cult Disguise!
    if (causedByParty && this.state.partyDisguise === 'chaos_cult' && floorNow?.blueprintId === 'caves_of_chaos_f4') {
      this.state.partyDisguise = null;
      this.addLog('Your Chaos Cult disguise is blown!', 'warn');
    }
    if (causedByParty && this.state.partyDisguise === 'veiled_society' && floorNow?.blueprintId === 'b6_chambers_f3') {
      this.state.partyDisguise = null;
      this.addLog('Drawing steel inside the Chambers blows your Veiled Society disguise!', 'warn');
    }

    // B2 Area 43/44: Giant Fire Beetles drop glowing Fire Glands (+45 turns of free light!)
    if (monster.special === 'fire_gland_drop') {
      const gland = instantiateNamedItem('fire_beetle_gland');
      if (gland) {
        this.state.pack.push(gland);
        this.addLog(`Harvested a glowing ${gland.name} from the slain Fire Beetle (use from Pack for 45 turns of bright light)!`, 'gold');
      }
    }

    // Classic B/X: kill XP accumulates silently until safe return to Town!
    this.state.delveMonsterXp += monster.xpValue;
    this.addLog(`${monster.name} is slain!`, 'good');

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
      sfx.play('levelup');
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
      sfx.play('levelup');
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
      sfx.play('levelup');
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
    if (monster.boss && currDungeon && !currDungeon.bossDefeated) {
      currDungeon.bossDefeated = true;
      currDungeon.threat = 0;
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 2;
      this.refreshThreatWorldEvents();
      const events = this.state.world.events ?? [];
      const festId = `fest_${currDungeon.id}`;
      const hostTownId = currDungeon.connectedTownId;
      const hostTownName = this.state.world.towns[hostTownId]?.name ?? 'Town';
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

    this.checkMonsterMorale();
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

    for (const m of remaining) {
      if (m.undead || m.asleep || m.fleeing || m.morale >= 12) continue;
      if (triggerFirst && !m.moraleCheckedFirstDeath) {
        m.moraleCheckedFirstDeath = true;
      } else if (triggerHalf && !m.moraleCheckedHalf) {
        m.moraleCheckedHalf = true;
      } else {
        continue;
      }

      const roll = rollDice(2, 6);
      if (roll > m.morale) {
        const fac = this.getMonsterFaction(m);
        if (isIntelligentFaction(fac) && !m.boss && Math.random() < 0.5) {
          m.disposition = 'surrendered';
          m.alerted = false;
          m.fleeing = false;
          this.spawnFloat(m.x, m.y, 'YIELD!', '#ffe98a');
          this.addLog(
            `${m.name} fails Morale (${roll} > ${m.morale}) and SURRENDERS! You may Parley once the fight ends.`,
            'gold'
          );
        } else {
          m.fleeing = true;
          this.spawnFloat(m.x, m.y, 'FLEES!', '#ffd859');
          this.addLog(`${m.name} fails Morale (${roll} > ${m.morale}) and breaks!`, 'gold');
        }
      }
    }
  }

  private damagePartyMember(member: PartyMember, dmg: number, sourceName: string): void {
    // Ring of Fire Resistance (fire_ward) halves fire/oil/flame/lava/breath damage!
    if (
      dmg > 1 &&
      (member.ringTrait === 'fire_ward' || member.armorTrait === 'fire_ward') &&
      /fire|flame|oil|lava|breath|burn/i.test(sourceName)
    ) {
      dmg = Math.max(1, Math.floor(dmg / 2));
    }
    member.hp -= dmg;
    if (member.hp > 0) return;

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

    this.state.fallen.unshift({
      id: member.id,
      name: member.name,
      kind: member.kind,
      roleLabel: getRoleLabel(member),
      level: member.level,
      dungeonName: dungeon?.name ?? 'Unknown Crypt',
      floorDepth: floor?.depth ?? 1,
      causeOfDeath: sourceName,
      day: this.state.world.day,
    });

    // Surviving party members recover the fallen hero's gear into the shared Expedition Pack!
    if (member.kind === 'hero' && this.getLivingHeroes().length > 0) {
      this.recoverFallenGear(member);
    }

    if (member.kind === 'hero') {
      for (const h of this.getLivingHirelings()) {
        if (h.fleeing) continue;
        const mRoll = rollDice(2, 6);
        if (mRoll > h.morale) {
          h.fleeing = true;
          this.spawnFloat(h.x, h.y, 'PANICS!', '#ffae38');
          this.addLog(`${h.name} (Hireling) panics at the death (Morale ${mRoll} > ${h.morale})!`, 'warn');
        }
      }
    }

    this.recomputeVisibility();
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
      this.resetCombatState();
      this.addLog('TOTAL PARTY WIPE! All adventurers have fallen in the dark.', 'danger');
      return;
    }

    const activeFoes = this.getEngagedMonsters(floor);
    if (activeFoes.length === 0) {
      this.resetCombatState();
      this.state.delveStreak = (this.state.delveStreak ?? 0) + 1;
      const mom = getDelveMomentum(this.state.delveStreak);
      this.addLog(`Victory! The chamber falls quiet. (Delve Momentum: ${mom.label})`, 'gold');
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
      this.stepMonsterAway(floor, m);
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

      const livingParty = this.getLivingParty();
      if (livingParty.length === 0) break;
      const visibleParty = livingParty.filter((p) => !p.invisible);
      const targetPool = visibleParty.length > 0 ? visibleParty : livingParty;

      let target = targetPool[0];
      let bestDist = Infinity;
      for (const p of targetPool) {
        const d = Math.abs(p.x - m.x) + Math.abs(p.y - m.y);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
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
            this.damagePartyMember(ct, dmg, `${m.name} Gravel Fusillade`);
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

      // Ranged monster (e.g. Goblin Archer) shoots if in range with LOS!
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

      // Melee / positioning step toward nearest hero
      for (let step = 0; step < 3; step++) {
        const dist = Math.abs(target.x - m.x) + Math.abs(target.y - m.y);
        if (dist <= 1) break;
        if (
          m.range > 1 &&
          Math.hypot(target.x - m.x, target.y - m.y) <= m.range &&
          hasLineOfSight(floor, m.x, m.y, target.x, target.y)
        ) {
          break;
        }
        const moved = this.stepMonsterToward(floor, m, target.x, target.y);
        if (!moved) break;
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

  private executeMonsterAttack(m: MonsterEntity, target: PartyMember, ranged: boolean): void {
    const d20 = rollDie(20);
    const bloodMoonBonus = m.undead && this.hasWorldEffect('blood_moon') ? 1 : 0;
    const atk = m.attackBonus + bloodMoonBonus;
    const enc = computePartyEncumbrance(this.state);
    const darkAcPen = this.isPartyInDarkness() ? -2 : 0;
    const targetHoldingTorch = this.isMemberHoldingOffhandTorch(target);
    const targetAc = getMemberAc(target, m.large, enc.acPenalty + darkAcPen, targetHoldingTorch);
    const hit = d20 === 20 || (d20 !== 1 && d20 + atk >= targetAc);

    this.vfx.addEntityBump(m.id, m.x, m.y, target.x, target.y, 6);

    if (ranged) {
      this.spawnEffect('spell_arc', m.x, m.y, target.x, target.y, '#ff9447', 240);
    }

    if (!hit) {
      sfx.play('miss');
      this.spawnFloat(target.x, target.y, 'BLOCKED', '#9aa7b8');
      this.addLog(
        `${m.name} ${ranged ? 'shoots wide of' : 'misses'} ${target.name} (${d20}+${m.attackBonus} vs AC ${targetAc}).`,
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
    sfx.play(m.boss ? 'crit' : 'hit');
    this.vfx.addEntityBump(target.id, m.x, m.y, target.x, target.y, 6);
    this.vfx.spawnSlash(m.x, m.y, target.x, target.y, Boolean(m.boss), '#ff6e59');
    this.spawnEffect('hit_flash', target.x, target.y, target.x, target.y, '#ff4d4d', 260);
    this.spawnFloat(target.x, target.y, `-${dmg}`, '#ff5c5c');
    this.addLog(
      `${m.name} ${ranged ? 'shoots' : 'strikes'} ${target.name} (${d20}+${m.attackBonus} vs AC ${targetAc}) for ${dmg} dmg!`,
      'danger'
    );
    this.damagePartyMember(target, dmg, m.name);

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
    }
  }

  private stepMonsterToward(
    floor: DungeonFloor,
    monster: MonsterEntity,
    tx: number,
    ty: number,
    allowOpenClosedDoor = false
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
      if (Math.abs(nx - tx) + Math.abs(ny - ty) <= 1) {
        if (allowOpenClosedDoor && tile === 'door_closed') floor.tiles[ny][nx] = 'door_open';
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
      (t) => !t.triggered && !t.disarmed && t.x === monster.x && t.y === monster.y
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

  private stepMonsterAway(floor: DungeonFloor, monster: MonsterEntity): void {
    const leader = this.getLeader();
    if (!leader) return;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    dirs.sort((a, b) => {
      const da = Math.abs(monster.x + a[0] - leader.x) + Math.abs(monster.y + a[1] - leader.y);
      const db = Math.abs(monster.x + b[0] - leader.x) + Math.abs(monster.y + b[1] - leader.y);
      return db - da;
    });

    for (let step = 0; step < 2; step++) {
      for (const [dx, dy] of dirs) {
        const nx = monster.x + dx;
        const ny = monster.y + dy;
        const tile = floor.tiles[ny]?.[nx];
        if (!tile || !isWalkableTile(tile)) continue;
        if (floor.monsters.some((o) => o.alive && o.id !== monster.id && o.x === nx && o.y === ny)) {
          continue;
        }
        if (this.getLivingParty().some((p) => p.x === nx && p.y === ny)) {
          continue;
        }
        monster.x = nx;
        monster.y = ny;
        this.checkMonsterStepTrap(floor, monster);
        break;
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
          this.damagePartyMember(leader, dmg, 'Palace Guillotine Trap');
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
          this.damagePartyMember(leader, dmg, 'Rolling Boulder Trap');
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
          this.damagePartyMember(leader, dmg, 'Pendulum Blade Trap');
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
        this.damagePartyMember(leader, dmg, 'Crashing Walls Trap');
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
      palace.bossDefeated = true;
      palace.threat = 0;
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
      lostCity.bossDefeated = true;
      lostCity.threat = 0;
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
      hill.bossDefeated = true;
      hill.threat = 0;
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
}
