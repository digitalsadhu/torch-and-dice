import {
  ActiveDialogueState,
  ActiveWorldEvent,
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
  LogTone,
  MonsterEntity,
  MonsterKind,
  NpcDefinition,
  PartyMember,
  PropEntity,
  SaveCategory,
  SpellId,
  TimeOfDay,
  TrapEntity,
  VisualEffect,
  WorldEventEffect,
} from './types';
import { BIOMES } from '../data/biomes';
import { instantiateNamedItem, NAMED_ITEMS } from '../data/items';
import { ALL_NPCS, NPCS } from '../data/npcs';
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
  createHireling,
  createLootItem,
  getDefaultFactionForKind,
  getDelveMomentum,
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

export class GameController {
  public state: CampaignState;
  public visibility: VisibilityResult = { visible: new Set(), light: new Map() };
  public floatingTexts: FloatingText[] = [];
  public effects: VisualEffect[] = [];
  public vfx = new VfxSystem();
  public awaitingRoundEndConfirm = false;
  public activeDialogue: ActiveDialogueState | null = null;

  private endedTurnUndoStack: EndedTurnSnapshot[] = [];
  private nextFxId = 1;
  private listeners: Array<() => void> = [];
  private monsterTurnTimer: number | null = null;

  constructor() {
    this.state = loadCampaign() ?? createNewCampaign();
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
      ((member.fearWardRounds ?? 0) > 0 ? 2 : 0);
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
    if (this.hasPartyTrait('revealing')) return false;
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
    if (this.hasPartyTrait('revealing')) return null;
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
    // Authentic B/X Infravision for Dwarves & Elves, pitch dark for humans!
    const hasInfravision = this.getLivingHeroes().some(
      (m) => m.heroClass && CLASS_META[m.heroClass].hasInfravision
    );
    return hasInfravision ? 2.6 : 1.4;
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
    const sources = living.map((m) => ({
      x: m.x,
      y: m.y,
      radius: inDark
        ? radius
        : m.kind === 'hireling' && m.hirelingRole === 'torchbearer'
          ? radius + 0.6
          : m.id === heroCarrierId
            ? radius + 0.3
            : Math.max(2.5, radius - 0.5),
    }));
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
    opts?: { monsterId?: string; dungeonNpcId?: string }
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
    };
    this.emit();
  }

  public getActiveDialogueView(): {
    state: ActiveDialogueState;
    text: string;
    choices: Array<{ index: number; choice: DialogueChoice }>;
  } | null {
    if (!this.activeDialogue) return null;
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
      case 'heal_party':
        for (const p of this.getLivingParty()) {
          p.hp = Math.min(p.maxHp, p.hp + eff.amount);
        }
        sfx.play('heal');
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

  public upgradeBuilding(buildingId: BuildingId): void {
    const town = getCurrentTown(this.state);
    if (!town) return;
    const b = town.buildings[buildingId];
    if (!b || b.level >= b.maxLevel) return;

    if (b.construction) {
      const left = Math.max(1, b.construction.completeDay - this.state.world.day);
      this.addLog(
        `${b.name} is already under construction (${left} day${left === 1 ? '' : 's'} remaining, done Day ${b.construction.completeDay}).`,
        'warn'
      );
      this.emit();
      return;
    }

    const isConstruction = b.level === 0;
    const cost = isConstruction ? b.buildCost : b.upgradeCosts?.[b.level - 1];
    if (cost === undefined) return;
    if (!this.spendTownGold(cost)) {
      this.addLog(
        `Need ${cost} GP to ${isConstruction ? 'construct' : `upgrade`} ${b.name}.`,
        'warn'
      );
      this.emit();
      return;
    }

    const days = this.getBuildingProjectDays(b);
    const startDay = this.state.world.day;
    b.construction = {
      targetLevel: b.level + 1,
      startedDay: startDay,
      completeDay: startDay + days,
      totalDays: days,
    };
    sfx.play('quest');
    this.addLog(
      isConstruction
        ? `Construction begun on ${b.name} in ${town.name} (${cost} GP) — ready in ${days} days (Day ${b.construction.completeDay}).`
        : `Upgrade begun on ${b.name} to Level ${b.level + 1} (${cost} GP) — ready in ${days} days (Day ${b.construction.completeDay}).`,
      'gold'
    );
    this.emit();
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
        m.paralyzedRounds = 0;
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
      m.paralyzedRounds = 0;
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
    if (!member || (!member.weaponCursed && !member.backupWeaponCursed)) return;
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
    sfx.play('heal');
    this.addLog(
      `The Chapel performs REMOVE CURSE (${cost} GP) — ${member.name}'s blade is purified and may now be safely unequipped!`,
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
        const heal = rollDie(4);
        member.hp = Math.min(member.maxHp, member.hp + heal);
        sfx.play('heal');
        this.vfx.spawnHealCrosses(member.x, member.y);
        this.spawnFloat(member.x, member.y, 'CURED!', '#58c96b');
        msg = `${member.name} drinks ${item.name} — poison purged (+${heal} HP)!`;
        this.addLog(msg, 'good');
      }
      if (this.state.combat.active && this.state.combat.activeMemberId === member.id) {
        this.markMemberActed(member);
        this.checkCombatEndOrAdvance();
      }
      this.emit();
      return { ok: true, message: msg, tone: 'good' };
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

  public descendToDungeon(dungeonId = 'crypt_of_oakhaven'): void {
    const heroes = this.getLivingHeroes();
    if (heroes.length === 0) {
      this.addLog('Recruit at least one adventurer in the Tavern before descending!', 'warn');
      this.emit();
      return;
    }

    this.state.party = this.state.party.filter((m) => m.alive);
    const dungeon = this.state.world.dungeons[dungeonId];
    if (!dungeon) return;

    this.state.lastReturnSummary = null;
    this.state.delveStreak = 0;
    this.state.world.currentLocation = { kind: 'dungeon', dungeonId, depth: 1 };
    const floor = getOrGenerateFloor(dungeon, 1);

    if (this.state.supplies.torchTurnsLeft <= 0 && this.state.supplies.torches > 0) {
      this.state.supplies.torches -= 1;
      this.state.supplies.torchTurnsLeft = 60;
    }

    this.deployPartyNear(floor, floor.stairsUp.x, floor.stairsUp.y);
    this.resetCombatState();
    this.recomputeVisibility();

    this.addLog(`Descended into ${dungeon.name} — Floor 1. Watch for traps & locked vaults.`, 'gold');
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

      if (floor.depth === 1) {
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
    if (tile === 'stairs_up') {
      if (floor.depth === 1) {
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

    this.addLog('Move your party leader onto stairs to ascend or descend.', 'normal');
    this.emit();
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

    this.state.party = this.state.party.filter((m) => m.alive);
    for (const m of this.state.party) {
      m.fleeing = false;
      m.guarding = false;
      m.paralyzedRounds = 0;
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
      if (propAtTarget.kind === 'lever' || propAtTarget.kind === 'shrine') {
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
          ? 'At the stairs back to Oakhaven. Press [E] to return & tally all XP!'
          : `At stairs up to Floor ${floor.depth - 1}. Press [E] to ascend.`,
        'gold'
      );
    } else if (tile === 'stairs_down') {
      this.addLog(`Stone stairs descend to Floor ${floor.depth + 1}. Press [E] to descend.`, 'warn');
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

    // Lantern of Revealing / True Sight Relic: automatically exposes hidden traps & secret doors within 3 tiles!
    if (this.hasPartyTrait('revealing')) {
      for (const trap of floor.traps) {
        if (trap.detected || trap.triggered || trap.disarmed) continue;
        if (Math.hypot(trap.x - x, trap.y - y) <= 3.2) {
          trap.detected = true;
          this.spawnFloat(trap.x, trap.y, 'REVEALED!', '#62e5ff');
          this.addLog('The Lantern of Revealing exposes a hidden trap in the stonework!', 'magic');
        }
      }
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if (floor.tiles[sy]?.[sx] === 'door_secret') {
            floor.tiles[sy][sx] = 'door_secret_open';
            floor.explored[sy][sx] = true;
            this.vfx.spawnArcaneImpact(sx, sy, '98, 229, 255');
            this.spawnFloat(sx, sy, 'REVEALED!', '#62e5ff');
            this.addLog('The Lantern of Revealing illuminates a hidden SECRET DOOR!', 'magic');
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
          if (floor.tiles[sy]?.[sx] === 'door_secret' && Math.random() < secretSpotChance) {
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
          if (floor.tiles[sy]?.[sx] === 'door_secret' && Math.random() < 0.5) {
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

    chest.opened = true;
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
        if (floor.tiles[sy]?.[sx] === 'door_secret' && Math.random() < secretChance) {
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
      if (prop.targetGate) {
        floor.tiles[prop.targetGate.y][prop.targetGate.x] = 'gate_open';
        floor.explored[prop.targetGate.y][prop.targetGate.x] = true;
        this.spawnFloat(prop.targetGate.x, prop.targetGate.y, 'GATE OPEN!', '#62e5ff');
      }
      this.spawnFloat(prop.x, prop.y, 'PULLED!', '#ffd859');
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

    // Damage all living monsters in 3x3 blast (2d6 fire!)
    for (const m of floor.monsters) {
      if (!m.alive) continue;
      if (Math.abs(m.x - barrel.x) <= 1 && Math.abs(m.y - barrel.y) <= 1) {
        const dmg = rollDice(2, 6);
        m.asleep = false;
        m.alerted = true;
        this.spawnFloat(m.x, m.y, `BLAST -${dmg}!`, '#ff7b29');
        this.addLog(`${m.name} is engulfed in the oil blast for ${dmg} fire dmg!`, 'gold');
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

    // 2. Poison tick every 6 turns
    const prevClock = floor.turnClock ?? 0;
    floor.turnClock = prevClock + turnStep;
    if (Math.floor(floor.turnClock / 6) > Math.floor(prevClock / 6)) {
      for (const m of this.getLivingParty()) {
        if (!m.poisoned) continue;
        this.spawnFloat(m.x, m.y, 'POISON -1', '#6be04c');
        this.addLog(`${m.name} suffers 1 poison damage!`, 'danger');
        this.damagePartyMember(m, 1, 'Venomous Poison');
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
        if (floor.tiles[y][x] === 'door_secret' && Math.hypot(x - anchor.x, y - anchor.y) <= 14) {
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
    const rawPInit = rollDie(6);
    const pInit = Math.max(1, Math.min(6, rawPInit + thiefPointBonus + silentBonus - enc.initPenalty));
    const mInit = rollDie(6);
    this.state.combat.partyInitiative = pInit;
    this.state.combat.monsterInitiative = mInit;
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
      const maxM = getMemberMaxMoves(m, enc.movePenalty);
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
      if ((m.paralyzedRounds ?? 0) > 0) {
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
          if (m.undead || m.boss || (fac !== 'goblinoid' && fac !== 'giant')) continue;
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
        if (!m.alive || !m.undead || m.disposition === 'truce' || m.disposition === 'surrendered') continue;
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
        dmg += abilityMod(actor.abilities.str);
      }
      if (isBackstab) dmg *= 2;
      else if (rolledCrit) dmg += rollDice(weapon.damageDice, weapon.damageSides);

      const isSilvered = actor.weaponTrait === 'silvered' || weapon.trait === 'silvered';
      const isMagicWeapon = (actor.weaponMagicBonus ?? 0) > 0;
      let resistNote = '';
      if (isSilvered && target.undead) {
        dmg += 2;
      }
      if (target.kind === 'wight' && !isSilvered && !isMagicWeapon) {
        dmg = Math.max(1, Math.floor(dmg / 2));
        resistNote = ' [HALF DMG — needs Silvered or Magic weapon!]';
      }
      dmg = Math.max(1, dmg);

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
        isMagicWeapon || isSilvered ? '#67dcff' : '#fff4c2'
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
      this.damageMonster(target, dmg);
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
        m.undead &&
        !m.fleeing &&
        Math.hypot(m.x - actor.x, m.y - actor.y) <= 5.5 &&
        this.visibility.visible.has(`${m.x},${m.y}`)
    );

    if (undeadTargets.length === 0) {
      this.addLog('No visible undead within range to Turn!', 'warn');
      this.emit();
      return;
    }

    this.markMemberActed(actor);
    this.state.combat.actionMode = 'move_or_attack';
    sfx.play('turn');
    this.vfx.spawnHolyWave(actor.x, actor.y);
    this.spawnEffect('turn_wave', actor.x, actor.y, actor.x, actor.y, '#ffe98a', 450);

    // Authentic 1981 B/X: sort lowest Hit Dice undead first and evaluate each undead tier against the B/X Turn table!
    undeadTargets.sort((a, b) => a.hitDice - b.hitDice);

    const roll = rollDice(2, 6);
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
      const dmg = rollDie(8);
      target.asleep = false;
      this.spawnFloat(target.x, target.y, `BURN -${dmg}!`, '#ff7b29');
      this.addLog(`${actor.name} hurls flaming oil at ${target.name} — ${dmg} fire dmg!`, 'gold');
      this.damageMonster(target, dmg);

      for (const other of floor.monsters) {
        if (!other.alive || other.id === target.id) continue;
        if (Math.abs(other.x - target.x) + Math.abs(other.y - target.y) === 1) {
          const splash = rollDie(4);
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
    if (!floor || !target.undead) return;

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
        if (!other.alive || !other.undead || other.id === target.id) continue;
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
    if (monster.hp > 0) return;

    monster.hp = 0;
    monster.alive = false;

    // Classic B/X: kill XP accumulates silently until safe return to Town!
    this.state.delveMonsterXp += monster.xpValue;
    this.addLog(`${monster.name} is slain!`, 'good');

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
    }
  }

  private stepMonsterToward(
    floor: DungeonFloor,
    monster: MonsterEntity,
    tx: number,
    ty: number,
    allowOpenClosedDoor = false
  ): boolean {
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
}
