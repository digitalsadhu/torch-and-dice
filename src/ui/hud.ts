import { BossDefeatBannerInfo, DiscoveryModalInfo, GameController, LevelUpReport, LockActionMethod, LockInteractionInfo, LootAcquiredInfo, OddityInteractionInfo, SleepTransitionInfo, StairRetreatPreview } from '../engine/gameController';
import {
  abilityMod,
  ALL_HERO_CLASSES,
  ARCANE_SPELLS,
  ARMORS,
  canHeroCastSpell,
  canLevelUp,
  CART_TIER_META,
  CLASS_META,
  computeCartCargoCn,
  computePartyEncumbrance,
  computeSoloScoutEncumbrance,
  DIVINE_SPELLS,
  formatHaulSummary,
  formatMod,
  getClassTitle,
  getDefaultFactionForKind,
  getDelveMomentum,
  getEffectiveCarriedHaul,
  getEffectiveStr,
  getFactionLabel,
  getHaulGpValue,
  getHaulWeightCn,
  getItemTraitLabel,
  getMasteryBonuses,
  getMasteryWeaponKey,
  getMaxCastableSpellLevel,
  getMaxSpellSlots,
  getMaxTorchCapacity,
  getMemberAc,
  getMemberAttackBonus,
  getMemberWeapon,
  getRequiredHeroLevelForSpell,
  getRoleLabel,
  getRoleShortLabel,
  getSavingThrows,
  getScrollCaseCapacity,
  getSpellCastBlockReason,
  getSpellSlotLevels,
  getThiefSkills,
  isArcaneCaster,
  MASTERY_RANK_NAMES,
  MAX_HERO_LEVEL,
  MONSTER_TEMPLATES,
  SPELLS,
  WEAPONS,
} from '../engine/bxRules';
import { getCurrentDungeon, getCurrentFloor, getCurrentTown } from '../engine/world';
import { ArtisanId, BuildingId, BuildingState, CartTier, CodexBestiaryEntry, CoinDenom, CombatActionMode, HeroClass, InteriorStationId, InventoryItem, ItemTrait, MapPinIcon, PartyMember, SpellId } from '../engine/types';
import {
  CAROUSE_TIERS,
  CarouseTier,
  DOMAIN_TAX_RATES,
  DomainTaxRate,
  ENCHANT_PLUS_COSTS,
  ENCHANT_TRAIT_RECIPES,
  GARRISON_ENLIST_COST_GP,
  GARRISON_WEEKLY_WAGE_GP,
  LAND_CLEAR_COST_GP,
  SPELL_RESEARCH_COSTS,
  SPY_RECON_COST_GP,
  STRONGHOLD_TIERS,
  STRONGHOLD_WINGS,
  StrongholdTier,
} from '../core/strongholdData';
import { getBuildingInterior, isProprietorNpc } from '../core/buildingInteriors';
import {
  findDungeonAtHex,
  findPoiAtHex,
  findTownAtHex,
  getActiveFactionOrder,
  getActiveFactionPerkText,
  getActiveFactions,
  getActiveNamedItems,
  getActiveTreasureMaps,
  getCompassBearing,
  getDungeonHexes,
  getHexTerrain,
  getQuestRecommendedLevel,
  getTownEconomy,
  getTownHexes,
  getTownMageArchive,
  getTownMapLayout,
  hexDistance,
  RoomNarration,
  TERRAIN_META,
} from '../engine/campaignPack';
import { BIOMES, getFloorEnvironment } from '../core/biomes';
import { getCalendarDate, SEASON_META } from '../core/calendar';
import { WEATHER_META } from '../core/weather';
import { CARTOGRAPHY_MILESTONES, MAP_PIN_META } from '../core/overworldSurveys';
import { getCelestialAlignment } from '../core/livingMagic';
import { OnboardingTipDef } from '../core/onboardingTips';
import { getBackstoryDef, getDelveBondDef } from '../engine/backstoryRegistry';
import { getFactionStanding } from '../core/factionHelpers';
import { TROPHY_RECIPES } from '../core/trophyCrafting';
import { getSettlementTierInfo, RESIDENTIAL_BUILDING_IDS } from '../core/settlementHelpers';
import { getSpriteAtlas } from '../render/sprites';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';
import {
  buildBackupFilename,
  decodeSaveCode,
  encodeSaveCode,
  getDesktopBridge,
  SAVE_SLOT_IDS,
  SaveSlotId,
  saveStore,
} from '../engine/saveStore';

export type TownPanelView =
  | { kind: 'overview' }
  | { kind: 'quests' }
  | { kind: 'map' }
  | { kind: 'building'; buildingId: BuildingId; stationId?: InteriorStationId | null };

function esc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function spellToCombatMode(spell: SpellId): CombatActionMode | null {
  switch (spell) {
    case 'sleep':
      return 'cast_sleep';
    case 'magic-missile':
      return 'cast_mm';
    case 'shield':
      return 'cast_shield';
    case 'light':
      return 'cast_light';
    case 'charm-person':
      return 'cast_charm';
    case 'protection-from-evil':
      return 'cast_prot_evil';
    case 'web':
      return 'cast_web';
    case 'mirror-image':
      return 'cast_mirror';
    case 'invisibility':
      return 'cast_invis';
    case 'fireball':
      return 'cast_fireball';
    case 'lightning-bolt':
      return 'cast_lightning';
    case 'haste':
      return 'cast_haste';
    case 'prot-normal-missiles':
      return 'cast_prot_missiles';
    case 'dispel-magic':
      return 'cast_dispel';
    case 'cure-light-wounds':
      return 'cast_cure';
    case 'remove-fear':
      return 'cast_remove_fear';
    case 'hold-person':
      return 'cast_hold';
    case 'bless':
      return 'cast_bless';
    case 'silence-15':
      return 'cast_silence_15';
    case 'resist-fire':
      return 'cast_resist_fire';
    case 'striking':
      return 'cast_striking';
    case 'cure-disease':
      return 'cast_cure_disease';
    case 'continual-light':
      return 'cast_continual_light';
    case 'remove-curse':
      return 'cast_remove_curse';
    case 'prayer':
      return 'cast_prayer';
    case 'cure-blindness':
      return 'cast_cure_blindness';
    case 'ice-storm':
      return 'cast_ice_storm';
    case 'dimension-door':
      return 'cast_dimension_door';
    case 'wall-of-fire':
      return 'cast_wall_of_fire';
    case 'confusion':
      return 'cast_confusion';
    case 'cloudkill':
      return 'cast_cloudkill';
    case 'cone-of-cold':
      return 'cast_cone_of_cold';
    case 'hold-monster':
      return 'cast_hold_monster';
    case 'stoneskin':
      return 'cast_stoneskin';
    case 'cure-serious-wounds':
      return 'cast_cure_serious';
    case 'neutralize-poison':
      return 'cast_neutralize_poison';
    case 'prot-evil-10':
      return 'cast_prot_evil_10';
    case 'cure-critical-wounds':
      return 'cast_cure_critical';
    case 'flame-strike':
      return 'cast_flame_strike';
    case 'raise-dead':
      return 'cast_raise_dead';
    case 'dispel-evil':
      return 'cast_dispel_evil';
    case 'insect-plague':
      return 'cast_insect_plague';
    case 'chain-lightning':
      return 'cast_chain_lightning';
    case 'disintegrate':
      return 'cast_disintegrate';
    case 'death-spell':
      return 'cast_death_spell';
    case 'heal':
      return 'cast_heal';
    case 'blade-barrier':
      return 'cast_blade_barrier';
    case 'harm':
      return 'cast_harm';
    case 'delayed-blast-fireball':
      return 'cast_delayed_fireball';
    case 'power-word-stun':
      return 'cast_power_word_stun';
    case 'prismatic-spray':
      return 'cast_prismatic_spray';
    case 'resurrection':
      return 'cast_resurrection';
    case 'holy-word':
      return 'cast_holy_word';
    case 'destruction':
      return 'cast_destruction';
    case 'horrid-wilting':
      return 'cast_horrid_wilting';
    case 'mind-blank':
      return 'cast_mind_blank';
    case 'power-word-blind':
      return 'cast_power_word_blind';
    case 'sunburst':
      return 'cast_sunburst';
    case 'mass-heal':
      return 'cast_mass_heal';
    case 'fire-storm':
      return 'cast_fire_storm';
    case 'meteor-swarm':
      return 'cast_meteor_swarm';
    case 'time-stop':
      return 'cast_time_stop';
    case 'power-word-kill':
      return 'cast_power_word_kill';
    case 'miracle':
      return 'cast_miracle';
    case 'storm-of-vengeance':
      return 'cast_storm_of_vengeance';
    case 'true-resurrection':
      return 'cast_true_resurrection';
    default:
      return null;
  }
}

const MOBILE_SHORTCUT_RE =
  /\s*\[(?:[A-Z0-9?]|Esc|Space|Enter|5\/Space|E\s*\/\s*Enter|R\s*\/\s*Enter)\]\s*/g;

function sanitizeChoiceTag(rawTag: string | undefined): string {
  if (!rawTag) return '';
  const parts = rawTag
    .split(/\s*[·|]\s*/)
    .map((part) => {
      let s = part.trim();
      if (!s) return '';
      // Preserve explicit rest tags neutrally without "Safe"
      if (/\bsafe\s+(?:haven\s+)?rest\b/i.test(s)) return 'Rest';
      // Normalize "10ft Pole Safe" -> "10' Pole"
      if (/^10\s*(?:ft|')\s*pole\b/i.test(s)) return "10' Pole";
      // Strip whole segments that spoil hidden outcomes, traps, ambushes, curses, risk, or exact hidden loot
      if (
        /\b(safe|risky|risk|danger|dangerous|trap|ambush|curse|greedy|boon|blessing|reward|loot|stash|hoard|lightning|shock|ward|zombie|weird|reveal|bestiary|codex|clue|random|crossing|passage|refuse\s*→|resist\s+curse)\b/i.test(
          s
        )
      ) {
        // Keep a pure leading tool/cost prefix separated by "/" (e.g. "Crowbar / Greedy" -> "Crowbar")
        const slashParts = s
          .split(/\s*\/\s*/)
          .map((p) => p.trim())
          .filter(
            (p) =>
              p &&
              !/\b(safe|risky|risk|danger|dangerous|trap|ambush|curse|greedy|boon|blessing|reward|loot|stash|hoard|reveal|random|gp)\b/i.test(
                p
              )
          );
        return slashParts.join(' / ');
      }
      // Strip pure spoiler stat deltas like "-2 HP", "+25T Light" while keeping up-front costs like "10 GP", "-1 Torch", "-1 Oil"
      if (/^[-+]\d+\s*(hp|xp|atk|ac)\b/i.test(s)) return '';
      s = s.replace(/\s*\([^)]*(?:curse|trap|risk|safe|hp|atk|save)[^)]*\)/gi, '').trim();
      return s;
    })
    .filter(Boolean);
  return parts.join(' · ');
}

function isMobileTouchUi(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return (
    window.matchMedia('(max-width: 860px)').matches ||
    window.matchMedia('(hover: none) and (pointer: coarse)').matches
  );
}

function stripShortcutTokensFromNode(el: HTMLElement): void {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    textNodes.push(node as Text);
    node = walker.nextNode();
  }
  for (const tn of textNodes) {
    const raw = tn.nodeValue ?? '';
    if (!raw.includes('[')) continue;
    const cleaned = raw.replace(MOBILE_SHORTCUT_RE, ' ').replace(/\s{2,}/g, ' ');
    if (cleaned !== raw) {
      tn.nodeValue = cleaned;
    }
  }
  const trimmed = (el.textContent ?? '').trim();
  if (el.tagName === 'BUTTON') {
    const isHeaderClose =
      Boolean(el.closest('.panel-header')) &&
      /close/i.test(el.dataset.action ?? '');
    if (isHeaderClose) {
      el.textContent = trimmed === '' || trimmed === '✕' || /^close$/i.test(trimmed) ? '✕ Close' : trimmed;
    } else if (trimmed === '') {
      el.textContent = '✕';
    }
  }
}

interface GroupedItemStack {
  rep: InventoryItem;
  items: InventoryItem[];
  count: number;
  totalWeightCn: number;
  totalValueGp: number;
  idsAttr: string;
}

/**
 * Groups identical consumable items (potions & scrolls, excluding quest items and spellbooks)
 * so cargo, stash, pack, and shop sell lists stay compact and easy to manage/sell in bulk.
 */
function groupIdenticalConsumables(items: InventoryItem[]): GroupedItemStack[] {
  const result: GroupedItemStack[] = [];
  const stackMap = new Map<string, GroupedItemStack>();
  for (const item of items) {
    const isGroupableConsumable =
      (item.category === 'potion' || item.category === 'scroll') &&
      !item.questId &&
      !(item.spellbookSpells && item.spellbookSpells.length > 0);
    if (!isGroupableConsumable) {
      result.push({
        rep: item,
        items: [item],
        count: 1,
        totalWeightCn: item.weightCn,
        totalValueGp: item.valueGp,
        idsAttr: item.id,
      });
      continue;
    }
    const key = [
      item.category,
      item.identified ? '1' : '0',
      item.identified ? item.name : (item.unidentifiedName ?? item.name),
      item.templateId,
      item.potionEffect ?? '',
      item.spellId ?? '',
      item.valueGp,
      item.weightCn,
      item.cursed ? '1' : '0',
      item.trait ?? '',
      item.charges ?? '',
    ].join('|');
    const existing = stackMap.get(key);
    if (existing) {
      existing.items.push(item);
      existing.count++;
      existing.totalWeightCn += item.weightCn;
      existing.totalValueGp += item.valueGp;
      existing.idsAttr = existing.items.map((x) => x.id).join(',');
    } else {
      const stack: GroupedItemStack = {
        rep: item,
        items: [item],
        count: 1,
        totalWeightCn: item.weightCn,
        totalValueGp: item.valueGp,
        idsAttr: item.id,
      };
      stackMap.set(key, stack);
      result.push(stack);
    }
  }
  return result;
}

function stripMobileShortcutsIn(root: ParentNode | null | undefined): void {
  if (!root || !isMobileTouchUi()) return;
  const buttons = root.querySelectorAll<HTMLElement>('button, .panel-header > span');
  for (const btn of buttons) {
    stripShortcutTokensFromNode(btn);
  }
}

export class HudController {
  private shellEl = document.getElementById('app')!;
  private topBarEl = document.getElementById('top-bar')!;
  private sidePanelEl = document.getElementById('side-panel')!;
  private overlayEl = document.getElementById('viewport-overlay')!;
  private logEl = document.getElementById('event-log')!;
  private actionBarEl = document.getElementById('action-bar')!;
  private dialogEl = document.getElementById('sheet-dialog') as HTMLDialogElement;
  private dialogueEl = document.getElementById('dialogue-dialog') as HTMLDialogElement;
  private serviceEl = document.getElementById('service-dialog') as HTMLDialogElement;
  private levelUpEl = document.getElementById('levelup-dialog') as HTMLDialogElement;
  private lootEl = document.getElementById('loot-dialog') as HTMLDialogElement;
  private chronicleEl = document.getElementById('chronicle-dialog') as HTMLDialogElement;
  private questsEl = document.getElementById('quests-dialog') as HTMLDialogElement;
  private codexEl = document.getElementById('codex-dialog') as HTMLDialogElement;
  private mobileMenuEl = document.getElementById('mobile-menu-dialog') as HTMLDialogElement;
  private minimapToggleEl = document.getElementById('minimap-toggle-btn') as HTMLButtonElement | null;
  private owZoomControlsEl = document.getElementById('overworld-zoom-controls') as HTMLElement | null;
  private mobileDrawerBackdropEl = document.getElementById('mobile-drawer-backdrop') as HTMLElement | null;
  private mobileLogToggleEl = document.getElementById('mobile-log-toggle') as HTMLButtonElement | null;
  private mobileDrawerOpen = false;
  private mobileLogExpanded = false;
  private mobileSheetPane: 'hero' | 'pack' = 'hero';
  private mobileServicePane: 'main' | 'side' = 'main';
  private codexTab: 'bestiary' | 'lore' | 'atlas' = 'bestiary';
  private codexBestiaryFilter: 'all' | 'mastered' | 'undead' | 'boss' = 'all';
  private codexLoreFilter: 'all' | 'note' | 'vault' | 'library' | 'landmark' | 'monolith' = 'all';
  private questStatusFilter: 'overview' | 'ready' | 'active' | 'leads' | 'done' | null = null;
  private questLocationFilter: string = 'all';
  private questShowLocked = false;
  private strongholdTab: 'domain' | 'wings' | 'forge' | 'research' = 'domain';
  private strongholdHeroId: string | null = null;
  private townOverviewTab: 'square' | 'civic' = 'square';

  private townView: TownPanelView = { kind: 'overview' };
  private selectedOutfitterHeroId: string | null = null;
  private selectedScribeCasterId: string | null = null;
  private sheetHeroId: string | null = null;
  private sheetHeroTab: 'gear' | 'stats' | 'spells' | 'origin' = 'gear';
  private sheetPackFilter: 'all' | 'gear' | 'potions' | 'scrolls' | 'relics' | 'supplies' = 'all';
  private sheetShowAllMastery = false;
  private editingBioMemberId: string | null = null;
  private sheetNotice: { text: string; tone: 'good' | 'warn' | 'magic' } | null = null;
  private activeLootInfo: LootAcquiredInfo | null = null;
  private activeLockInfo: LockInteractionInfo | null = null;
  private activeOddityInfo: OddityInteractionInfo | null = null;
  private pendingLevelUp: {
    report: LevelUpReport;
    selectedWeaponKey: string | 'save';
    selectedSlotSpells: Record<number, SpellId>;
    showAllWeapons: boolean;
  } | null = null;
  private sleepTimer: number | null = null;
  private bossBannerTimer: number | null = null;
  private tipTimer: number | null = null;
  private dmBannerTimer: number | null = null;
  private manualTab: 'controls' | 'combat' | 'survival' | 'classes' = 'controls';
  private selectedPinIcon: MapPinIcon = 'danger';

  constructor(
    private controller: GameController,
    private onTownViewChange?: (view: TownPanelView) => void,
    private onToggleCrt?: () => boolean,
    private isCrtEnabled?: () => boolean,
    private onToggleShaderFx?: () => boolean,
    private isShaderFxEnabled?: () => boolean,
    private onOpenTitleScreen?: () => void,
    private onOpenFeedback?: () => void,
    private onToggleMinimap?: () => boolean,
    private isMinimapEnabled?: () => boolean,
    private onZoomOverworld?: (factor: number) => void,
    private onCenterOverworld?: () => void,
    private onToggleOverworldAtlas?: () => void
  ) {
    this.controller.onSleepTransition = (info) => this.playSleepTransition(info);
    this.controller.onBossDefeated = (info) => this.playBossDefeatBanner(info);
    this.controller.onLootAcquired = (info) => this.showLootModal(info);
    this.controller.onDiscoveryModal = (info) => this.showDiscoveryModal(info);
    this.controller.onLockInteraction = (info) => this.openLockActionDialog(info);
    this.controller.onStairRetreatConfirm = (preview) => this.openStairRetreatConfirmDialog(preview);
    this.controller.onOddityInteraction = (info) => this.openOddityActionDialog(info);
    this.controller.onRoomNarration = (narr) => this.showRoomNarration(narr);
    this.controller.onTacticalTip = (tip) => this.showTacticalTipToast(tip);
    this.controller.onOpenCartManifest = () => this.openCartDialog();
    this.mobileDrawerBackdropEl?.addEventListener('click', () => this.toggleMobileDrawer(false));
    this.levelUpEl.addEventListener('close', () => {
      if (this.pendingLevelUp) {
        this.finalizeLevelUpDialog();
      }
    });
    this.lootEl.addEventListener('close', () => {
      if (!this.lootEl.open) {
        this.activeLockInfo = null;
        this.activeOddityInfo = null;
        delete this.lootEl.dataset.mode;
      }
    });
    this.mobileMenuEl?.addEventListener('input', (ev) => {
      const slider = (ev.target as HTMLElement | null)?.closest<HTMLInputElement>('[data-audio-slider]');
      if (!slider) return;
      const kind = slider.dataset.audioSlider;
      const pct = Math.max(0, Math.min(100, Number(slider.value) || 0));
      const vol = pct / 100;
      if (kind === 'bgm') {
        music.setVolume(vol);
        if (!music.muted) {
          music.syncToGameState(this.controller.state);
        }
      } else if (kind === 'sfx') {
        sfx.setVolume(vol);
      }
      const pctEl = this.mobileMenuEl.querySelector<HTMLElement>(`[data-audio-pct="${kind}"]`);
      if (pctEl) pctEl.textContent = `${pct}%`;
      const toggleBtn = this.mobileMenuEl.querySelector<HTMLButtonElement>(
        kind === 'bgm' ? '[data-action="toggle-bgm"]' : '[data-action="toggle-sfx"]'
      );
      if (toggleBtn) {
        const isMuted = kind === 'bgm' ? music.muted : sfx.muted;
        toggleBtn.classList.toggle('active', !isMuted);
        toggleBtn.textContent =
          kind === 'bgm' ? `🎵 Music: ${isMuted ? 'OFF' : 'ON'}` : `🔊 SFX: ${isMuted ? 'OFF' : 'ON'}`;
      }
      this.renderTopBar();
    });
    this.mobileMenuEl?.addEventListener('change', (ev) => {
      const slider = (ev.target as HTMLElement | null)?.closest<HTMLInputElement>('[data-audio-slider="sfx"]');
      if (slider && !sfx.muted && sfx.volume > 0) {
        sfx.play('chest');
      }
    });
    this.bindDelegatedEvents();

    // Automatically strip keyboard shortcut tags ([E], [J], [Esc], [1], etc.) from modal buttons on mobile/touch
    const observedDialogs = [
      this.dialogEl,
      this.dialogueEl,
      this.serviceEl,
      this.levelUpEl,
      this.lootEl,
      this.chronicleEl,
      this.questsEl,
      this.codexEl,
      this.mobileMenuEl,
    ];
    if (typeof MutationObserver !== 'undefined') {
      const dialogObs = new MutationObserver((mutations) => {
        if (!isMobileTouchUi()) return;
        for (const m of mutations) {
          stripMobileShortcutsIn(m.target as ParentNode);
        }
      });
      for (const dlg of observedDialogs) {
        if (dlg) dialogObs.observe(dlg, { childList: true });
      }
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(max-width: 860px)');
      mq.addEventListener?.('change', () => this.render());
    }

    // Allow tapping the dark backdrop outside info/menu modals to dismiss them cleanly on mobile!
    const backdropDismissDialogs = [
      this.dialogEl,
      this.serviceEl,
      this.chronicleEl,
      this.questsEl,
      this.codexEl,
      this.mobileMenuEl,
    ];
    for (const dlg of backdropDismissDialogs) {
      dlg?.addEventListener('click', (ev) => {
        if (ev.target === dlg && dlg.open) {
          if (dlg === this.serviceEl) {
            this.controller.closeServiceDialog();
          } else {
            dlg.close();
          }
        }
      });
    }
  }

  public dismissDmBanner(): void {
    document.getElementById('dm-narration-banner')?.remove();
    if (this.dmBannerTimer !== null) {
      window.clearTimeout(this.dmBannerTimer);
      this.dmBannerTimer = null;
    }
  }

  public showRoomNarration(narr: RoomNarration, forceBanner = false): void {
    // Hybrid Option C: Major Set-Pieces / Boss Sanctums / Iconic Floor Entries pop a dramatic Gold-Box DM Modal!
    if (narr.major && !forceBanner) {
      this.dismissDmBanner();
      this.showDiscoveryModal({
        icon: narr.icon,
        eyebrow: narr.eyebrow,
        title: narr.title,
        body: narr.text,
        effects: [],
        tone: 'gold',
      });
      return;
    }

    // Regular chambers: non-blocking TSR Parchment Boxed-Text Banner at top-center of viewport!
    this.dismissDmBanner();
    const viewportArea = this.overlayEl.parentElement ?? document.body;
    const el = document.createElement('aside');
    el.id = 'dm-narration-banner';
    el.className = 'dm-narration-banner';
    el.setAttribute('aria-label', 'Dungeon Master Description');
    el.innerHTML = `
      <div class="dm-narration-head">
        <span class="dm-narration-eyebrow">${narr.icon} ${esc(narr.eyebrow)}</span>
        <button type="button" class="btn btn-sm" style="padding:1px 6px;" data-action="dismiss-dm-banner" title="Dismiss description">✕</button>
      </div>
      <div class="dm-narration-title">${esc(narr.title)}</div>
      <p class="dm-narration-body">“${esc(narr.text)}”</p>
    `;
    viewportArea.appendChild(el);
    this.dmBannerTimer = window.setTimeout(() => {
      el.remove();
      this.dmBannerTimer = null;
    }, 14000);
  }

  private showTacticalTipToast(tip: OnboardingTipDef): void {
    const existing = document.getElementById('onboarding-tip-toast');
    if (existing) existing.remove();
    if (this.tipTimer !== null) {
      window.clearTimeout(this.tipTimer);
      this.tipTimer = null;
    }
    const toast = document.createElement('div');
    toast.id = 'onboarding-tip-toast';
    toast.style.cssText =
      'position:fixed;right:18px;bottom:84px;z-index:85;max-width:360px;background:rgba(15,23,38,0.96);border:2px solid #62e5ff;box-shadow:0 6px 24px rgba(0,0,0,0.65);padding:10px 12px;color:#e8f2ff;font-size:12px;line-height:1.45;';
    toast.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <strong style="color:#ffd859;font-size:12.5px;">${esc(tip.title)}</strong>
        <button type="button" class="btn btn-sm" style="padding:1px 6px;" data-action="dismiss-tip">✕</button>
      </div>
      <div>${esc(tip.body)}</div>
      <div style="margin-top:5px;text-align:right;"><button type="button" class="btn btn-sm" data-action="open-manual">📖 Open Field Manual [?]</button></div>
    `;
    document.body.appendChild(toast);
    this.tipTimer = window.setTimeout(() => {
      toast.remove();
      this.tipTimer = null;
    }, 13000);
  }

  public openFieldManual(tab: 'controls' | 'combat' | 'survival' | 'classes' = this.manualTab): void {
    this.manualTab = tab;
    const tabs: Array<{ id: 'controls' | 'combat' | 'survival' | 'classes'; label: string }> = [
      { id: 'controls', label: '⌨️ Controls' },
      { id: 'combat', label: '⚔️ Combat & Tactics' },
      { id: 'survival', label: '🔥 Survival & Gold=XP' },
      { id: 'classes', label: '🛡️ Classes & Roles' },
    ];
    const tabBtns = tabs
      .map(
        (t) =>
          `<button type="button" class="btn btn-sm ${tab === t.id ? 'btn-gold active' : ''}" data-action="manual-tab" data-tab="${t.id}">${t.label}</button>`
      )
      .join('');

    let body = '';
    if (tab === 'controls') {
      body = `
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Movement &amp; Exploration</span><span class="town-row-sub"><strong>WASD / Arrow Keys</strong> or <strong>Click any tile</strong> to walk in Town, Dungeons, or the Overworld Hex Atlas.</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Key Dungeon Actions</span><span class="town-row-sub"><strong>[E]</strong> Interact / Open Chest / Use Stairs · <strong>[F]</strong> Search for Secret Doors &amp; Traps · <strong>[L]</strong> Listen &amp; Peek at Doors · <strong>[O]</strong> Close Door · <strong>[K]</strong> Spike Door · <strong>[C]</strong> Make Camp · <strong>[I]</strong> Party &amp; Pack.</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Combat Hotkeys</span><span class="town-row-sub">Click adjacent foes to Melee, click distant foes with Bows/Spells, click <strong>[Space]</strong> to End a Hero’s Turn, or click <strong>[R]</strong> to Retreat toward the Stairs!</span></div></div>`;
    } else if (tab === 'combat') {
      body = `
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Ascending AC &amp; Attack Rolls</span><span class="town-row-sub">Roll <strong>1d20 + ATK</strong> vs target’s <strong>AC</strong> (higher AC is harder to hit!). Hover over any enemy in combat to preview your exact Hit % and bonuses.</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Flanking, Backstab &amp; Charge</span><span class="town-row-sub"><strong>+1 ATK</strong> per extra ally adjacent to the same foe · <strong>+2 ATK</strong> attacking from behind · <strong>Charge</strong> (straight line, 2+ tiles): +2 ATK &amp; +2 DMG (-2 AC for 1 round).</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Cleave, Taunt &amp; Shield Splinter</span><span class="town-row-sub">Sharp weapons <strong>Cleave</strong> leftover damage onto adjacent foes on a kill! Fighters/Dwarves/Elves can <strong>Taunt</strong> foes off squishy casters. Carrying a <strong>Shield</strong> automatically shatters to cancel a lethal killing blow!</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Monster Morale &amp; Surrender</span><span class="town-row-sub">Outnumbered or leaderless foes check <strong>2d6 Morale</strong> — they may flee for the exit or <strong>Surrender</strong> when surrounded (granting full XP!).</span></div></div>`;
    } else if (tab === 'survival') {
      body = `
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">1981 B/X Core Rule: Gold = XP</span><span class="town-row-sub">Every <strong>1 GP</strong> carried safely back to Town converts into <strong>1 XP</strong> split among living heroes! Retreat early while your haul is heavy — greed kills delvers.</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Encumbrance (cn) &amp; The Bank</span><span class="town-row-sub">10 coins = 10 cn weight! Deposit spare gold at the <strong>Town Bank</strong> (0 weight + interest) so heavy purses don’t slow your combat speed (MV). Hire a <strong>Porter (+800 cn)</strong> for big hauls!</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Torches &amp; Infravision</span><span class="town-row-sub">Each Torch lasts 60 turns. Pitch darkness inflicts <strong>-4 ATK &amp; -2 AC</strong> (Dwarves &amp; Elves see thermal blue/red Infravision, but undead stay invisible to heat!).</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">Unidentified Magic &amp; Spellbooks</span><span class="town-row-sub">Have the <strong>Chapel Sage</strong> identify mystery relics before equipping or selling. Magic-Users learn new spells by copying looted <strong>Scrolls</strong>, raiding <strong>Dungeon Libraries</strong>, or visiting <strong>Mage’s Towers</strong>!</span></div></div>`;
    } else {
      body = `
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">⚔️ Fighter &amp; 🪓 Dwarf</span><span class="town-row-sub">Frontline tanks (high HP, Plate + Shield, Taunt). Dwarves sense stonework traps and never get lost in hills/mountains!</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">☀️ Cleric</span><span class="town-row-sub">Armored healer &amp; Undead-Turner! Memorizes Cure Light Wounds from Level 2+ and turns Skeletons, Ghouls &amp; Wights with 2d6 Turn Undead.</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">🔮 Magic-User &amp; 🌿 Elf</span><span class="town-row-sub">Fragile arcane masters! <strong>Sleep</strong> ends tough Level 1 fights instantly; Fireball &amp; Haste dominate deeper floors. Elves combine Fighter steel + Arcane spells!</span></div></div>
        <div class="town-row"><div class="town-row-info"><span class="town-row-title">🗡️ Thief, 🏹 Halfling &amp; 🐺 Warhound</span><span class="town-row-sub">Put a <strong>Thief on Point</strong> (top of party order) for passive trap/secret-door detection, Lockpicking, and massive Backstabs! Hire a <strong>Warhound</strong> at the Tavern to halve camp ambushes.</span></div></div>`;
    }

    const forgiving = Boolean(this.controller.state.world.forgivingMode);
    this.chronicleEl.setAttribute('aria-label', 'Adventurer’s Field Manual');
    this.chronicleEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:640px;">
        <div class="panel-header">
          <span>📖 ADVENTURER’S FIELD MANUAL (1981 B/X QUICK GUIDE)</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Close [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:8px;max-block-size:74vh;overflow-y:auto;">
          <div class="town-row" style="background:#151d2e;border-color:${forgiving ? '#62e5ff' : '#d4b362'};padding:6px 9px;">
            <div class="town-row-info">
              <span class="town-row-title" style="font-size:12px;">Rules Mode: <strong style="color:${forgiving ? '#7ce2ff' : '#ffd859'};">${forgiving ? 'Learning Mode (Death’s Door)' : 'Classic 1981 B/X (Permadeath)'}</strong></span>
              <span class="town-row-sub">${forgiving ? 'Heroes at 0 HP fall Unconscious and survive if the party reaches Town alive.' : 'True 1981 B/X rules — 0 HP is permanent death (unless a Shield Splinters!).'}</span>
            </div>
            <button type="button" class="btn btn-sm" data-action="toggle-forgiving-mode">${forgiving ? 'Switch to Classic B/X' : 'Enable Learning Mode'}</button>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${tabBtns}</div>
          ${body}
        </div>
        <div class="lu-footer">
          <button type="button" class="btn btn-gold" data-action="close-chronicle">Got It — Back to Adventure</button>
        </div>
      </div>
    `;
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  public async openSaveManagerDialog(notice?: string, generatedCode?: string): Promise<void> {
    const slots = await saveStore.listSlots();
    const activeSlot = saveStore.getActiveSlot();
    const day = this.controller.state.world.day;
    const lastExportDay = saveStore.getLastExportDay();
    const daysSinceExport = day - lastExportDay;
    const desktopBridge = getDesktopBridge();
    const backupDue = !saveStore.isFileBacked && day >= 10 && daysSinceExport >= 10;

    const persistStatus = saveStore.isFileBacked
      ? '<span style="color:#69e38a;">📁 Local Disk Saves Active</span>'
      : saveStore.persistentGranted === true
        ? '<span style="color:#69e38a;">🛡️ Browser Persistent Storage Granted</span>'
        : '<span style="color:#7ce2ff;">💾 IndexedDB Multi-Slot Storage Active</span>';

    const slotRows = SAVE_SLOT_IDS.map((s) => {
      const info = slots[s];
      const isCurrent = s === activeSlot;
      if (!info) {
        return `
          <div class="town-row" style="background:#121825;">
            <div class="town-row-info">
              <span class="town-row-title">Slot ${s} — <span style="color:#8ea2bc;">Empty</span></span>
              <span class="town-row-sub">Start a new campaign from the Title Screen or save your current expedition here.</span>
            </div>
            <button type="button" class="btn btn-sm" data-action="sm-save-here" data-slot="${s}">Save Current Here</button>
          </div>`;
      }
      return `
        <div class="town-row" style="background:${isCurrent ? '#1b263b' : '#131b2b'};border-color:${isCurrent ? '#ffd859' : '#334663'};">
          <div class="town-row-info">
            <span class="town-row-title" style="color:${isCurrent ? '#ffd859' : '#e8eef7'};">
              Slot ${s}${isCurrent ? ' (ACTIVE)' : ''}: ${esc(info.locationLabel)}
              <span class="pill-badge">Day ${info.day}</span>
              <span class="pill-badge">${info.forgivingMode ? 'Learning' : 'Classic B/X'}</span>
            </span>
            <span class="town-row-sub">${esc(info.partySummary)} · <strong>${info.totalGp.toLocaleString()} GP</strong> · Dungeons ${info.bossesCleared}/${info.totalDungeons}</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            ${
              isCurrent
                ? `<button type="button" class="btn btn-sm" data-action="sm-snapshot-backup" title="Create a manual Safe-Town Rollback snapshot of Slot ${s}">🛡️ Snapshot</button>`
                : `<button type="button" class="btn btn-sm btn-gold" data-action="sm-load-slot" data-slot="${s}">Load Slot</button>`
            }
            ${
              info.hasBackup
                ? `<button type="button" class="btn btn-sm" data-action="sm-restore-backup" data-slot="${s}" title="Rollback Slot ${s} to its last Safe-Town Backup (Day ${info.backupDay ?? info.day})">↺ Rollback (Day ${info.backupDay ?? info.day})</button>`
                : ''
            }
          </div>
        </div>`;
    }).join('');

    this.chronicleEl.setAttribute('aria-label', 'Campaign Saves, Backups and Transfer Codes');
    this.chronicleEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:660px;">
        <div class="dialog-header">
          <span>💾 CAMPAIGN SAVES, BACKUPS &amp; TRANSFER CODES</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Close [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:10px;max-block-size:74vh;overflow-y:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;padding:6px 9px;background:#121927;border:1px solid #2e405b;">
            <div>${persistStatus} · Active: <strong style="color:#ffd859;">Slot ${activeSlot}</strong></div>
            <div style="color:#9aa7bd;">Auto-saves every turn + Safe-Town Rollback on Town arrival</div>
          </div>
          ${
            backupDue
              ? `<div class="title-notice" style="border-color:#ffd859;background:rgba(255,216,89,0.12);color:#ffe9a8;">
                  ✨ <strong>Backup Tip:</strong> It has been ${daysSinceExport} in-game days since your last file/code backup (Day ${day}). Download a <code>.json</code> backup or copy a Save Code below to keep your heroes safe across browsers!
                </div>`
              : ''
          }
          ${notice ? `<div class="title-notice">${esc(notice)}</div>` : ''}

          <div class="section-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span>1. ${saveStore.isFileBacked ? 'Local Disk' : 'IndexedDB'} Save Slots &amp; Safe-Town Rollback</span>
            ${desktopBridge ? '<button type="button" class="btn btn-sm" data-action="sm-open-saves-folder">📂 Open Saves Folder</button>' : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">${slotRows}</div>

          <div class="section-title">2. Portable File Backup (.JSON)</div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Export / Import Campaign File</span>
              <span class="town-row-sub">Downloads a timestamped <code>${esc(buildBackupFilename(this.controller.state, activeSlot))}</code> file, or restores any saved <code>.json</code> into Slot ${activeSlot}.</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-gold" data-action="export-save">⬇ Download .JSON</button>
              <button type="button" class="btn btn-sm" data-action="import-save">⬆ Import .JSON</button>
            </div>
          </div>

          <div class="section-title">3. Compressed Cross-Device Save Code (TD1:...)</div>
          <div style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:#121927;border:1px solid #2f425e;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:11.5px;color:#c7d7ee;">Copy a compact Save Code to move your party to another browser/computer, or paste one below:</span>
              <button type="button" class="btn btn-sm btn-gold" data-action="sm-copy-code">📋 Copy Save Code</button>
            </div>
            <textarea id="sm-save-code-box" class="title-textarea" rows="3" placeholder="Click 'Copy Save Code' to generate your TD1:... code, or paste a Save Code here to load into Slot ${activeSlot}...">${generatedCode ? esc(generatedCode) : ''}</textarea>
            <div style="display:flex;justify-content:flex-end;gap:6px;">
              <button type="button" class="btn btn-sm" data-action="sm-apply-code">Load Pasted Code into Slot ${activeSlot}</button>
            </div>
          </div>
        </div>
        <div class="lu-footer" style="justify-content:space-between;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn" data-action="open-title">🏠 Return to Title Screen</button>
            ${desktopBridge ? '<button type="button" class="btn btn-danger" data-action="desktop-quit">⏻ Exit Game</button>' : ''}
          </div>
          <button type="button" class="btn btn-gold" data-action="close-chronicle">Back to Game</button>
        </div>
      </div>
    `;
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  /**
   * Replaces a `<dialog>`'s innerHTML while preserving scroll positions inside every scrollable container
   * ONLY when the modal is already open (dismissing & reopening cleanly returns to scrollTop = 0).
   */
  private setDialogHtmlPreservingScroll(dlg: HTMLDialogElement, html: string): void {
    const wasOpen = dlg.open;
    const savedRootScroll = wasOpen ? dlg.scrollTop : 0;
    const scrollSelector =
      '.dialog-body, .modal-body, .service-main-pane, .service-side-pane, .sheet-pane-scroll, [style*="overflow-y:auto"], [style*="overflow-y: auto"]';
    const savedTops = wasOpen
      ? Array.from(dlg.querySelectorAll<HTMLElement>(scrollSelector)).map((n) => n.scrollTop)
      : [];

    dlg.innerHTML = html;

    if (wasOpen) {
      dlg.scrollTop = savedRootScroll;
      const newNodes = Array.from(dlg.querySelectorAll<HTMLElement>(scrollSelector));
      newNodes.forEach((n, idx) => {
        if (savedTops[idx] !== undefined) {
          n.scrollTop = savedTops[idx];
        }
      });
    } else {
      dlg.scrollTop = 0;
    }
  }

  public openMegadungeonAtlasDialog(): void {
    const state = this.controller.state;
    const dungeon = getCurrentDungeon(state);
    if (!dungeon) return;

    const surfaceFloor = dungeon.floors[0];
    const moundPortals = (surfaceFloor?.portals ?? []).filter((p) => p.kind === 'mound_entrance');
    const currentDepth =
      state.world.currentLocation.kind === 'dungeon' ? state.world.currentLocation.depth : 0;

    const sectorEntries = Object.entries(dungeon.floorLabels ?? {})
      .map(([dStr, label]) => {
        const depth = Number(dStr);
        const f = dungeon.floors[depth];
        const visited = Boolean(f);
        let exploredTiles = 0;
        let totalWalkable = 0;
        if (f) {
          for (let y = 0; y < f.height; y++) {
            for (let x = 0; x < f.width; x++) {
              if (f.tiles[y][x] !== 'void' && f.tiles[y][x] !== 'wall') {
                totalWalkable += 1;
                if (f.explored[y][x]) exploredTiles += 1;
              }
            }
          }
        }
        const pct = totalWalkable > 0 ? Math.round((exploredTiles / totalWalkable) * 100) : 0;
        const aliveCount = f ? f.monsters.filter((m) => m.alive).length : 0;
        return `
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">${depth === currentDepth ? '📍 ' : ''}${esc(label)}</span>
              <span class="town-row-sub">${visited ? `${pct}% charted · ${aliveCount} active foe(s)` : 'Unexplored — discover via surface mounds or horizontal passages'}</span>
            </div>
            <span class="pill-badge ${depth === currentDepth ? 'gold' : visited ? 'magic' : ''}">${depth === currentDepth ? 'HERE' : visited ? `${pct}%` : 'UNCHARTED'}</span>
          </div>
        `;
      })
      .join('');

    const moundRows = moundPortals
      .map((p) => {
        const allFlagGated =
          p.destinations.length > 0 &&
          p.destinations.every((d) => Boolean(d.requiredFlag) && !this.controller.getWorldFlag(d.requiredFlag!));
        const st = allFlagGated ? 'choked' : (p.lockState ?? 'open');
        const badgeClass = st === 'open' ? 'gold' : st === 'sealed' || st === 'choked' ? '' : 'danger';
        return `
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">${esc(p.shortLabel ?? p.name)}</span>
              <span class="town-row-sub">${esc(p.name)}${p.lockNote && st !== 'open' ? ` — ${esc(p.lockNote)}` : ''}</span>
            </div>
            <span class="pill-badge ${badgeClass}">${st.toUpperCase()}</span>
          </div>
        `;
      })
      .join('');

    const turnAuraActive =
      Boolean(dungeon.turnUndeadPenalty) &&
      (!dungeon.turnUndeadClearFlag || !this.controller.getWorldFlag(dungeon.turnUndeadClearFlag));

    this.lootEl.dataset.mode = 'megadungeon_atlas';
    this.setDialogHtmlPreservingScroll(this.lootEl, `
      <div class="modal-head">
        <h3>🗺️ ${esc(dungeon.name)} — Megadungeon Atlas</h3>
        <button type="button" class="btn btn-sm" data-action="close-modal">Close</button>
      </div>
      <div class="modal-body">
        ${turnAuraActive ? `<div class="title-notice" style="border-color:#d882ff;color:#f2c8ff;">⚡ Dark Necromantic Aura Active: Cleric Turn Undead rolls suffer +${dungeon.turnUndeadPenalty} difficulty throughout this megadungeon until its source is destroyed.</div>` : ''}
        <div class="section-title">Horizontal Areas &amp; Crypts</div>
        ${sectorEntries || '<div class="town-row-sub">Explore further to chart areas.</div>'}
        ${moundRows ? `<div class="section-title" style="margin-top:12px;">Surface Entrances (${moundPortals.filter((p) => (p.lockState ?? 'open') === 'open').length}/${moundPortals.length} Open)</div>${moundRows}` : ''}
      </div>
    `);
    if (!this.lootEl.open) this.lootEl.showModal();
  }

  public openCartDialog(): void {
    const state = this.controller.state;
    const cart = state.cart;
    if (!cart) {
      this.controller.addLog('You do not own an Expedition Cart yet — buy a Mule Cart (150 GP) at any Town Stables!', 'warn');
      return;
    }
    const meta = CART_TIER_META[cart.tier];
    const cargo = computeCartCargoCn(cart);
    const accessible = this.controller.isCartAccessibleHere();
    const guard = this.controller.getCartGuard();
    const hirelings = state.party.filter((m) => m.alive && m.kind === 'hireling');
    const totalCartGp = cart.haulGp + cart.goldGp;
    const pct = Math.min(100, Math.round((cargo.loadCn / cargo.capacityCn) * 100));

    const raidRiskHtml = guard
      ? `<span style="color:#69e38a;">🛡️ GUARDED by ${esc(guard.name)} (${esc(getRoleLabel(guard))}) — 0% Raid Risk while delving!</span>`
      : meta.lockboxProtection
        ? `<span style="color:#ffd859;">🔒 Ironbound Lockbox (Low 5% raid risk unguarded — assign a Hireling/Warhound for 0% risk!)</span>`
        : `<span style="color:#ff8e5c;">⚠️ UNGUARDED (18% bandit raid risk per 20 underground turns if loaded — assign a Hireling/Warhound!)</span>`;

    const guardBtns = `
      <button type="button" class="btn btn-sm ${!guard ? 'btn-gold active' : ''}" data-action="cart-set-guard" data-member-id="">None (Bring Everyone)</button>
      ${hirelings
        .map(
          (h) =>
            `<button type="button" class="btn btn-sm ${guard?.id === h.id ? 'btn-gold active' : ''}" data-action="cart-set-guard" data-member-id="${h.id}">🛡️ ${esc(h.name)} (${esc(getRoleShortLabel(h))})</button>`
        )
        .join('')}
    `;

    const supplyDefs: Array<{
      key: 'torches' | 'rations' | 'oilFlasks' | 'ironSpikes';
      label: string;
      wt: number;
    }> = [
      { key: 'torches', label: '🔥 Torches', wt: 30 },
      { key: 'rations', label: '🍖 Iron Rations', wt: 5 },
      { key: 'oilFlasks', label: '🫙 Oil Flasks', wt: 10 },
      { key: 'ironSpikes', label: '📌 Iron Spikes', wt: 5 },
    ];

    const supplyRows = supplyDefs
      .map((sd) => {
        const partyHave = state.supplies[sd.key] ?? 0;
        const cartHave = cart.supplies[sd.key] ?? 0;
        return `
          <div class="town-row" style="padding:5px 8px;">
            <div class="town-row-info">
              <span class="town-row-title" style="font-size:11.5px;">${sd.label} <span style="color:#9aa7bd;">(${sd.wt} cn ea)</span></span>
              <span class="town-row-sub">Party: <strong>${partyHave}</strong> · In Cart: <strong style="color:#ffd859;">${cartHave}</strong></span>
            </div>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn btn-sm" data-action="cart-supply" data-kind="${sd.key}" data-delta="1" ${!accessible || partyHave <= 0 ? 'disabled' : ''}>Stash &rarr;</button>
              <button type="button" class="btn btn-sm btn-gold" data-action="cart-supply" data-kind="${sd.key}" data-delta="-1" ${!accessible || cartHave <= 0 ? 'disabled' : ''}>&larr; Take</button>
            </div>
          </div>`;
      })
      .join('');

    const groupedPack = groupIdenticalConsumables(state.pack);
    const packRows =
      groupedPack.length > 0
        ? groupedPack
            .map((grp) => {
              const it = grp.rep;
              const qtyBadge = grp.count > 1 ? ` <span class="pill-badge">×${grp.count}</span>` : '';
              const displayName = it.identified
                ? `${esc(it.name)}${qtyBadge}`
                : `${esc(it.unidentifiedName ?? 'Mysterious Relic')}${qtyBadge} <span class="pill-badge magic">UNIDENTIFIED</span>`;
              const valueStr = it.identified
                ? grp.count > 1
                  ? `${it.valueGp} GP ea`
                  : `${it.valueGp} GP`
                : 'Unidentified';
              const wtStr = grp.count > 1 ? `${grp.totalWeightCn} cn (${it.weightCn} ea)` : `${it.weightCn} cn`;
              return `
                <div class="town-row" style="padding:4px 7px;">
                  <div class="town-row-info">
                    <span class="town-row-title" style="font-size:11px;">${displayName}</span>
                    <span class="town-row-sub">${wtStr} · ${valueStr}</span>
                  </div>
                  <div class="order-btns">
                    <button type="button" class="btn btn-sm" data-action="cart-item-in" data-item-id="${it.id}" ${!accessible ? 'disabled' : ''}>Stash &rarr;</button>
                    ${grp.count > 1 ? `<button type="button" class="btn btn-sm btn-gold" data-action="cart-items-in-batch" data-item-ids="${esc(grp.idsAttr)}" ${!accessible ? 'disabled' : ''}>All (${grp.count})</button>` : ''}
                  </div>
                </div>`;
            })
            .join('')
        : '<div style="font-size:11px;color:#8ea2bc;padding:6px;">Party pack is empty.</div>';

    const groupedCart = groupIdenticalConsumables(cart.items);
    const cartItemRows =
      groupedCart.length > 0
        ? groupedCart
            .map((grp) => {
              const it = grp.rep;
              const qtyBadge = grp.count > 1 ? ` <span class="pill-badge">×${grp.count}</span>` : '';
              const displayName = it.identified
                ? `${esc(it.name)}${qtyBadge}`
                : `${esc(it.unidentifiedName ?? 'Mysterious Relic')}${qtyBadge} <span class="pill-badge magic">UNIDENTIFIED</span>`;
              const valueStr = it.identified
                ? grp.count > 1
                  ? `${it.valueGp} GP ea`
                  : `${it.valueGp} GP`
                : 'Unidentified';
              const wtStr = grp.count > 1 ? `${grp.totalWeightCn} cn (${it.weightCn} ea)` : `${it.weightCn} cn`;
              return `
                <div class="town-row" style="padding:4px 7px;border-color:#5b4b25;">
                  <div class="town-row-info">
                    <span class="town-row-title" style="font-size:11px;color:#ffd859;">${displayName}</span>
                    <span class="town-row-sub">${wtStr} · ${valueStr}</span>
                  </div>
                  <div class="order-btns">
                    <button type="button" class="btn btn-sm btn-gold" data-action="cart-item-out" data-item-id="${it.id}" ${!accessible ? 'disabled' : ''}>&larr; Take</button>
                    ${grp.count > 1 ? `<button type="button" class="btn btn-sm" data-action="cart-items-out-batch" data-item-ids="${esc(grp.idsAttr)}" ${!accessible ? 'disabled' : ''}>All (${grp.count})</button>` : ''}
                  </div>
                </div>`;
            })
            .join('')
        : '<div style="font-size:11px;color:#8ea2bc;padding:6px;">No items stashed in cart bed.</div>';

    this.chronicleEl.setAttribute('aria-label', `${meta.name} Cargo Manifest`);
    this.setDialogHtmlPreservingScroll(this.chronicleEl, `
      <div class="dialog-shell" style="max-inline-size:690px;">
        <div class="dialog-header">
          <span>🛒 ${esc(meta.name.toUpperCase())} — CARGO MANIFEST</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Close [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:10px;max-block-size:74vh;overflow-y:auto;">
          <div style="padding:8px 10px;background:#131b2b;border:1px solid #c99a3b;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;">
              <span>Cargo Load: <strong style="color:#ffd859;">${cargo.loadCn.toLocaleString()} / ${cargo.capacityCn.toLocaleString()} cn (${pct}%)</strong></span>
              <span>Reserve Rack: <strong style="color:#7ce2ff;">${cargo.supplyUnits} / ${cargo.maxSupplyUnits}</strong> · ${cart.attached ? 'Hitched to Party' : `Parked at (${cart.parkedHex?.q ?? '?'},${cart.parkedHex?.r ?? '?'})`}</span>
            </div>
            <div style="block-size:7px;background:#0a0e16;border:1px solid #3d4b66;">
              <div style="inline-size:${pct}%;block-size:100%;background:${pct > 85 ? '#ff8e3c' : '#ffd859'};"></div>
            </div>
            <div style="font-size:11.5px;">${raidRiskHtml}</div>
          </div>

          ${
            !accessible
              ? `<div class="title-notice" style="border-color:#ff8e3c;color:#ffd0a6;">Your ${esc(meta.shortName)} is not currently beside you — step back to the Floor 0 Staging Clearing, march to its parked hex, or summon it from any Town Stables!</div>`
              : ''
          }

          <div class="town-row" style="border-color:#ffd859;background:#1d1a10;">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#ffd859;">Treasure Chest Hold: ${totalCartGp.toLocaleString()} GP (${cart.haulGp.toLocaleString()} Haul GP → 1:1 XP in Town!)</span>
              <span class="town-row-sub">Party currently carrying <strong>${state.carriedGp.toLocaleString()} Haul GP</strong>${state.world.currentLocation.kind !== 'town' ? ` + <strong>${state.treasuryGp.toLocaleString()} Purse GP</strong>` : ''}. Offloading coins drops your combat encumbrance immediately!</span>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-gold" data-action="cart-stash-gp" ${!accessible || (state.carriedGp <= 0 && (state.world.currentLocation.kind === 'town' || state.treasuryGp <= 0)) ? 'disabled' : ''}>⬇ Stash All GP</button>
              <button type="button" class="btn btn-sm" data-action="cart-retrieve-gp" ${!accessible || totalCartGp <= 0 ? 'disabled' : ''}>⬆ Take GP</button>
            </div>
          </div>

          <div class="section-title">Cart Guard (Stays Outside on Watch While You Delve Underground)</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${hirelings.length > 0 ? guardBtns : '<span style="font-size:11px;color:#9aa7bd;">Hire a Man-at-Arms, Porter, Torchbearer, or Trained Warhound at any Tavern to guard your parked cart!</span>'}
          </div>

          <div class="section-title">Reserve Supplies Rack (${cargo.supplyUnits}/${cargo.maxSupplyUnits} units)</div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">${supplyRows}</div>

          <div class="section-title">Bulky Gear &amp; Treasure Transfers</div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
            <div>
              <div style="font-size:11px;color:#9ec2e6;margin-bottom:4px;font-weight:700;">Party Pack (${state.pack.length})</div>
              <div style="display:flex;flex-direction:column;gap:4px;max-block-size:160px;overflow-y:auto;">${packRows}</div>
            </div>
            <div>
              <div style="font-size:11px;color:#ffd859;margin-bottom:4px;font-weight:700;">In ${esc(meta.shortName)} (${cart.items.length})</div>
              <div style="display:flex;flex-direction:column;gap:4px;max-block-size:160px;overflow-y:auto;">${cartItemRows}</div>
            </div>
          </div>
        </div>
        <div class="lu-footer">
          <button type="button" class="btn btn-gold" data-action="close-chronicle">Done</button>
        </div>
      </div>
    `);
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  public playSleepTransition(info: SleepTransitionInfo): void {
    const prev = document.getElementById('sleep-transition') as HTMLDialogElement | null;
    if (prev) {
      if (prev.open) prev.close();
      prev.remove();
    }
    if (this.sleepTimer !== null) {
      window.clearTimeout(this.sleepTimer);
      this.sleepTimer = null;
    }

    const el = document.createElement('dialog');
    el.id = 'sleep-transition';
    el.className = 'sleep-transition';
    el.setAttribute('aria-label', `Dawn of ${info.dateLabel}`);
    const festHtml = info.festivalName
      ? `<div class="sleep-festival">${info.festivalIcon ?? '★'} ${esc(info.festivalName.toUpperCase())} BEGINS!</div>`
      : '';
    el.innerHTML = `
      <div class="sleep-sky">
        <div class="sleep-stars"></div>
        <div class="sleep-moon">☾</div>
        <div class="sleep-sun"></div>
        <div class="sleep-horizon"></div>
      </div>
      <div class="sleep-card">
        <div class="sleep-kicker">${esc(info.kicker ?? `☾ RESTING AT ${info.locationName.toUpperCase()}…`)}</div>
        <div class="sleep-dawn-title">☀ DAWN OF ${esc(info.dateLabel.toUpperCase())}</div>
        <div class="sleep-season">${info.seasonIcon} ${esc(info.seasonLabel)}</div>
        ${festHtml}
        <div class="sleep-summary">${esc(info.summary)}</div>
        <div class="sleep-hint">Click anywhere to skip</div>
      </div>
    `;

    const dismiss = () => {
      if (this.sleepTimer !== null) {
        window.clearTimeout(this.sleepTimer);
        this.sleepTimer = null;
      }
      if (el.open) el.close();
      el.remove();
    };
    el.addEventListener('click', dismiss, { once: true });
    el.addEventListener('cancel', (ev) => {
      ev.preventDefault();
      dismiss();
    });
    document.body.appendChild(el);
    el.showModal();
    this.sleepTimer = window.setTimeout(dismiss, 2300);
  }

  public playBossDefeatBanner(info: BossDefeatBannerInfo): void {
    document.getElementById('boss-defeat-banner')?.remove();
    if (this.bossBannerTimer !== null) {
      window.clearTimeout(this.bossBannerTimer);
      this.bossBannerTimer = null;
    }

    const kicker = info.subdued
      ? '✦ BOSS CAPTURED ALIVE ✦'
      : info.isDungeonLord
        ? '★ DUNGEON LORD VANQUISHED ★'
        : '☠ BOSS VANQUISHED ☠';
    const metaParts = [`+${info.xp} XP`];
    if (info.subtitle) metaParts.push(info.subtitle);

    const el = document.createElement('div');
    el.id = 'boss-defeat-banner';
    el.className = `boss-defeat-banner theme-${info.theme}${info.isDungeonLord ? ' is-lord' : ''}`;
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = `
      <div class="boss-banner-rule"></div>
      <div class="boss-banner-kicker">${kicker}</div>
      <div class="boss-banner-name">${esc(info.name.toUpperCase())}</div>
      <div class="boss-banner-meta">${esc(metaParts.join(' · '))}</div>
      <div class="boss-banner-rule"></div>
    `;

    const host = this.overlayEl.parentElement ?? document.body;
    host.appendChild(el);
    this.bossBannerTimer = window.setTimeout(() => {
      el.remove();
      this.bossBannerTimer = null;
    }, 2850);
  }

  public setTownView(view: TownPanelView): void {
    this.townView = view;
    this.onTownViewChange?.(view);
    this.render();
  }

  public getTownView(): TownPanelView {
    return this.townView;
  }

  public openCharacterSheet(memberId?: string): void {
    this.controller.setWorldFlag('onboarding_opened_sheet', true);
    const living = this.controller.getLivingParty();
    this.sheetHeroId = memberId ?? this.sheetHeroId ?? living[0]?.id ?? null;
    this.sheetNotice = null;
    this.renderSheetDialog();
    if (!this.dialogEl.open) {
      this.dialogEl.showModal();
    }
  }

  public render(): void {
    const state = this.controller.state;
    const locKind = state.world.currentLocation.kind;
    const isTown = locKind === 'town';
    const isOverworld = locKind === 'overworld';
    this.shellEl.classList.toggle('mode-town', isTown || isOverworld);
    if (isTown || isOverworld || (state.world.currentLocation.kind === 'dungeon' && state.world.currentLocation.depth === 0)) {
      this.dismissDmBanner();
    }

    this.renderTopBar();
    this.renderViewportOverlay();
    this.renderMinimapToggleButton();
    this.renderLog();

    this.actionBarEl.classList.remove('overworld-grid');
    if (isTown) {
      this.renderTownSidebar();
      this.renderTownActionHints();
    } else if (isOverworld) {
      this.renderOverworldSidebar();
      this.renderOverworldActionBar();
    } else {
      this.renderDungeonSidebar();
      this.renderDungeonActionBar();
    }

    if (this.dialogEl.open) {
      this.renderSheetDialog();
    }
    this.renderDialogueDialog();
    this.renderServiceDialog();

    if (isMobileTouchUi()) {
      stripMobileShortcutsIn(this.topBarEl);
      stripMobileShortcutsIn(this.actionBarEl);
      stripMobileShortcutsIn(this.sidePanelEl);
      stripMobileShortcutsIn(this.overlayEl);
    }
  }

  private openLevelUpDialog(report: LevelUpReport): void {
    const member = this.controller.state.party.find((m) => m.id === report.memberId);
    if (!member || !member.heroClass) return;

    const primaryKey = getMasteryWeaponKey(member.weaponId);
    const primaryRank = getMasteryBonuses(member, primaryKey).rank;
    let defaultWeapon: string | 'save' = primaryRank < 3 ? primaryKey : 'save';
    if (defaultWeapon === 'save') {
      const alt = Object.values(WEAPONS).find(
        (w) =>
          w.id !== 'silver_dagger' &&
          w.id !== 'silver_mace' &&
          w.allowedClasses.includes(member.heroClass!) &&
          getMasteryBonuses(member, w.id).rank < 3
      );
      if (alt) defaultWeapon = getMasteryWeaponKey(alt.id);
    }

    const selectedSlotSpells: Record<number, SpellId> = {};
    for (const slot of report.newSlots) {
      if (slot.school === 'arcane') {
        // Strict B/X Spell-Hunter: Arcane casters can ONLY prepare spells already inscribed in their Spellbook!
        const knownEligible = member.spellbook
          .filter((sp) => (SPELLS[sp]?.level ?? 99) <= slot.spellLevel)
          .sort((a, b) => (SPELLS[b]?.level ?? 1) - (SPELLS[a]?.level ?? 1));
        const preferred =
          knownEligible.find((sp) => !member.spellsMemorized.includes(sp)) ??
          knownEligible[0] ??
          member.spellbook[0] ??
          'magic-missile';
        selectedSlotSpells[slot.slotIndex] = preferred;
      } else {
        const pool = DIVINE_SPELLS.filter((sp) => SPELLS[sp].level <= slot.spellLevel);
        const preferred =
          pool.find((sp) => SPELLS[sp].level === slot.spellLevel && !member.spellsMemorized.includes(sp)) ??
          pool.find((sp) => SPELLS[sp].level === slot.spellLevel) ??
          pool[0] ??
          'cure-light-wounds';
        selectedSlotSpells[slot.slotIndex] = preferred;
      }
    }

    this.pendingLevelUp = {
      report,
      selectedWeaponKey: defaultWeapon,
      selectedSlotSpells,
      showAllWeapons: false,
    };

    if (this.dialogEl.open) this.dialogEl.close();
    this.renderLevelUpDialog();
    if (!this.levelUpEl.open) {
      this.levelUpEl.showModal();
    }
  }

  private renderLevelUpDialog(): void {
    const pending = this.pendingLevelUp;
    if (!pending) return;
    const { report } = pending;
    const member = this.controller.state.party.find((m) => m.id === report.memberId);
    if (!member || !member.heroClass) return;

    const meta = CLASS_META[report.heroClass];
    const atlas = getSpriteAtlas();
    const portrait = atlas.canvases[report.heroClass]?.toDataURL() ?? atlas.canvases.fighter.toDataURL();
    const conStr = report.conMod === 0 ? '' : report.conMod > 0 ? ` + ${report.conMod} CON` : ` - ${Math.abs(report.conMod)} CON`;

    const atkImproved = report.newAtk > report.oldAtk;
    const savesHtml = report.saveDiffs
      .map((s) => {
        const imp = s.newVal < s.oldVal;
        return `
          <div class="lu-save-box ${imp ? 'improved' : ''}">
            <div class="lu-save-label">${esc(s.label)}</div>
            <div class="lu-save-val">${imp ? `<span class="lu-old">${s.oldVal}</span> &rarr; <span class="lu-new">${s.newVal}+</span>` : `${s.newVal}+`}</div>
          </div>
        `;
      })
      .join('');

    // Class-specific unlock banner(s)
    const classNotes: string[] = [];
    if (report.thiefDiffs) {
      const td = report.thiefDiffs;
      classNotes.push(`
        <div class="lu-class-card">
          <div class="lu-section-title">Thief Skills Improved (Pure B/X)</div>
          <div class="lu-thief-grid">
            <div class="lu-save-box improved"><div class="lu-save-label">Open Locks</div><div class="lu-save-val"><span class="lu-old">${td.openLocks[0]}%</span> &rarr; <span class="lu-new">${td.openLocks[1]}%</span></div></div>
            <div class="lu-save-box improved"><div class="lu-save-label">Find/Remove Traps</div><div class="lu-save-val"><span class="lu-old">${td.findTraps[0]}%</span> &rarr; <span class="lu-new">${td.findTraps[1]}%</span></div></div>
            <div class="lu-save-box improved"><div class="lu-save-label">Hide / Move Silently</div><div class="lu-save-val"><span class="lu-old">${td.stealth[0]}%</span> &rarr; <span class="lu-new">${td.stealth[1]}%</span></div></div>
            <div class="lu-save-box improved"><div class="lu-save-label">Pick Pockets</div><div class="lu-save-val"><span class="lu-old">${td.pickPockets[0]}%</span> &rarr; <span class="lu-new">${td.pickPockets[1]}%</span></div></div>
            <div class="lu-save-box ${td.hearNoise[1] > td.hearNoise[0] ? 'improved' : ''}"><div class="lu-save-label">Hear Noise</div><div class="lu-save-val">${td.hearNoise[1] > td.hearNoise[0] ? `<span class="lu-old">${td.hearNoise[0]}-in-6</span> &rarr; <span class="lu-new">${td.hearNoise[1]}-in-6</span>` : `${td.hearNoise[1]}-in-6`}</div></div>
            <div class="lu-save-box ${td.backstab[1] > td.backstab[0] ? 'improved' : ''}"><div class="lu-save-label">Backstab Multiplier</div><div class="lu-save-val">${td.backstab[1] > td.backstab[0] ? `<span class="lu-old">&times;${td.backstab[0]}</span> &rarr; <span class="lu-new">&times;${td.backstab[1]}!</span>` : `&times;${td.backstab[1]}`}</div></div>
          </div>
        </div>
      `);
    }
    if (report.turnUndeadNote) {
      classNotes.push(`
        <div class="lu-class-card">
          <div class="lu-section-title">✦ Divine Turning Power Increased</div>
          <div class="lu-note-text">${esc(report.turnUndeadNote)}</div>
        </div>
      `);
    }
    if (report.scrollCaseDiff) {
      classNotes.push(`
        <div class="lu-class-card">
          <div class="lu-section-title">✦ Arcane Scroll Case Expanded</div>
          <div class="lu-note-text">Can now carry <strong>${report.scrollCaseDiff[1]}</strong> ready arcane scrolls (up from ${report.scrollCaseDiff[0]}).</div>
        </div>
      `);
    }

    // Interactive Spell Preparation for newly unlocked spell slots!
    // Strict Spell-Hunter B/X: Arcane casters prepare ONLY spells already in their Spellbook;
    // higher-circle spells are discovered via scrolls, enemy spellbooks, libraries, regional archives & NPC mages!
    let spellSectionHtml = '';
    if (report.newSlots.length > 0) {
      const slotBlocks = report.newSlots
        .map((slot) => {
          const isArcane = slot.school === 'arcane';
          const pool = isArcane
            ? member.spellbook
                .filter((sp) => (SPELLS[sp]?.level ?? 99) <= slot.spellLevel)
                .sort((a, b) => (SPELLS[b]?.level ?? 1) - (SPELLS[a]?.level ?? 1))
            : DIVINE_SPELLS.filter((sp) => SPELLS[sp].level <= slot.spellLevel);
          const hasCircleSpell = isArcane && pool.some((sp) => SPELLS[sp]?.level === slot.spellLevel);
          const chosen = pending.selectedSlotSpells[slot.slotIndex];
          const cards = pool
            .map((spId) => {
              const sp = SPELLS[spId];
              const isSelected = chosen === spId;
              const tag = `<span class="pill-badge ${sp.level >= 2 ? 'magic' : ''}">Lv ${sp.level}</span>`;
              return `
                <button type="button" class="lu-choice-card ${isSelected ? 'selected' : ''}" data-action="lu-pick-spell" data-slot="${slot.slotIndex}" data-spell="${spId}">
                  <div class="lu-choice-head">
                    <span class="lu-choice-name">${esc(sp.name)}</span>
                    ${tag}
                  </div>
                  <div class="lu-choice-desc">${esc(sp.description)}</div>
                </button>
              `;
            })
            .join('');
          const huntNote =
            isArcane && slot.spellLevel >= 2 && !hasCircleSpell
              ? `<div class="lu-note-text" style="color:var(--accent-magic);margin-bottom:4px;">✦ You unlocked a <strong>Level ${slot.spellLevel} Arcane Slot</strong>! You do not yet have any Level ${slot.spellLevel} spells in your Spellbook — prepare a known spell below for now, and hunt dungeon scrolls, enemy wizard grimoires, ancient libraries, regional Mage’s Tower archives, or NPC mages to expand your Spellbook!</div>`
              : '';
          return `
            <div class="lu-choice-block">
              <div class="lu-section-title">
                ${
                  isArcane
                    ? `✦ New Level ${slot.spellLevel} Arcane Slot — Prepare a Known Spell from Your Spellbook`
                    : `✦ New Level ${slot.spellLevel} Divine Spell Slot — Choose Prayer to Memorize`
                }
              </div>
              ${huntNote}
              <div class="lu-choice-grid">${cards}</div>
            </div>
          `;
        })
        .join('');
      spellSectionHtml = slotBlocks;
    }

    // Interactive Weapon Specialisation (+1 Mastery Point)
    const equippedKeys = new Set<string>([getMasteryWeaponKey(member.weaponId)]);
    if (member.backupWeaponId) equippedKeys.add(getMasteryWeaponKey(member.backupWeaponId));

    const allEligibleWeapons = Object.values(WEAPONS).filter(
      (w) =>
        w.id !== 'silver_dagger' &&
        w.id !== 'silver_mace' &&
        w.allowedClasses.includes(member.heroClass!)
    );
    const visibleWeapons = pending.showAllWeapons
      ? allEligibleWeapons
      : allEligibleWeapons.filter(
          (w) => equippedKeys.has(w.id) || getMasteryBonuses(member, w.id).rank > 0
        );
    const weaponsToShow = visibleWeapons.length > 0 ? visibleWeapons : allEligibleWeapons.slice(0, 4);

    const rankBenefit = (nextRank: number): string =>
      nextRank === 1
        ? '+1 Hit, +1 Dmg'
        : nextRank === 2
          ? '+2 Hit, +2 Dmg, Crit 19–20'
          : '+3 Hit, +3 Dmg, Crit 19–20, +1 Parry AC';

    const weaponCards = weaponsToShow
      .map((w) => {
        const cur = getMasteryBonuses(member, w.id);
        const maxed = cur.rank >= 3;
        const nextRank = Math.min(3, cur.rank + 1);
        const isSelected = pending.selectedWeaponKey === w.id;
        const eqTag = equippedKeys.has(w.id) ? '<span class="pill-badge">Equipped</span>' : '';
        return `
          <button type="button" class="lu-choice-card ${isSelected ? 'selected' : ''}" data-action="lu-pick-weapon" data-weapon="${w.id}" ${maxed ? 'disabled' : ''}>
            <div class="lu-choice-head">
              <span class="lu-choice-name">${esc(w.name)}</span>
              ${eqTag}
            </div>
            <div class="lu-choice-desc">
              ${
                maxed
                  ? 'Master (MAX RANK: +3 Hit/Dmg, Crit 19–20, +1 AC)'
                  : `<strong>${MASTERY_RANK_NAMES[cur.rank]} &rarr; ${MASTERY_RANK_NAMES[nextRank]}</strong> (${rankBenefit(nextRank)})`
              }
            </div>
          </button>
        `;
      })
      .join('');

    const savePointSelected = pending.selectedWeaponKey === 'save';
    const otherReadyHero = this.controller.state.party.find(
      (m) => m.id !== member.id && canLevelUp(m)
    );

    this.levelUpEl.innerHTML = `
      <div class="dialog-shell">
        <div class="panel-header" style="background:linear-gradient(90deg,#2d2412,#1c2436);">
          <span>★ LEVEL UP CEREMONY — ${esc(report.name.toUpperCase())}</span>
          <button type="button" class="btn btn-sm" data-action="lu-confirm">Done</button>
        </div>
        <div class="lu-body">
          <div class="lu-hero-banner">
            <img class="portrait" style="inline-size:52px;block-size:52px;" src="${portrait}" alt="${esc(report.name)}" />
            <div class="lu-hero-info">
              <div class="lu-hero-name">${esc(report.name)} <span class="lu-level-jump">LEVEL ${report.oldLevel} &rarr; LEVEL ${report.newLevel}</span></div>
              <div class="lu-hero-title">${esc(meta.label)}: <span class="lu-old">${esc(report.oldTitle)}</span> &rarr; <strong style="color:var(--accent-gold);">${esc(report.newTitle)}</strong></div>
              <div class="lu-hero-sub">Next Level at ${member.nextLevelXp.toLocaleString()} XP · Pure 1981 B/X Progression</div>
            </div>
            <div class="lu-hp-badge">
              <div class="lu-hp-gain">+${report.hpGained} MAX HP</div>
              <div class="lu-hp-detail">1d${report.hitDie} (${report.hpRoll})${conStr}</div>
              <div class="lu-hp-total">${report.oldMaxHp} &rarr; <strong>${report.newMaxHp} HP</strong> (Full!)</div>
            </div>
          </div>

          <div class="lu-stats-row">
            <div class="lu-save-box ${atkImproved ? 'improved' : ''}" style="min-inline-size:138px;">
              <div class="lu-save-label">Base Attack Bonus</div>
              <div class="lu-save-val">${atkImproved ? `<span class="lu-old">+${report.oldAtk}</span> &rarr; <span class="lu-new">+${report.newAtk}</span>` : `+${report.newAtk}`}</div>
            </div>
            ${savesHtml}
          </div>

          ${classNotes.join('')}
          ${spellSectionHtml}

          <div class="lu-choice-block">
            <div class="lu-section-header">
              <div class="lu-section-title">⚔ Weapon Specialisation (+1 Mastery Point · ${member.masteryPoints ?? 0} Available)</div>
              <button type="button" class="btn btn-sm" data-action="lu-toggle-weapons">
                ${pending.showAllWeapons ? 'Equipped Only' : `All ${meta.label} Weapons (${allEligibleWeapons.length})`}
              </button>
            </div>
            <div class="lu-choice-grid">
              ${weaponCards}
              <button type="button" class="lu-choice-card ${savePointSelected ? 'selected' : ''}" data-action="lu-pick-weapon" data-weapon="save">
                <div class="lu-choice-head">
                  <span class="lu-choice-name">Save Mastery Point for Later</span>
                  <span class="pill-badge">Hold</span>
                </div>
                <div class="lu-choice-desc">Keep your unspent point in Party &amp; Pack [I] until you find a new magic weapon.</div>
              </button>
            </div>
          </div>
        </div>
        <div class="lu-footer">
          <button type="button" class="btn btn-gold" data-action="lu-confirm">Confirm &amp; Complete Level Up</button>
          ${otherReadyHero ? `<button type="button" class="btn" data-action="lu-confirm-next" data-next-id="${otherReadyHero.id}">Confirm &amp; Level Up ${esc(otherReadyHero.name)} &rarr;</button>` : ''}
        </div>
      </div>
    `;
  }

  private selectedCampMeal: 'standard' | 'stew' | 'ale_feast' = 'standard';
  private selectedCampWatchId: string | null = null;

  public openCampDialog(): void {
    const state = this.controller.state;
    const heroes = this.controller.getLivingHeroes();
    if (heroes.length === 0) return;
    if (!this.selectedCampWatchId || !heroes.some((h) => h.id === this.selectedCampWatchId)) {
      this.selectedCampWatchId = heroes[0].id;
    }
    const need = heroes.length;
    const rat = state.supplies.rations;
    const hearty = state.supplies.heartyRations ?? 0;
    const ale = state.supplies.campfireAleCharges ?? 0;
    const canStandard = rat + hearty >= need;
    const canStew = hearty >= need || rat >= need * 2;
    const canAle = ale >= 1 && rat + hearty >= need;

    const watchPerkLabel = (cls?: string): string => {
      if (cls === 'thief' || cls === 'elf' || cls === 'halfling') return 'Keen Scout (-60% ambush risk)';
      if (cls === 'cleric') return 'Dawn Vigil (+2 extra HP & cure Poison/Disease)';
      if (cls === 'magic-user') return 'Firelight Study (scribe 1 free Lv 1 Scroll!)';
      return 'Iron Perimeter (+1 extra HP recovery)';
    };

    const watchRows = heroes
      .map(
        (h) => `
          <button type="button" class="btn btn-sm ${this.selectedCampWatchId === h.id ? 'btn-gold active' : ''}" data-action="camp-pick-watch" data-member-id="${h.id}" style="text-align:left;">
            ${esc(h.name)} (${getRoleShortLabel(h)}) — ${watchPerkLabel(h.heroClass)}
          </button>`
      )
      .join('');

    this.chronicleEl.setAttribute('aria-label', 'Wilderness Camp — Cooking and Night Watch');
    this.chronicleEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:580px;">
        <div class="panel-header">
          <span>🔥 WILDERNESS CAMP — COOKING &amp; NIGHT WATCH</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Cancel [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:8px;">
          <div class="town-row-sub" style="color:#a9c5e0;">Supplies: <strong>${rat} Rations</strong> · <strong>${hearty} Hearty Rations</strong> · <strong>${ale} Campfire Ale</strong> (${need} living heroes · partial campfire healing; rest at a Town Inn for full HP)</div>
          <div class="section-title">1. Choose Campfire Meal</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            <button type="button" class="btn btn-sm ${this.selectedCampMeal === 'standard' ? 'btn-gold active' : ''}" data-action="camp-pick-meal" data-meal="standard" ${canStandard ? '' : 'disabled'} style="text-align:left;">
              🍖 Standard Trail Rations (${need} Rations) — Heal 1d4 HP &amp; restore spells
            </button>
            <button type="button" class="btn btn-sm ${this.selectedCampMeal === 'stew' ? 'btn-gold active' : ''}" data-action="camp-pick-meal" data-meal="stew" ${canStew ? '' : 'disabled'} style="text-align:left;">
              🍲 Hearty Camp Stew (${hearty >= need ? `${need} Hearty` : `${need * 2} Rations`}) — Heal 1d6+2 HP, cure Poison &amp; 2-Day Blizzard/Heatwave Shield!
            </button>
            <button type="button" class="btn btn-sm ${this.selectedCampMeal === 'ale_feast' ? 'btn-gold active' : ''}" data-action="camp-pick-meal" data-meal="ale_feast" ${canAle ? '' : 'disabled'} style="text-align:left;">
              🍺 Spiced Ale Feast (1 Campfire Ale + ${need} Rations) — Heal 1d6+1 HP, +2 Morale &amp; +1 ATK/Saves!
            </button>
          </div>
          <div class="section-title">2. Assign Night Watch</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${watchRows}
          </div>
        </div>
        <div class="lu-footer">
          <button type="button" class="btn" data-action="close-chronicle">Cancel</button>
          <button type="button" class="btn btn-gold" data-action="camp-confirm" ${canStandard ? '' : 'disabled'}>🔥 Light Campfire &amp; Rest (+1 Day)</button>
        </div>
      </div>
    `;
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  public openDiceDialog(): void {
    const g = this.controller.activeDiceGame;
    const handsLeft = this.controller.getDiceHandsLeftToday();
    const availGp = this.controller.getAvailableTownGp();
    const hasLuck = this.controller
      .getLivingHeroes()
      .some((h) => h.heroClass === 'thief' || h.heroClass === 'halfling');

    let bodyHtml = '';
    if (!g) {
      bodyHtml = `
        <div class="town-row" style="background:#1c1710;border-color:#d4b362;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;">🎲 Dragon’s Bones — Push-Your-Luck Tavern Dice</span>
            <span class="town-row-sub">Roll 2d6 to build your score and beat the House’s hidden cup (7–17). Roll a <strong>7</strong> or <strong>Snake Eyes (1+1)</strong> and you BUST! Roll <strong>Boxcars (6+6)</strong> for +18 &amp; 3× Payout!</span>
            <span class="town-row-sub" style="color:#8cf2cc;">Hands remaining today: <strong>${handsLeft}/3</strong>${hasLuck ? ' · ★ Thief/Halfling Lucky Reroll ACTIVE!' : ' · Bring a Thief or Halfling for 1 free Bust Reroll!'}</span>
          </div>
        </div>
        <div class="section-title">Choose Your Wager</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-gold" data-action="dice-start" data-wager="15" ${handsLeft <= 0 || availGp < 15 ? 'disabled' : ''}>15 GP (Regular)</button>
          <button type="button" class="btn btn-gold" data-action="dice-start" data-wager="50" ${handsLeft <= 0 || availGp < 50 ? 'disabled' : ''}>50 GP (Caravan Shark)</button>
          <button type="button" class="btn btn-gold" data-action="dice-start" data-wager="120" ${handsLeft <= 0 || availGp < 120 ? 'disabled' : ''}>120 GP (High Roller)</button>
        </div>`;
    } else {
      const diceFaces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
      const rollBadges = g.rolls
        .map(([a, b]) => `<span class="pill-badge" style="font-size:13px;">${diceFaces[a - 1]}${diceFaces[b - 1]} (${a + b})</span>`)
        .join(' ');
      bodyHtml = `
        <div class="town-row" style="background:#1c1710;border-color:${g.status === 'won' ? '#7cf59b' : g.status === 'playing' ? '#ffd859' : '#ff7a7a'};">
          <div class="town-row-info" style="width:100%;">
            <span class="town-row-title" style="font-size:14px;color:#ffd859;">Wager: ${g.wagerGp} GP · Score: <strong>${g.playerScore}</strong> ${g.doublePayout ? '<span class="pill-badge" style="color:#ffd859;">3× HOARD!</span>' : ''}</span>
            <span class="town-row-sub" style="color:#f5e6c8;margin-top:4px;">${esc(g.message)}</span>
            ${rollBadges ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;">${rollBadges}</div>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
          ${
            g.status === 'playing'
              ? `<button type="button" class="btn btn-gold" data-action="dice-roll">🎲 Roll 2d6</button>
                 <button type="button" class="btn btn-green" data-action="dice-hold" ${g.playerScore <= 0 ? 'disabled' : ''}>✋ Hold &amp; Showdown (${g.playerScore})</button>`
              : g.status === 'busted' && g.luckRerollAvailable
                ? `<button type="button" class="btn btn-gold" data-action="dice-reroll">🍀 Thief/Halfling Lucky Reroll!</button>
                   <button type="button" class="btn" data-action="dice-reset">Accept Bust</button>`
                : `<button type="button" class="btn btn-gold" data-action="dice-reset" ${handsLeft <= 0 ? 'disabled' : ''}>${handsLeft > 0 ? `Play Another Hand (${handsLeft} left)` : 'Table Closed Today'}</button>`
          }
        </div>`;
    }

    this.chronicleEl.setAttribute('aria-label', 'Dragon’s Bones — Tavern Dice Table');
    this.chronicleEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:560px;">
        <div class="panel-header">
          <span>🎲 DRAGON’S BONES — TAVERN DICE TABLE</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Leave Table [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:8px;">
          ${bodyHtml}
        </div>
        <div class="lu-footer">
          <button type="button" class="btn" data-action="close-chronicle">Back to Tavern</button>
        </div>
      </div>
    `;
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  public openStrongholdDialog(initialTab?: 'domain' | 'wings' | 'forge' | 'research'): void {
    if (initialTab) this.strongholdTab = initialTab;
    const sh = this.controller.state.world.stronghold;
    const eligible = this.controller.isStrongholdEligible();
    const claimCost = this.controller.getStrongholdClaimCost();
    const availGp = this.controller.getAvailableTownGp();
    const bonuses = this.controller.getStrongholdBonuses();
    const day = this.controller.state.world.day;

    let bodyHtml = '';
    if (!sh?.claimed) {
      const t1 = STRONGHOLD_TIERS[1];
      const onOverworld = this.controller.state.world.currentLocation.kind === 'overworld';
      const owNow = onOverworld ? this.controller.getOverworldState() : null;
      const siteCheck = owNow
        ? this.controller.canFoundStrongholdAtHex(owNow.partyHex.q, owNow.partyHex.r)
        : null;
      const canClaimHere = Boolean(onOverworld && siteCheck?.ok && eligible && availGp >= claimCost);
      bodyHtml = `
        <div class="town-row" style="background:#171d2c;border-color:#d4b362;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;">🏰 BECMI Domain Stronghold Charter</span>
            <span class="town-row-sub"><strong>Fighters</strong> can break ground early at <strong>Level ${t1.minFighterLevel}+</strong> (Halflings at Lv ${t1.minHalflingLevel}+, other classes at Lv ${t1.minOtherLevel}+, or by pacifying a frontier Keep)!</span>
            <span class="town-row-sub" style="color:#8cf2cc;">March to any unclaimed overland hex (or pacified ruin hex) on the World Map to raise a 4-tier Fortress (up to 350,000 GP Grand Citadel), construct <strong>7 Class-Specific Wings</strong>, forge <strong>+1/+2/+3 &amp; Legendary Traits</strong>, research <strong>Circle 5–9 Spells</strong>, and mount Dungeon Lord banners in your Trophy Hall!</span>
          </div>
        </div>
        ${
          onOverworld && owNow && siteCheck
            ? `<div class="town-row" style="border-color:${siteCheck.ok ? '#69e38a' : '#ff8e3c'};background:${siteCheck.ok ? '#13241c' : '#241914'};">
                 <div class="town-row-info">
                   <span class="town-row-title" style="color:${siteCheck.ok ? '#8cf2a7' : '#ffb085'};">📍 Proposed Site: ${esc(siteCheck.terrainLabel)} — Hex (${owNow.partyHex.q}, ${owNow.partyHex.r})</span>
                   <span class="town-row-sub">${esc(siteCheck.reason)}</span>
                 </div>
               </div>`
            : `<div class="town-row" style="border-color:#ffae42;background:#231b11;">
                 <div class="town-row-info">
                   <span class="town-row-title" style="color:#ffd859;">🗺 Choose Your Site on the World Map</span>
                   <span class="town-row-sub">Strongholds are founded directly on the Overworld hex you wish to claim! Leave Town and march to your chosen land hex (or a pacified Keep hex).</span>
                 </div>
                 <button type="button" class="btn btn-sm btn-gold" data-action="sh-go-overworld">🗺 World Map</button>
               </div>`
        }
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Found ${t1.name} (Tier 1/4)</span>
            <span class="town-row-sub">${
              !eligible
                ? `Locked — reach Fighter Lv ${t1.minFighterLevel}+, Halfling Lv ${t1.minHalflingLevel}+, Hero Lv ${t1.minOtherLevel}+, or pacify a frontier Keep first.`
                : !onOverworld
                  ? 'March onto the World Map to pick the hex for your Stronghold.'
                  : !siteCheck?.ok
                    ? esc(siteCheck?.reason ?? 'Move to a valid overland hex.')
                    : `Treasury Available: ${availGp.toLocaleString()} GP · Starts with ${t1.startingFamilies} settler families, 4 Men-at-Arms & Trophy Hall.`
            }</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="sh-claim" ${!canClaimHere ? 'disabled' : ''}>${
            onOverworld && owNow ? `Found at (${owNow.partyHex.q},${owNow.partyHex.r}) · ${claimCost.toLocaleString()} GP` : `${claimCost.toLocaleString()} GP`
          }</button>
        </div>`;
    } else {
      const tierMeta = STRONGHOLD_TIERS[sh.tier as StrongholdTier] ?? STRONGHOLD_TIERS[1];
      const maxGuards = this.controller.getStrongholdMaxGuards();
      const proj = this.controller.getWeeklyDomainProjection();
      const upg = this.controller.getStrongholdUpgradeInfo();
      const patrolReady = sh.garrisonCount >= 3 && day - sh.lastPatrolDay >= 3;
      const patrolWait = Math.max(0, 3 - (day - sh.lastPatrolDay));
      const clearedHexes = sh.clearedHexes ?? 1;
      const livingHeroes = this.controller.getLivingHeroes();
      const activeHero =
        livingHeroes.find((h) => h.id === this.strongholdHeroId) ?? livingHeroes[0] ?? null;
      if (activeHero) this.strongholdHeroId = activeHero.id;

      const tabsHtml = `
        <div class="sheet-subtabs" role="tablist" style="margin-bottom:4px;">
          <button type="button" class="sheet-subtab ${this.strongholdTab === 'domain' ? 'active' : ''}" data-action="sh-tab" data-tab="domain">🏰 Domain &amp; Ledger</button>
          <button type="button" class="sheet-subtab ${this.strongholdTab === 'wings' ? 'active' : ''}" data-action="sh-tab" data-tab="wings">🏛️ Class Wings</button>
          <button type="button" class="sheet-subtab ${this.strongholdTab === 'forge' ? 'active' : ''}" data-action="sh-tab" data-tab="forge">⚒️ Enchant &amp; Forge</button>
          <button type="button" class="sheet-subtab ${this.strongholdTab === 'research' ? 'active' : ''}" data-action="sh-tab" data-tab="research">📜 Spell Research</button>
        </div>
      `;

      const insideShNow = this.controller.isInsideStronghold();
      const canWalkInNow =
        !insideShNow &&
        (this.controller.isAtStrongholdHex() ||
          (!sh.hex && this.controller.state.world.currentLocation.kind === 'town'));
      const walkInsideBtn = insideShNow
        ? `<div style="display:flex;gap:4px;align-items:center;"><span class="pill-badge" style="color:#7cf59b;">INSIDE HALL</span><button type="button" class="btn btn-sm btn-green" data-action="sh-rest" title="Rest in your Stronghold quarters for free (full HP, spells &amp; conditions restored)">🛏️ Rest (Free)</button></div>`
        : canWalkInNow
          ? `<button type="button" class="btn btn-sm btn-gold" data-action="sh-enter" title="Walk around inside ${esc(sh.name)} — see your fortress tier, Class Wings, Garrison &amp; Trophy Wall!">🚶 Walk Inside</button>`
          : sh.hex
            ? `<span class="pill-badge" title="March to Hex (${sh.hex.q}, ${sh.hex.r}) on the World Map to walk inside">Hex (${sh.hex.q}, ${sh.hex.r})</span>`
            : `<span class="pill-badge">Unplaced</span>`;
      const hexNote = sh.hex ? ` · Hex (${sh.hex.q}, ${sh.hex.r})` : ' · Visit World Map to Place';
      const headerBannerHtml = `
        <div class="town-row" style="background:linear-gradient(90deg,#241d11,#171e2e);border-color:#ffd859;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;font-size:13px;">🏰 ${esc(sh.name)} — ${esc(tierMeta.name)} (Tier ${sh.tier}/4)</span>
            <span class="town-row-sub" style="color:#8cf2cc;">Treasury Available: <strong>${availGp.toLocaleString()} GP</strong> · Families: <strong>${proj.families.toLocaleString()}</strong> · Confidence: <strong>${proj.confidence}%</strong> · Garrison: <strong>${sh.garrisonCount}/${maxGuards}</strong>${esc(hexNote)}</span>
          </div>
          ${walkInsideBtn}
        </div>
      `;

      let tabContentHtml = '';
      if (this.strongholdTab === 'domain') {
        const netColor = proj.netGp >= 0 ? '#7cf59b' : '#ff7b7b';
        const auraPills = [
          bonuses.atkBonus > 0 ? `<span class="pill-badge">+${bonuses.atkBonus} Hero ATK</span>` : '',
          bonuses.rangedAtkBonus > 0 ? `<span class="pill-badge">+${bonuses.rangedAtkBonus} Ranged ATK</span>` : '',
          bonuses.dmgBonus > 0 ? `<span class="pill-badge">+${bonuses.dmgBonus} Hero DMG</span>` : '',
          bonuses.acBonus > 0 ? `<span class="pill-badge">+${bonuses.acBonus} Party AC</span>` : '',
          bonuses.saveBonus > 0 ? `<span class="pill-badge">+${bonuses.saveBonus} All Saves</span>` : '',
          bonuses.initBonus > 0 ? `<span class="pill-badge">+${bonuses.initBonus} Init</span>` : '',
          bonuses.turnUndeadBonus > 0 ? `<span class="pill-badge">+${bonuses.turnUndeadBonus} Turn Undead</span>` : '',
          bonuses.resaleBonus > 0 ? `<span class="pill-badge">+${Math.round(bonuses.resaleBonus * 100)}% Loot Resale</span>` : '',
          bonuses.carouseXpBonus > 0 ? `<span class="pill-badge">+${Math.round(bonuses.carouseXpBonus * 100)}% Carouse XP</span>` : '',
          bonuses.moraleBonus > 0 ? `<span class="pill-badge">+${bonuses.moraleBonus} Morale</span>` : '',
          bonuses.freeIdentify ? `<span class="pill-badge magic">Free Identify</span>` : '',
        ].filter(Boolean);

        const taxButtons = (['low', 'standard', 'heavy', 'harsh'] as DomainTaxRate[])
          .map((rate) => {
            const tm = DOMAIN_TAX_RATES[rate];
            const active = proj.taxRate === rate;
            return `<button type="button" class="btn btn-sm ${active ? 'btn-gold' : ''}" data-action="sh-tax" data-rate="${rate}" title="${esc(tm.summary)}">${esc(tm.label)}</button>`;
          })
          .join('');

        const thiefLv = this.controller.getStrongholdWingLevel('thief');
        tabContentHtml = `
          <div class="section-title">Weekly BECMI Dominion Ledger</div>
          <div class="town-row" style="flex-direction:column;align-items:stretch;gap:4px;">
            <div class="town-row-sub">Gross Taxes &amp; Wings: <strong style="color:#ffd859;">+${proj.grossTaxGp.toLocaleString()} GP/wk</strong>${proj.wingIncomeGp > 0 ? ` (incl. +${proj.wingIncomeGp.toLocaleString()} from Wings)` : ''} · Crown Tax (20%): <strong>-${proj.crownTaxGp.toLocaleString()}</strong> · Church Tithe (10%): <strong>-${proj.churchTitheGp.toLocaleString()}</strong> · Garrison Payroll: <strong>-${proj.payrollGp.toLocaleString()}</strong></div>
            <div class="town-row-title" style="color:${netColor};">Projected Weekly Net: ${proj.netGp >= 0 ? '+' : ''}${proj.netGp.toLocaleString()} GP/wk</div>
            ${sh.lastLedgerSummary ? `<div class="town-row-sub" style="opacity:0.85;">Last Settlement: ${esc(sh.lastLedgerSummary)}</div>` : ''}
            <div class="gear-hero-picker" style="margin-top:4px;flex-wrap:wrap;">${taxButtons}</div>
          </div>

          <div class="section-title">Stronghold Expansion, Land Clearing &amp; Garrison</div>
          ${
            upg.nextTier
              ? `<div class="town-row">
                   <div class="town-row-info">
                     <span class="town-row-title">Expand to Tier ${upg.nextTier}: ${esc(STRONGHOLD_TIERS[upg.nextTier].name)}</span>
                     <span class="town-row-sub">${esc(STRONGHOLD_TIERS[upg.nextTier].description)}</span>
                     ${!upg.canUpgrade ? `<span class="town-row-sub" style="color:#ff9e75;">${esc(upg.reason)}</span>` : ''}
                   </div>
                   <button type="button" class="btn btn-sm btn-gold" data-action="sh-upgrade" ${!upg.canUpgrade ? 'disabled' : ''}>${upg.cost.toLocaleString()} GP</button>
                 </div>`
              : `<div class="town-row"><div class="town-row-info"><span class="town-row-title" style="color:#7cf59b;">✓ Grand Citadel (Tier 4/4 — Maximum Fortification)</span></div></div>`
          }
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Clear Frontier Hex (${clearedHexes}/${tierMeta.maxClearedHexes} Cleared)</span>
              <span class="town-row-sub">Settle +60 families, raise Confidence +4%, and push back regional dungeon Threat by -8%.</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-action="sh-clear-hex" ${clearedHexes >= tierMeta.maxClearedHexes || availGp < LAND_CLEAR_COST_GP ? 'disabled' : ''}>${clearedHexes >= tierMeta.maxClearedHexes ? 'Max Hexes' : `${LAND_CLEAR_COST_GP.toLocaleString()} GP`}</button>
          </div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Enlist Men-at-Arms (${sh.garrisonCount}/${maxGuards})</span>
              <span class="town-row-sub">${GARRISON_ENLIST_COST_GP} GP gear fee + ${GARRISON_WEEKLY_WAGE_GP} GP/wk wage. Every 2 troops passively dampen regional dungeon Threat daily.</span>
            </div>
            <div class="supply-sell-pair">
              <button type="button" class="btn btn-sm btn-gold" data-action="sh-guard" data-qty="1" ${sh.garrisonCount >= maxGuards || availGp < GARRISON_ENLIST_COST_GP ? 'disabled' : ''}>+1 (${GARRISON_ENLIST_COST_GP}g)</button>
              <button type="button" class="btn btn-sm btn-gold" data-action="sh-guard" data-qty="5" ${sh.garrisonCount >= maxGuards || availGp < GARRISON_ENLIST_COST_GP * Math.min(5, maxGuards - sh.garrisonCount) ? 'disabled' : ''}>+5 (${(GARRISON_ENLIST_COST_GP * Math.min(5, Math.max(1, maxGuards - sh.garrisonCount))).toLocaleString()}g)</button>
            </div>
          </div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Dispatch Domain Patrol</span>
              <span class="town-row-sub">Slashes Threat across all active dungeons by -${10 + Math.min(20, sh.garrisonCount) + bonuses.extraPatrolThreatCut}%${sh.garrisonCount >= 5 ? ' &amp; scatters 1 active Raider War-Band!' : ' (5+ troops also scatter Raider War-Bands!)'}</span>
            </div>
            <button type="button" class="btn btn-sm btn-green" data-action="sh-patrol" ${!patrolReady ? 'disabled' : ''}>${patrolReady ? 'Ride Out' : sh.garrisonCount < 3 ? 'Need 3' : `${patrolWait}d`}</button>
          </div>
          ${
            thiefLv >= 2
              ? `<div class="town-row">
                   <div class="town-row-info">
                     <span class="town-row-title">🗝️ Dispatch Spy Network Recon (Shadow Guildhall)</span>
                     <span class="town-row-sub">Bribe frontier informants to pinpoint an undiscovered dungeon hex on your Overworld Atlas!</span>
                   </div>
                   <button type="button" class="btn btn-sm btn-gold" data-action="sh-spy" ${availGp < SPY_RECON_COST_GP ? 'disabled' : ''}>${SPY_RECON_COST_GP.toLocaleString()} GP</button>
                 </div>`
              : ''
          }
          <div class="section-title" style="color:#ffd859;">🏆 Trophy Hall &amp; Active Dominion Auras (${bonuses.trophyCount} Banners)</div>
          <div class="town-row" style="background:#131a29;flex-direction:column;align-items:stretch;gap:4px;">
            <div style="display:flex;flex-wrap:wrap;gap:4px;">${auraPills.length > 0 ? auraPills.join('') : '<span class="town-row-sub">Pacify dungeons &amp; build Class Wings to activate permanent Dominion Auras!</span>'}</div>
            <span class="town-row-sub">Trophy Milestones: ${bonuses.trophyCount >= 1 ? '✓' : '○'} 1+ (+1 Morale) · ${bonuses.trophyCount >= 3 ? '✓' : '○'} 3+ (+1 Hero DMG) · ${bonuses.trophyCount >= 6 ? '✓' : '○'} 6+ (+1 All Saves)</span>
            <span class="town-row-sub">${sh.trophies.length > 0 ? `Displayed: ${esc(sh.trophies.join(' · '))}` : 'No Dungeon Lord banners mounted yet.'}</span>
          </div>
        `;
      } else if (this.strongholdTab === 'wings') {
        const wingRows = ALL_HERO_CLASSES.map((cls) => {
          const meta = STRONGHOLD_WINGS[cls];
          const curLv = this.controller.getStrongholdWingLevel(cls);
          const check = this.controller.canBuildStrongholdWing(cls);
          const churchDisc = cls === 'cleric' && this.controller.getReputation('dawn_church') >= 50;
          const nextTitle = curLv < 3 ? meta.levelTitles[curLv] : meta.levelTitles[2];
          const nextEffect = curLv < 3 ? meta.levelEffects[curLv] : meta.levelEffects[2];
          return `
            <div class="town-row" style="${curLv > 0 ? 'border-color:#5fa8d3;background:#131d2c;' : ''}">
              <div class="town-row-info">
                <span class="town-row-title">${meta.icon} ${esc(meta.name)} <span class="pill-badge">${curLv > 0 ? `LV ${curLv}/3` : 'UNBUILT'}</span>${churchDisc && curLv < 3 ? ' <span class="pill-badge">-25% CHURCH</span>' : ''}</span>
                <span class="town-row-sub"><strong>${curLv < 3 ? `Next (Lv ${curLv + 1}: ${esc(nextTitle)}):` : `Mastered (${esc(nextTitle)}):`}</strong> ${esc(nextEffect)}</span>
                ${curLv < 3 && !check.ok ? `<span class="town-row-sub" style="color:#ff9e75;">${esc(check.reason)}</span>` : ''}
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="sh-wing" data-class="${cls}" ${curLv >= 3 || !check.ok ? 'disabled' : ''}>${curLv >= 3 ? 'Maxed' : `${check.cost.toLocaleString()} GP`}</button>
            </div>
          `;
        }).join('');
        tabContentHtml = `
          <div class="section-title">BECMI Class-Specific Stronghold Wings (Requires Qualifying Hero in Party or Guildhouse)</div>
          ${wingRows}
        `;
      } else if (this.strongholdTab === 'forge') {
        const heroPicker = livingHeroes
          .map(
            (h) =>
              `<button type="button" class="btn btn-sm ${activeHero?.id === h.id ? 'btn-gold' : ''}" data-action="sh-hero" data-member-id="${h.id}">${esc(h.name)} (${CLASS_META[h.heroClass!].shortLabel} ${h.level})</button>`
          )
          .join('');
        const capNote =
          bonuses.maxEnchantPlus === 0
            ? 'Locked — build Stone Keep (Tier 2), Arcane Spire Lv 1, Dwarven Mithril Forge Lv 1, or Sylvan Glade Lv 1 to unlock gear enchanting!'
            : `Unlocked up to +${bonuses.maxEnchantPlus} Masterwork Enchanting${bonuses.canImbueTraits ? ' · Legendary Trait Imbuing UNLOCKED!' : ' · Upgrade to Tier 3 Castle or Lv 3 Spire/Forge/Glade for Legendary Traits!'}`;

        let heroGearRows = '';
        let traitRows = '';
        if (activeHero) {
          const wBonus = activeHero.weaponMagicBonus ?? 0;
          const aBonus = activeHero.armorMagicBonus ?? 0;
          const sBonus = activeHero.shieldMagicBonus ?? 0;
          const wNext = wBonus < 3 ? ((wBonus + 1) as 1 | 2 | 3) : null;
          const aNext = activeHero.armorId !== 'none' && aBonus < 3 ? ((aBonus + 1) as 1 | 2 | 3) : null;
          const sNext = activeHero.hasShield && sBonus < 3 ? ((sBonus + 1) as 1 | 2 | 3) : null;

          const wName = activeHero.weaponDisplayName ?? `${WEAPONS[activeHero.weaponId]?.name ?? 'Weapon'}${wBonus > 0 ? ` +${wBonus}` : ''}`;
          const aName = activeHero.armorId === 'none' ? 'No Armor Equipped' : (activeHero.armorDisplayName ?? `${ARMORS[activeHero.armorId]?.name ?? 'Armor'}${aBonus > 0 ? ` +${aBonus}` : ''}`);
          const sName = !activeHero.hasShield ? 'No Shield Equipped' : (activeHero.shieldDisplayName ?? `Shield${sBonus > 0 ? ` +${sBonus}` : ''}`);

          heroGearRows = `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">⚔️ Weapon: ${esc(wName)}</span>
                <span class="town-row-sub">${wNext ? `Forge to +${wNext} (+${wNext} ATK &amp; DMG)` : 'Already +3 Masterwork maximum!'}</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="sh-enchant" data-member-id="${activeHero.id}" data-slot="weapon" ${!wNext || wNext > bonuses.maxEnchantPlus || availGp < ENCHANT_PLUS_COSTS[wNext] ? 'disabled' : ''}>${wNext ? `+${wNext} (${ENCHANT_PLUS_COSTS[wNext].toLocaleString()} GP)` : 'Max +3'}</button>
            </div>
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">🛡️ Armor: ${esc(aName)}</span>
                <span class="town-row-sub">${aNext ? `Enchant to +${aNext} (+${aNext} AC)` : activeHero.armorId === 'none' ? 'Equip armor first' : 'Already +3 Masterwork maximum!'}</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="sh-enchant" data-member-id="${activeHero.id}" data-slot="armor" ${!aNext || aNext > bonuses.maxEnchantPlus || availGp < ENCHANT_PLUS_COSTS[aNext] ? 'disabled' : ''}>${aNext ? `+${aNext} (${ENCHANT_PLUS_COSTS[aNext].toLocaleString()} GP)` : activeHero.armorId === 'none' ? 'None' : 'Max +3'}</button>
            </div>
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">🔰 Shield: ${esc(sName)}</span>
                <span class="town-row-sub">${sNext ? `Reinforce to +${sNext} (+${sNext} AC &amp; extra Ward charge)` : !activeHero.hasShield ? 'Equip a shield first' : 'Already +3 Masterwork maximum!'}</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="sh-enchant" data-member-id="${activeHero.id}" data-slot="shield" ${!sNext || sNext > bonuses.maxEnchantPlus || availGp < ENCHANT_PLUS_COSTS[sNext] ? 'disabled' : ''}>${sNext ? `+${sNext} (${ENCHANT_PLUS_COSTS[sNext].toLocaleString()} GP)` : !activeHero.hasShield ? 'None' : 'Max +3'}</button>
            </div>
          `;

          traitRows = ENCHANT_TRAIT_RECIPES.map((rec) => {
            const alreadyHas =
              (rec.slot === 'weapon' && activeHero.weaponTrait === rec.trait) ||
              (rec.slot === 'armor' && activeHero.armorTrait === rec.trait) ||
              (rec.slot === 'trinket' && activeHero.trinketTrait === rec.trait);
            const blockedArmor = rec.slot === 'armor' && activeHero.armorId === 'none';
            const disabled = !bonuses.canImbueTraits || alreadyHas || blockedArmor || availGp < rec.costGp;
            return `
              <div class="town-row">
                <div class="town-row-info">
                  <span class="town-row-title">✨ ${esc(rec.name)} <span class="pill-badge">${rec.slot.toUpperCase()}</span></span>
                  <span class="town-row-sub">${esc(rec.summary)}</span>
                </div>
                <button type="button" class="btn btn-sm btn-gold" data-action="sh-imbue" data-member-id="${activeHero.id}" data-trait="${rec.trait}" ${disabled ? 'disabled' : ''}>${alreadyHas ? 'Imbued' : `${rec.costGp.toLocaleString()} GP`}</button>
              </div>
            `;
          }).join('');
        }

        tabContentHtml = `
          <div class="town-row" style="background:#131a29;">
            <div class="town-row-info">
              <span class="town-row-sub" style="color:${bonuses.maxEnchantPlus > 0 ? '#8cf2cc' : '#ff9e75'};">${capNote}</span>
            </div>
          </div>
          <div class="gear-hero-picker" style="flex-wrap:wrap;">${heroPicker}</div>
          <div class="section-title">Masterwork Enchantments (+1 / +2 / +3)</div>
          ${heroGearRows}
          <div class="section-title">Legendary BECMI Trait Imbuing</div>
          ${traitRows}
        `;
      } else {
        const casters = livingHeroes.filter(
          (h) => h.heroClass === 'magic-user' || h.heroClass === 'elf' || h.heroClass === 'cleric'
        );
        const capLine = `Unlocked Research: Arcane Circles ${bonuses.maxArcaneResearchCircle >= 5 ? `5–${bonuses.maxArcaneResearchCircle}` : 'Locked (build Arcane Spire / Star-Glade)'} · Divine Circles ${bonuses.maxDivineResearchCircle >= 5 ? `5–${bonuses.maxDivineResearchCircle}` : 'Locked (build Fortified Abbey Lv 2+)'}`;
        const allSpellDefs = Object.values(SPELLS).sort((a, b) => a.level - b.level);
        const casterSections = casters.length === 0
          ? `<div class="town-row"><div class="town-row-info"><span class="town-row-sub">No living Magic-User, Elf, or Cleric in your active party.</span></div></div>`
          : casters
              .map((caster) => {
                const school: 'arcane' | 'divine' = caster.heroClass === 'cleric' ? 'divine' : 'arcane';
                const maxC = school === 'arcane' ? bonuses.maxArcaneResearchCircle : bonuses.maxDivineResearchCircle;
                const known = new Set(caster.spellbook ?? []);
                const candidates = allSpellDefs.filter(
                  (sp) => sp.school === school && sp.level >= 5 && sp.level <= 9 && !known.has(sp.id)
                );
                if (candidates.length === 0) {
                  return `<div class="section-title">${esc(caster.name)} (${CLASS_META[caster.heroClass!].label} Lv ${caster.level})</div><div class="town-row"><div class="town-row-info"><span class="town-row-sub" style="color:#7cf59b;">All Circle 5–9 ${school} spells already transcribed!</span></div></div>`;
                }
                const rows = candidates
                  .map((sp) => {
                    const cost = SPELL_RESEARCH_COSTS[sp.level] ?? sp.level * 5000;
                    const locked = sp.level > maxC;
                    return `
                      <div class="town-row">
                        <div class="town-row-info">
                          <span class="town-row-title">Circle ${sp.level} · ${esc(sp.name)}</span>
                          <span class="town-row-sub">${esc(sp.description)}</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-gold" data-action="sh-research" data-member-id="${caster.id}" data-spell="${sp.id}" ${locked || availGp < cost ? 'disabled' : ''}>${locked ? `Need Circle ${sp.level}` : `${cost.toLocaleString()} GP`}</button>
                      </div>
                    `;
                  })
                  .join('');
                return `<div class="section-title">${esc(caster.name)} — ${school === 'arcane' ? 'Arcane' : 'Divine'} Laboratory (${CLASS_META[caster.heroClass!].label} Lv ${caster.level})</div>${rows}`;
              })
              .join('');

        tabContentHtml = `
          <div class="town-row" style="background:#131a29;">
            <div class="town-row-info">
              <span class="town-row-sub" style="color:#8cf2cc;">${capLine}</span>
              <span class="town-row-sub">Strict B/X Spell-Hunter Rules: rare high-circle spells are transcribed into your spellbook through laboratory gold &amp; reagents!</span>
            </div>
          </div>
          ${casterSections}
        `;
      }

      bodyHtml = `${headerBannerHtml}${tabsHtml}${tabContentHtml}`;
    }

    this.chronicleEl.setAttribute('aria-label', 'Domain Stronghold and Rulership');
    this.setDialogHtmlPreservingScroll(this.chronicleEl, `
      <div class="dialog-shell" style="max-inline-size:690px;">
        <div class="panel-header">
          <span>🏰 BECMI STRONGHOLD &amp; DOMAIN</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Close [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:8px;max-block-size:74vh;overflow-y:auto;">
          ${bodyHtml}
        </div>
        <div class="lu-footer">
          <button type="button" class="btn btn-gold" data-action="close-chronicle">Done</button>
        </div>
      </div>
    `);
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  public openQuestJournal(): void {
    if (this.questsEl.open) {
      this.questsEl.close();
      return;
    }
    this.questStatusFilter = null;
    this.renderQuestJournalModal();
    this.questsEl.showModal();
  }

  private renderQuestJournalModal(): void {
    const body = this.renderQuestJournalContent(true);
    this.questsEl.setAttribute('aria-label', 'Expedition Quest Journal');
    this.setDialogHtmlPreservingScroll(this.questsEl, `
      <div class="dialog-shell" style="max-inline-size:680px;">
        <div class="panel-header">
          <span>📜 EXPEDITION QUEST JOURNAL [J]</span>
          <button type="button" class="btn btn-sm" data-action="close-quest-journal">Close [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:6px;max-block-size:74vh;overflow-y:auto;">
          ${body}
        </div>
        <div class="lu-footer">
          <button type="button" class="btn btn-gold" data-action="close-quest-journal">Close Journal [J]</button>
        </div>
      </div>
    `);
  }

  private renderPinnedQuestStrip(mode: 'dungeon' | 'overworld' | 'town' = 'dungeon'): string {
    const state = this.controller.state;
    const allQ = Object.values(state.world.quests);
    const activeOrReady = allQ.filter((q) => q.status === 'active' || q.status === 'completed');
    const pinned = this.controller.getPinnedQuest();
    const currentTown = mode === 'town' ? getCurrentTown(state) : null;

    if (activeOrReady.length === 0) {
      const localLeads = currentTown
        ? allQ.filter(
            (q) =>
              q.townId === currentTown.id &&
              q.status === 'available' &&
              this.controller.isQuestUnlockedForParty(q)
          )
        : [];
      return `
        <div class="quest-pin-strip" style="border-inline-start-color:${localLeads.length > 0 ? 'var(--accent-quest)' : '#465978'};margin-bottom:6px;">
          <div style="min-inline-size:0;overflow:hidden;">
            <div style="font-weight:700;color:${localLeads.length > 0 ? 'var(--accent-quest-text)' : '#9db2d1'};font-size:11px;">📜 ${localLeads.length > 0 ? `${localLeads.length} Local Quest Lead${localLeads.length === 1 ? '' : 's'} Here` : 'No Active Quests'}</div>
            <div style="font-size:10px;color:#788cab;">${localLeads.length > 0 ? `Open [J] Quests or talk to [!] townsfolk in ${esc(currentTown!.name)}` : 'Check [J] Quest Journal for town leads'}</div>
          </div>
          <button type="button" class="btn btn-sm ${localLeads.length > 0 ? 'btn-quest' : ''}" data-action="open-quest-journal" title="Open Quest Journal [J]">[J] Quests</button>
        </div>
      `;
    }

    const currentDungeon = mode === 'dungeon' ? getCurrentDungeon(state) : null;
    const ow = mode === 'overworld' ? this.controller.getOverworldState() : null;

    const scoreQuest = (q: (typeof activeOrReady)[number]): number => {
      let s = 0;
      if (pinned && q.id === pinned.id) s += 100;
      if (mode === 'town' && currentTown) {
        if (q.townId === currentTown.id && q.status === 'completed') s += 90;
        else if (q.status === 'completed') s += 55;
        else if (q.townId === currentTown.id) s += 45;
        else s += 20;
      } else if (mode === 'dungeon' && currentDungeon) {
        if (q.dungeonId === currentDungeon.id && q.status === 'active') s += 80;
        else if (q.dungeonId === currentDungeon.id && q.status === 'completed') s += 70;
        else if (q.status === 'completed') s += 40;
        else s += 20;
      } else {
        if (q.status === 'completed') s += 60;
        else s += 30;
      }
      return s;
    };

    const sorted = [...activeOrReady].sort((a, b) => scoreQuest(b) - scoreQuest(a));
    const maxInline = mode === 'town' ? 2 : mode === 'overworld' ? 4 : 3;
    const shown = sorted.slice(0, maxInline);
    const hiddenCount = Math.max(0, sorted.length - shown.length);

    const rowsHtml = shown
      .map((q) => {
        const isReady = q.status === 'completed';
        const isPinned = pinned?.id === q.id;
        const isHere = Boolean(
          (currentDungeon && q.dungeonId === currentDungeon.id) ||
            (currentTown && q.townId === currentTown.id)
        );
        const giverLoc = this.controller.getQuestGiverLocation(q.id);
        const dun = q.dungeonId ? state.world.dungeons[q.dungeonId] : null;

        let sub = '';
        let marchBtn = '';
        if (isReady) {
          sub = `✓ Hand in to ${giverLoc?.npcName ?? q.giverName} (${giverLoc?.townName ?? 'Town'})`;
          if (currentTown && giverLoc?.isInCurrentTown && giverLoc.npcId) {
            marchBtn = `<button type="button" class="btn btn-sm btn-quest" data-action="quest-walk-npc" data-quest-id="${q.id}" title="Walk straight to ${esc(giverLoc.npcName)} to hand in">Walk</button>`;
          } else if (ow && getTownHexes()[q.townId]) {
            const tPos = getTownHexes()[q.townId];
            const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, tPos.q, tPos.r);
            marchBtn =
              dist === 0
                ? `<button type="button" class="btn btn-sm btn-gold" data-action="ow-enter-town">Enter</button>`
                : `<button type="button" class="btn btn-sm" data-action="ow-march-to" data-q="${tPos.q}" data-r="${tPos.r}" title="Auto-march ${dist} hexes to ${esc(giverLoc?.townName ?? 'Town')}">${dist}h →</button>`;
          }
        } else {
          const floorHint = this.controller.getQuestTargetFloorHint(q.id);
          const locHint =
            currentDungeon && dun && currentDungeon.id === dun.id && floorHint
              ? floorHint.isCurrentFloor
                ? ` · 📍 Here (${floorHint.label})`
                : ` · → ${floorHint.label}`
              : dun
                ? ` · ${dun.name}${floorHint ? ` · ${floorHint.label}` : ''}`
                : '';
          sub = `${q.progress}/${q.targetCount}${locHint}`;
          if (ow) {
            const dPos = q.dungeonId ? getDungeonHexes()[q.dungeonId] : null;
            const tPos = !dPos ? getTownHexes()[q.townId] : null;
            const targetPos = dPos ?? tPos;
            if (targetPos) {
              const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, targetPos.q, targetPos.r);
              marchBtn =
                dist === 0
                  ? `<button type="button" class="btn btn-sm btn-gold" data-action="${dPos ? 'ow-descend' : 'ow-enter-town'}">${dPos ? 'Delve' : 'Enter'}</button>`
                  : `<button type="button" class="btn btn-sm" data-action="ow-march-to" data-q="${targetPos.q}" data-r="${targetPos.r}" title="Auto-march ${dist} hexes to objective">${dist}h →</button>`;
            }
          }
        }

        const accent = isReady ? '#69e38a' : isHere ? '#ffd859' : '#62e5ff';
        const prefix = isReady ? '✅ ' : isPinned ? '📌 ' : isHere ? '⚔ ' : '• ';
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;background:rgba(12,18,30,0.85);border-left:2px solid ${accent};">
            <div style="min-inline-size:0;overflow:hidden;">
              <div style="font-size:11.5px;font-weight:700;color:${accent};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(q.title)} — ${esc(q.description)}">${prefix}${esc(q.title)}</div>
              <div style="font-size:10px;color:#b2c7e4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(sub)}</div>
            </div>
            ${marchBtn}
          </div>
        `;
      })
      .join('');

    const readyCount = activeOrReady.filter((q) => q.status === 'completed').length;
    const headerTitle =
      mode === 'dungeon' && currentDungeon
        ? `📜 QUESTS (${activeOrReady.length}${readyCount > 0 ? ` · ${readyCount} Ready` : ''})`
        : `📜 ACTIVE QUESTS (${activeOrReady.length}${readyCount > 0 ? ` · ${readyCount} Turn-In` : ''})`;

    return `
      <div style="display:flex;flex-direction:column;gap:4px;padding:6px 7px;background:#121b2c;border:1px solid ${readyCount > 0 ? '#56c271' : '#3a567a'};margin-bottom:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:10.5px;font-weight:700;letter-spacing:0.05em;color:${readyCount > 0 ? '#8cf2a7' : '#ffd859'};">${headerTitle}</span>
          <button type="button" class="btn btn-sm" data-action="open-quest-journal" title="Open Full Expedition Quest Journal [J]">[J] All${hiddenCount > 0 ? ` (+${hiddenCount})` : ''}</button>
        </div>
        ${rowsHtml}
      </div>
    `;
  }

  private renderTopBarQuestBtn(): string {
    const state = this.controller.state;
    const allQ = Object.values(state.world.quests);
    const readyCount = allQ.filter((q) => q.status === 'completed').length;
    const activeCount = allQ.filter((q) => q.status === 'active').length;
    const curTown = state.world.currentLocation.kind === 'town' ? getCurrentTown(state) : null;
    const localAvail = curTown
      ? allQ.filter(
          (q) =>
            q.townId === curTown.id &&
            q.status === 'available' &&
            this.controller.isQuestUnlockedForParty(q)
        ).length
      : 0;
    const pips: string[] = [];
    if (readyCount > 0) pips.push(`?${readyCount}`);
    if (localAvail > 0) pips.push(`!${localAvail}`);
    const label =
      pips.length > 0
        ? `[J] Quests (${pips.join(' ')})`
        : activeCount > 0
          ? `[J] Quests (${activeCount})`
          : '[J] Quests';
    const cls = readyCount > 0 || localAvail > 0 ? 'btn-quest' : '';
    return `<button type="button" class="btn btn-sm ${cls}" data-action="open-quest-journal" title="Open Expedition Quest Journal [J] (${readyCount} ready to hand in, ${activeCount} active${localAvail > 0 ? `, ${localAvail} available in ${esc(curTown!.name)}` : ''})">${label}</button>`;
  }

  private renderTopBarCodexBtn(): string {
    const codex = this.controller.getCodex();
    const unread = codex.unreadCount ?? 0;
    const badge = unread > 0 ? ` (+${unread})` : '';
    return `<button type="button" class="btn btn-sm ${unread > 0 ? 'btn-gold' : ''}" data-action="open-codex" title="Open Expedition Field Codex &amp; Bestiary [B]">📖 Codex${badge}</button>`;
  }

  public toggleMobileDrawer(force?: boolean): void {
    const next = force ?? !this.mobileDrawerOpen;
    this.mobileDrawerOpen = next;
    document.body.classList.toggle('mobile-drawer-open', next);
    if (this.mobileDrawerBackdropEl) {
      this.mobileDrawerBackdropEl.hidden = !next;
    }
  }

  public toggleMobileLog(force?: boolean): void {
    const next = force ?? !this.mobileLogExpanded;
    this.mobileLogExpanded = next;
    document.body.classList.toggle('mobile-log-expanded', next);
    if (this.mobileLogToggleEl) {
      this.mobileLogToggleEl.setAttribute('aria-expanded', String(next));
      this.mobileLogToggleEl.textContent = next ? '▼ Log' : '▲ Log';
    }
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private renderMobileDrawerHeader(title: string, subtitle?: string): string {
    return `
      <div class="mobile-drawer-head">
        <span>${esc(title)}${subtitle ? ` <span style="color:var(--text-dim);font-weight:500;font-size:10.5px;">· ${esc(subtitle)}</span>` : ''}</span>
        <button type="button" class="btn btn-sm" data-action="close-mobile-drawer">✕ Close</button>
      </div>
    `;
  }

  public openMobileMenu(): void {
    this.toggleMobileDrawer(false);
    this.renderMobileMenuDialog();
    if (!this.mobileMenuEl.open) {
      this.mobileMenuEl.showModal();
    }
  }

  private renderMobileMenuDialog(): void {
    const state = this.controller.state;
    const saveWarn =
      !saveStore.isFileBacked && state.world.day >= 10 && state.world.day - saveStore.getLastExportDay() >= 10
        ? 'btn-gold'
        : '';
    const bgmPct = music.muted ? 0 : Math.round(music.volume * 100);
    const sfxPct = sfx.muted ? 0 : Math.round(sfx.volume * 100);
    this.mobileMenuEl.innerHTML = `
      <div class="dialog-shell">
        <div class="panel-header">
          <span>🔊 AUDIO &amp; GAME SETTINGS</span>
          <button type="button" class="btn btn-sm" data-action="close-mobile-menu">✕</button>
        </div>
        <div class="audio-slider-block">
          <div class="audio-slider-row">
            <div class="audio-slider-head">
              <span>🎵 Music Volume</span>
              <span class="audio-slider-pct" data-audio-pct="bgm">${bgmPct}%</span>
            </div>
            <div class="audio-slider-controls">
              <input type="range" class="audio-range" min="0" max="100" step="5" value="${bgmPct}" data-audio-slider="bgm" aria-label="Music volume" />
            </div>
          </div>
          <div class="audio-slider-row">
            <div class="audio-slider-head">
              <span>🔊 SFX &amp; Ambience Volume</span>
              <span class="audio-slider-pct" data-audio-pct="sfx">${sfxPct}%</span>
            </div>
            <div class="audio-slider-controls">
              <input type="range" class="audio-range" min="0" max="100" step="5" value="${sfxPct}" data-audio-slider="sfx" aria-label="SFX and ambience volume" />
              <button type="button" class="btn btn-sm" data-action="test-sfx" title="Play a test sound effect">Test</button>
            </div>
          </div>
        </div>
        <div class="mobile-menu-grid">
          <button type="button" class="btn ${!music.muted ? 'active' : ''}" data-action="toggle-bgm">🎵 Music: ${music.muted ? 'OFF' : 'ON'}</button>
          <button type="button" class="btn ${!sfx.muted ? 'active' : ''}" data-action="toggle-sfx">🔊 SFX: ${sfx.muted ? 'OFF' : 'ON'}</button>
          <button type="button" class="btn ${this.isShaderFxEnabled?.() ? 'active' : ''}" data-action="toggle-glsl">✨ Shaders: ${this.isShaderFxEnabled?.() ? 'ON' : 'OFF'}</button>
          <button type="button" class="btn ${this.isCrtEnabled?.() ? 'active' : ''}" data-action="toggle-crt">📺 CRT: ${this.isCrtEnabled?.() ? 'ON' : 'OFF'}</button>
          <button type="button" class="btn ${this.isMinimapEnabled?.() ? 'active' : ''}" data-action="toggle-minimap">🗺 Minimap: ${this.isMinimapEnabled?.() ? 'ON' : 'OFF'}</button>
          <button type="button" class="btn ${saveWarn}" data-action="open-save-manager">💾 Save Slot S${saveStore.getActiveSlot()}</button>
          <button type="button" class="btn full-span" data-action="open-manual">❓ Field Manual</button>
          <button type="button" class="btn full-span" data-action="open-feedback">🐞 Report Bug / Feedback</button>
          <button type="button" class="btn full-span" data-action="open-title">🏠 Return to Title Screen</button>
        </div>
      </div>
    `;
  }

  public openFieldCodex(initialTab?: 'bestiary' | 'lore' | 'atlas'): void {
    if (this.codexEl.open && !initialTab) {
      this.codexEl.close();
      return;
    }
    if (initialTab) this.codexTab = initialTab;
    this.controller.markCodexRead();
    this.renderFieldCodexModal();
    if (!this.codexEl.open) {
      this.codexEl.showModal();
    }
  }

  private renderFieldCodexModal(): void {
    const codex = this.controller.getCodex();
    const atlasSummary = this.controller.getCodexAtlasSummary();
    const isTown = this.controller.state.world.currentLocation.kind === 'town';
    const atlas = getSpriteAtlas();
    this.codexEl.setAttribute('aria-label', 'Expedition Field Codex and Bestiary');

    let tabBody = '';

    if (this.codexTab === 'bestiary') {
      const allEntries = Object.values(codex.bestiary).filter((e): e is CodexBestiaryEntry => Boolean(e));
      const filtered = allEntries
        .filter((e) => {
          const tpl = MONSTER_TEMPLATES[e.kind];
          if (!tpl) return false;
          if (this.codexBestiaryFilter === 'mastered') return e.tier >= 3;
          if (this.codexBestiaryFilter === 'undead') return Boolean(tpl.undead || tpl.unholy);
          if (this.codexBestiaryFilter === 'boss') return Boolean(tpl.boss || tpl.hitDice >= 4);
          return true;
        })
        .sort((a, b) => b.tier - a.tier || b.slain - a.slain || a.kind.localeCompare(b.kind));

      const unmasteredCount = allEntries.filter((e) => e.tier < 3).length;
      const researchCost = this.controller.getEffectivePrice(30);
      const researchBar = isTown && unmasteredCount > 0
        ? `<div class="town-row" style="background:rgba(28,22,46,0.75);border-color:#7d5cc6;margin-bottom:6px;">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#dcc2ff;">📚 Consult Town Scholars (${unmasteredCount} unmastered creature${unmasteredCount === 1 ? '' : 's'})</span>
              <span class="town-row-sub">Pay ${researchCost} GP to unlock full Tier 3 tactical weaknesses for up to 2 discovered species.</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-action="codex-research-town" ${this.controller.getAvailableTownGp() < researchCost ? 'disabled' : ''}>Research (${researchCost} GP)</button>
          </div>`
        : '';

      const filterBtns = `
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px;">
          <button type="button" class="btn btn-sm ${this.codexBestiaryFilter === 'all' ? 'active btn-gold' : ''}" data-action="codex-bestiary-filter" data-filter="all">All (${allEntries.length})</button>
          <button type="button" class="btn btn-sm ${this.codexBestiaryFilter === 'mastered' ? 'active btn-gold' : ''}" data-action="codex-bestiary-filter" data-filter="mastered">★★★ Mastered (${atlasSummary.bestiaryMastered})</button>
          <button type="button" class="btn btn-sm ${this.codexBestiaryFilter === 'undead' ? 'active btn-gold' : ''}" data-action="codex-bestiary-filter" data-filter="undead">Undead &amp; Unholy</button>
          <button type="button" class="btn btn-sm ${this.codexBestiaryFilter === 'boss' ? 'active btn-gold' : ''}" data-action="codex-bestiary-filter" data-filter="boss">Elites &amp; Bosses (4+ HD)</button>
        </div>
      `;

      const cardsHtml =
        filtered.length > 0
          ? filtered
              .map((entry) => {
                const tpl = MONSTER_TEMPLATES[entry.kind];
                if (!tpl) return '';
                const spKey = (entry.kind in atlas.canvases ? entry.kind : 'goblin') as keyof typeof atlas.canvases;
                const imgUrl = atlas.canvases[spKey]?.toDataURL() ?? '';
                const stars = entry.tier === 3 ? '★★★' : entry.tier === 2 ? '★★☆' : '★☆☆';
                const starColor = entry.tier === 3 ? '#ffd859' : entry.tier === 2 ? '#62e5ff' : '#8ea3c7';
                const fac = getFactionLabel(getDefaultFactionForKind(entry.kind));

                const statsLine =
                  entry.tier >= 2
                    ? `HD ${tpl.hitDice} (${tpl.hpDiceCount}d${tpl.hpDiceSides}${tpl.hpBonus ? `+${tpl.hpBonus}` : ''}) · AC ${tpl.ac} · ATK +${tpl.attackBonus} (1d${tpl.damageSides}${tpl.range > 1 ? ` · Rng ${tpl.range}` : ''}) · Morale ${tpl.morale} · ${tpl.xpValue} XP`
                    : `HD ~${tpl.hitDice} · AC ??? · Morale ??? · Slay or parley to study combat stats`;

                const tags: string[] = [];
                if (tpl.undead) tags.push(`<span class="pill-badge" style="border-color:#7ce2ff;color:#9ef0ff;">✝ Undead (Turnable)</span>`);
                if (tpl.large) tags.push(`<span class="pill-badge">Large</span>`);
                if (entry.tier >= 3) {
                  if (tpl.weakFire) tags.push(`<span class="pill-badge" style="border-color:#ff9447;color:#ffb978;">🔥 2× Fire Weakness</span>`);
                  if (tpl.fireImmune) tags.push(`<span class="pill-badge" style="border-color:#ff5c5c;color:#ff9e9e;">🔥 Fire Immune</span>`);
                  if (tpl.bluntVulnerable) tags.push(`<span class="pill-badge" style="border-color:#ffd859;color:#ffe699;">🔨 Use Blunt Weapons</span>`);
                  if (tpl.resistMundane === 'immune') tags.push(`<span class="pill-badge" style="border-color:#c89bff;color:#e0c2ff;">✨ Silver/Magic Required</span>`);
                  else if (tpl.resistMundane === 'half') tags.push(`<span class="pill-badge" style="border-color:#c89bff;color:#e0c2ff;">✨ Half Mundane DMG</span>`);
                  if (tpl.magicImmune) tags.push(`<span class="pill-badge" style="border-color:#ff5c5c;color:#ff9e9e;">🛡 Magic Immune</span>`);
                  if ((tpl.regenPerRound ?? 0) > 0) tags.push(`<span class="pill-badge" style="border-color:#69e38a;color:#9ef2b4;">♻ Regens ${tpl.regenPerRound}/r (Fire halts)</span>`);
                  if (tpl.special) tags.push(`<span class="pill-badge" style="border-color:#ff7a7a;color:#ffb4b4;">⚠ ${esc(tpl.special.replaceAll('_', ' '))}</span>`);
                }

                const tacticHint =
                  entry.tier >= 3
                    ? tpl.resistMundane
                      ? 'Tactic: Equip Silvered or enchanted weapons, Holy Water, or offensive spells.'
                      : tpl.weakFire || (tpl.regenPerRound ?? 0) > 0
                        ? 'Tactic: Keep Flasks of Oil or Fireball ready to exploit fire vulnerability / halt regeneration.'
                        : tpl.bluntVulnerable
                          ? 'Tactic: Swap to Maces, Hammers, or Clubs — edged blades barely scratch it.'
                          : tpl.undead
                            ? 'Tactic: Cleric Turn Undead and Holy Water devastate this foe; immune to Sleep & Morale breaks.'
                            : tpl.morale <= 7
                              ? 'Tactic: Low morale — focus down their leader or drop half the pack to break them.'
                              : 'Tactic: Disciplined fighter — use flanking, Sleep/Hold spells, and doorway chokepoints.'
                    : `Slay ${Math.max(1, 3 - entry.slain)} more, trigger a weakness in combat, or research an Ancient Library to Master (★★★).`;

                return `
                  <div class="town-row" style="background:#121926;border-left:3px solid ${starColor};align-items:flex-start;gap:10px;">
                    <img src="${imgUrl}" alt="${esc(tpl.name)}" width="36" height="36" style="image-rendering:pixelated;background:#0b101b;border:1px solid #354768;padding:2px;flex-shrink:0;" />
                    <div class="town-row-info" style="flex:1;min-inline-size:0;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="town-row-title" style="color:#f2f6ff;">${esc(tpl.name)} <span style="color:${starColor};font-size:11px;">${stars}</span></span>
                        <span style="font-size:11px;color:#8ea3c7;">${esc(fac)} · Slain: ${entry.slain}${entry.parleyed > 0 ? ` · Parley: ${entry.parleyed}` : ''}</span>
                      </div>
                      <div class="town-row-sub" style="color:#b7d0ee;">${esc(statsLine)}</div>
                      ${tags.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${tags.join('')}</div>` : ''}
                      <div class="town-row-sub" style="color:${entry.tier >= 3 ? '#9ef2b4' : '#8c9bb5'};margin-top:3px;">${esc(tacticHint)}</div>
                      <div class="town-row-sub" style="font-size:10.5px;color:#7386a6;">First sighted Day ${entry.firstSeenDay} · ${esc(entry.firstSeenWhere)}</div>
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<div class="town-row"><div class="town-row-info"><span class="town-row-sub">No creatures recorded in this category yet. Delve into dungeons and observe foes to fill your Bestiary!</span></div></div>`;

      tabBody = `${researchBar}${filterBtns}<div style="display:flex;flex-direction:column;gap:6px;">${cardsHtml}</div>`;
    } else if (this.codexTab === 'lore') {
      const catMeta: Record<string, { icon: string; label: string; color: string }> = {
        note: { icon: '📜', label: 'Clue / Note', color: '#ffd859' },
        vault: { icon: '🔐', label: 'Vault / Shortcut', color: '#62e5ff' },
        library: { icon: '📚', label: 'Archive', color: '#c89bff' },
        landmark: { icon: '🧭', label: 'Landmark', color: '#69e38a' },
        monolith: { icon: '⛩️', label: 'Shrine', color: '#ffae66' },
      };
      const filteredLore = codex.lore.filter(
        (l) => this.codexLoreFilter === 'all' || l.category === this.codexLoreFilter
      );
      const loreFilters = `
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px;">
          <button type="button" class="btn btn-sm ${this.codexLoreFilter === 'all' ? 'active btn-gold' : ''}" data-action="codex-lore-filter" data-filter="all">All (${codex.lore.length})</button>
          <button type="button" class="btn btn-sm ${this.codexLoreFilter === 'note' ? 'active btn-gold' : ''}" data-action="codex-lore-filter" data-filter="note">📜 Clues</button>
          <button type="button" class="btn btn-sm ${this.codexLoreFilter === 'vault' ? 'active btn-gold' : ''}" data-action="codex-lore-filter" data-filter="vault">🔐 Vaults &amp; Shafts</button>
          <button type="button" class="btn btn-sm ${this.codexLoreFilter === 'library' ? 'active btn-gold' : ''}" data-action="codex-lore-filter" data-filter="library">📚 Libraries</button>
          <button type="button" class="btn btn-sm ${this.codexLoreFilter === 'landmark' ? 'active btn-gold' : ''}" data-action="codex-lore-filter" data-filter="landmark">🧭 Landmarks</button>
          <button type="button" class="btn btn-sm ${this.codexLoreFilter === 'monolith' ? 'active btn-gold' : ''}" data-action="codex-lore-filter" data-filter="monolith">⛩️ Shrines</button>
        </div>
      `;
      const loreHtml =
        filteredLore.length > 0
          ? filteredLore
              .map((l) => {
                const m = catMeta[l.category] ?? catMeta.note;
                return `
                  <div class="town-row" style="background:#121926;border-left:3px solid ${m.color};">
                    <div class="town-row-info" style="width:100%;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="town-row-title" style="color:${m.color};">${m.icon} ${esc(l.title)}</span>
                        <span class="pill-badge">Day ${l.day} · ${esc(l.locationLabel)}</span>
                      </div>
                      <span class="town-row-sub" style="color:#dbe6f7;line-height:1.45;margin-top:3px;">${esc(l.body)}</span>
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<div class="town-row"><div class="town-row-info"><span class="town-row-sub">No field notes recorded in this category yet. Read dungeon notes, examine shrines, unlock vaults, and explore landmarks to build your expedition journal!</span></div></div>`;
      tabBody = `${loreFilters}<div style="display:flex;flex-direction:column;gap:6px;">${loreHtml}</div>`;
    } else {
      const s = codex.stats;
      const biomesHtml =
        codex.discoveredBiomes.length > 0
          ? codex.discoveredBiomes
              .map((bId) => {
                const b = BIOMES[bId];
                if (!b) return '';
                return `
                  <div class="town-row" style="background:#121926;border-left:3px solid #62e5ff;">
                    <div class="town-row-info">
                      <span class="town-row-title" style="color:#9ef0ff;">${esc(b.label)}</span>
                      <span class="town-row-sub">${esc(b.biomeRuleLabel)}</span>
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<div class="town-row"><div class="town-row-info"><span class="town-row-sub">Enter any dungeon to record its biome hazards &amp; architectural traits.</span></div></div>`;

      tabBody = `
        <div class="town-row" style="background:#121b2d;border-color:#44628d;">
          <div class="town-row-info" style="width:100%;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="town-row-title" style="color:#ffd859;">🗺 Overworld Cartography</span>
              <span class="pill-badge">${atlasSummary.mappedPct}% Charted (${atlasSummary.revealedHexes}/${atlasSummary.totalHexes} hexes)</span>
            </div>
            <div class="build-progress-wrap" style="margin-top:5px;">
              <div class="build-progress-track"><div class="build-progress-fill" style="width:${atlasSummary.mappedPct}%;background:var(--accent-gold);"></div></div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px;font-size:11.5px;color:#b8d4ff;">
              <span>Dungeons Found: <strong>${atlasSummary.dungeonsDiscovered}/${atlasSummary.totalDungeons}</strong></span>
              <span>Pacified: <strong>${atlasSummary.dungeonsPacified}</strong></span>
              <span>Landmarks Visited: <strong>${atlasSummary.poisVisited}/${atlasSummary.totalPois}</strong></span>
              <span>Bestiary: <strong>${atlasSummary.bestiaryDiscovered}/${atlasSummary.totalMonsters}</strong> (${atlasSummary.bestiaryMastered} Mastered)</span>
            </div>
          </div>
        </div>
        <div class="section-title">Dungeon Architecture &amp; Fieldcraft Feats</div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#62e5ff;">${s.secretDoorsFound}</span><span class="town-row-sub">Secret Doors Found</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#ffd859;">${s.crackedWallsBreached}</span><span class="town-row-sub">Cracked Walls Breached</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#c89bff;">${s.secretVaultsUnlocked}</span><span class="town-row-sub">Sealed Vaults Unbarred</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#69e38a;">${s.shortcutsOpened}</span><span class="town-row-sub">Rope-Shafts Unlocked</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#dcc2ff;">${s.librariesStudied}</span><span class="town-row-sub">Libraries Studied</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#ffae66;">${s.shrinesExamined}</span><span class="town-row-sub">Shrines Examined</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#9ef2b4;">${s.odditiesExplored ?? 0}</span><span class="town-row-sub">Oddities Explored</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#ffd859;">${s.hexesSurveyed ?? 0}</span><span class="town-row-sub">Hexes Surveyed</span></div></div>
          <div class="town-row" style="background:#121926;padding:7px 9px;"><div class="town-row-info"><span class="town-row-title" style="color:#c89bff;">${s.ghostedEncounters ?? 0}</span><span class="town-row-sub">Ghosted Heists</span></div></div>
        </div>
        <div class="section-title">Cartographer’s Guild Milestones</div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          ${CARTOGRAPHY_MILESTONES.map((m) => {
            const owState = this.controller.getOverworldState();
            const claimed = Boolean(owState.claimedCartographyTiers?.includes(m.pct));
            const reached = atlasSummary.mappedPct >= m.pct;
            return `
              <div class="town-row" style="background:#121926;border-left:3px solid ${claimed ? '#69e38a' : reached ? '#ffd859' : '#354768'};">
                <div class="town-row-info">
                  <span class="town-row-title" style="color:${claimed ? '#8cf2a7' : reached ? '#ffd859' : '#b8c9e0'};">${m.pct}% — ${esc(m.title)}</span>
                  <span class="town-row-sub">+${m.rewardGp} GP · +${m.rewardXpEach} XP/hero · +${m.rangerRep} Rangers · +${m.crownRep} Crown</span>
                </div>
                ${
                  claimed
                    ? '<span class="pill-badge" style="color:#8cf2a7;border-color:#69e38a;">CLAIMED ✓</span>'
                    : reached
                      ? `<button type="button" class="btn btn-sm btn-gold" data-action="codex-claim-cartography" data-pct="${m.pct}">Claim Bounty</button>`
                      : `<span class="pill-badge">${atlasSummary.mappedPct}/${m.pct}%</span>`
                }
              </div>
            `;
          }).join('')}
        </div>
        <div class="section-title">Discovered Biomes (${codex.discoveredBiomes.length}/${Object.keys(BIOMES).length})</div>
        <div style="display:flex;flex-direction:column;gap:5px;">${biomesHtml}</div>
      `;
    }

    this.setDialogHtmlPreservingScroll(this.codexEl, `
      <div class="dialog-shell" style="max-inline-size:690px;">
        <div class="panel-header">
          <span>📖 EXPEDITION FIELD CODEX &amp; BESTIARY [B]</span>
          <button type="button" class="btn btn-sm" data-action="close-codex">Close [Esc]</button>
        </div>
        <div style="display:flex;gap:6px;padding:8px 12px 0;border-bottom:1px solid #2a3954;">
          <button type="button" class="btn btn-sm ${this.codexTab === 'bestiary' ? 'active btn-gold' : ''}" data-action="codex-tab" data-tab="bestiary">🐉 Bestiary (${atlasSummary.bestiaryDiscovered}/${atlasSummary.totalMonsters})</button>
          <button type="button" class="btn btn-sm ${this.codexTab === 'lore' ? 'active btn-gold' : ''}" data-action="codex-tab" data-tab="lore">📜 Field Notes (${codex.lore.length})</button>
          <button type="button" class="btn btn-sm ${this.codexTab === 'atlas' ? 'active btn-gold' : ''}" data-action="codex-tab" data-tab="atlas">🗺 Atlas (${atlasSummary.mappedPct}%)</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:6px;max-block-size:70vh;overflow-y:auto;">
          ${tabBody}
        </div>
        <div class="lu-footer" style="justify-content:space-between;align-items:center;">
          <span style="font-size:11px;color:#8ea3c7;">Knowledge is earned through delving, combat observation, libraries &amp; exploration</span>
          <button type="button" class="btn btn-gold" data-action="close-codex">Close Codex [B]</button>
        </div>
      </div>
    `);
  }

  public openChronicleDialog(): void {
    const state = this.controller.state;
    const cal = getCalendarDate(state.world.day);
    const fame = this.controller.getPartyFameTitle();
    const entries = state.world.chronicle ?? [];
    const bossesCleared = Object.values(state.world.dungeons).filter((d) => d.bossDefeated).length;
    const totalDungeons = Object.keys(state.world.dungeons).length;
    const fallen = state.fallen ?? [];

    const catBadge: Record<string, { icon: string; color: string }> = {
      victory: { icon: '🏆', color: '#ffd859' },
      fallen: { icon: '🕯️', color: '#ff8585' },
      town: { icon: '🏛️', color: '#7ce2ff' },
      world: { icon: '🗺️', color: '#8cf2cc' },
      hero: { icon: '⚔️', color: '#d8b4ff' },
    };

    const entriesHtml =
      entries.length > 0
        ? entries
            .map((e) => {
              const b = catBadge[e.category] ?? { icon: '📰', color: '#d4c39a' };
              return `
                <div class="town-row" style="background:#141a26;border-left:3px solid ${b.color};">
                  <div class="town-row-info">
                    <span class="town-row-title" style="color:${b.color};">${b.icon} ${esc(e.headline)} <span class="pill-badge">${esc(e.dateLabel)}</span></span>
                    <span class="town-row-sub">${esc(e.body)}</span>
                  </div>
                </div>`;
            })
            .join('')
        : `<div class="town-row"><div class="town-row-info"><span class="town-row-title">First Edition Pending</span><span class="town-row-sub">Clear a dungeon boss, crush a raider war-band, win a festival tourney, or explore the Sea of Dread to make front-page news!</span></div></div>`;

    const fallenHtml =
      fallen.length > 0
        ? fallen
            .map((f) => {
              const chronHtml =
                f.chronicle && f.chronicle.length > 0
                  ? `<div style="margin-top:4px;padding-left:8px;border-left:2px solid #5a2f36;font-size:10.5px;color:#c7a6ab;display:flex;flex-direction:column;gap:2px;">
                      ${f.chronicle
                        .slice(-4)
                        .map((c) => `<span>Day ${c.day}: ${esc(c.text)}</span>`)
                        .join('')}
                    </div>`
                  : '';
              return `
                <div class="town-row" style="background:#1a1317;border-color:#5a2f36;">
                  <div class="town-row-info">
                    <span class="town-row-title" style="color:#ff9e9e;">🕯️ ${esc(f.name)}${f.epithet ? ` <span style="color:#ffd859;">${esc(f.epithet)}</span>` : ''} — ${esc(f.roleLabel)} Lv ${f.level}${f.backstoryTitle ? ` <span class="pill-badge">${esc(f.backstoryTitle)}</span>` : ''}</span>
                    <span class="town-row-sub">Slain by ${esc(f.causeOfDeath)} · ${esc(f.dungeonName)} (Floor ${f.floorDepth}) · Day ${f.day}</span>
                    ${f.bio ? `<span class="town-row-sub" style="color:#e6d7b0;font-style:italic;">“${esc(f.bio)}”</span>` : ''}
                    ${
                      f.bondTitle
                        ? `<span class="town-row-sub" style="color:${f.bondFulfilled ? '#8cf2a7' : '#d2a6a6'};">${f.bondFulfilled ? `★ Fulfilled Ambition: ${esc(f.bondTitle)}` : `Unfulfilled Ambition: ${esc(f.bondTitle)}`}</span>`
                        : ''
                    }
                    ${chronHtml}
                  </div>
                </div>`;
            })
            .join('')
        : `<div class="town-row-sub" style="padding:4px 2px;">No comrades lost yet — may your torches burn long.</div>`;

    this.chronicleEl.setAttribute('aria-label', 'The Karameikan Herald and Memorial Ledger');
    this.chronicleEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:660px;">
        <div class="panel-header">
          <span>📰 THE KARAMEIKAN HERALD &amp; MEMORIAL LEDGER</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">Close [Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:8px;max-block-size:74vh;overflow-y:auto;">
          <div class="town-row" style="background:linear-gradient(90deg,#241d11,#171e2e);border-color:#d4b362;">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#ffd859;font-size:13px;">${esc(fame.title)} <span class="pill-badge">Fame ${fame.score}</span></span>
              <span class="town-row-sub">${esc(fame.subtitle)}</span>
              <span class="town-row-sub" style="color:#a9c5e0;">Edition: ${esc(cal.formattedDate)} · Dungeons Pacified: ${bossesCleared}/${totalDungeons} · Fallen Comrades: ${fallen.length}</span>
            </div>
          </div>
          <div class="section-title">Front-Page Dispatches (${entries.length})</div>
          ${entriesHtml}
          <div class="section-title" style="color:#ff9e9e;">Hall of the Fallen — Memorial Ledger (${fallen.length})</div>
          ${fallenHtml}
        </div>
        <div class="lu-footer">
          <button type="button" class="btn btn-gold" data-action="close-chronicle">Close Herald</button>
        </div>
      </div>
    `;
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  public showLootModal(info: LootAcquiredInfo): void {
    this.activeLockInfo = null;
    this.activeLootInfo = info;
    delete this.lootEl.dataset.mode;
    this.lootEl.setAttribute('aria-label', info.title || 'Treasure and Spoils Acquired');
    this.renderLootModal();
    if (!this.lootEl.open) {
      this.lootEl.showModal();
    }
  }

  public showDiscoveryModal(info: DiscoveryModalInfo): void {
    this.activeLockInfo = null;
    this.activeLootInfo = null;
    delete this.lootEl.dataset.mode;
    this.lootEl.setAttribute('aria-label', info.title || info.eyebrow || 'Discovery');
    const themeClass = info.tone === 'magic' ? 'loot-theme-magic' : 'loot-theme-gold';
    const accentColor =
      info.tone === 'good'
        ? '#69e38a'
        : info.tone === 'magic'
          ? '#c89bff'
          : info.tone === 'warn'
            ? '#ff9d5c'
            : '#ffd859';
    const effectsHtml =
      info.effects.length > 0
        ? `
          <div style="display:flex;flex-direction:column;gap:5px;margin-top:4px;">
            ${info.effects
              .map(
                (eff) =>
                  `<div style="padding:6px 9px;background:rgba(16,25,40,0.92);border-left:3px solid ${accentColor};font-size:12px;color:#e8f2ff;">✦ ${esc(eff)}</div>`
              )
              .join('')}
          </div>
        `
        : '';

    this.lootEl.className = `retro-dialog loot-dialog ${themeClass}`;
    this.lootEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:520px;">
        <div class="panel-header loot-header">
          <span>${esc(info.eyebrow)}</span>
          <button type="button" class="btn btn-sm" data-action="loot-close">[Esc]</button>
        </div>
        <div class="loot-body" style="display:flex;flex-direction:column;gap:10px;">
          <div class="loot-banner-row" style="align-items:center;">
            <div style="inline-size:44px;block-size:44px;display:flex;align-items:center;justify-content:center;font-size:26px;background:#121a2b;border:1px solid ${accentColor};flex-shrink:0;">${info.icon}</div>
            <div class="loot-banner-text">
              <div class="loot-title" style="color:${accentColor};">${esc(info.title)}</div>
            </div>
          </div>
          <p style="margin:0;font-size:12.5px;line-height:1.5;color:#dbe6f7;">${esc(info.body)}</p>
          ${effectsHtml}
        </div>
        <div class="lu-footer" style="justify-content:flex-end;">
          <button type="button" class="btn btn-gold" data-action="loot-close">Continue [Space]</button>
        </div>
      </div>
    `;
    if (!this.lootEl.open) {
      this.lootEl.showModal();
    }
  }

  public openRetreatConfirmDialog(): void {
    const state = this.controller.state;
    if (!state.combat.active || state.combat.phase !== 'party') return;

    const ret = this.controller.getRetreatPreview();
    this.activeLockInfo = null;
    this.activeLootInfo = null;
    this.lootEl.dataset.mode = 'retreat-confirm';
    this.lootEl.setAttribute('aria-label', 'Confirm Combat Retreat');

    const chanceColor =
      ret.chancePct >= 70 ? '#69e38a' : ret.chancePct >= 45 ? '#ffd859' : '#ff6b6b';
    const encLabel =
      ret.encTier === 'light'
        ? 'Light Load'
        : ret.encTier === 'heavy'
          ? 'Heavy Load'
          : 'Overloaded';

    const factorPills: string[] = [];
    if (ret.allIncapacitated) {
      factorPills.push(`<span style="padding:2px 7px;background:rgba(105,227,138,0.14);border:1px solid #69e38a;color:#9ef2b4;font-size:11px;">100% — All Foes Incapacitated</span>`);
    } else {
      factorPills.push(`<span style="padding:2px 7px;background:rgba(255,255,255,0.06);border:1px solid #41557a;color:#dbe6f7;font-size:11px;">Base ${ret.basePct}% (${encLabel})</span>`);
      if (ret.adjacentFoes > 0) {
        factorPills.push(`<span style="padding:2px 7px;background:rgba(255,92,92,0.14);border:1px solid #d9534f;color:#ff9e9e;font-size:11px;">-${Math.min(40, ret.adjacentFoes * 10)}% (${ret.adjacentFoes} Adjacent)</span>`);
      }
      if (ret.hasBossPursuer) {
        factorPills.push(`<span style="padding:2px 7px;background:rgba(255,92,92,0.14);border:1px solid #d9534f;color:#ff9e9e;font-size:11px;">-15% Boss/Elite</span>`);
      }
      if (ret.outnumbered) {
        factorPills.push(`<span style="padding:2px 7px;background:rgba(255,92,92,0.14);border:1px solid #d9534f;color:#ff9e9e;font-size:11px;">-10% Outnumbered</span>`);
      }
      if (ret.scoutBonus) {
        factorPills.push(`<span style="padding:2px 7px;background:rgba(105,227,138,0.14);border:1px solid #56c271;color:#9ef2b4;font-size:11px;">+15% Scout (${esc(ret.scoutReason ?? 'Point')})</span>`);
      }
    }

    const partingHtml =
      ret.adjacentFoes > 0
        ? `<div style="padding:7px 10px;background:rgba(110,20,24,0.45);border-left:3px solid #ff5c5c;font-size:12px;color:#ffd0d0;line-height:1.45;">
            <strong style="color:#ff8484;">⚠ IMMEDIATE PARTING BLOWS (${ret.adjacentFoes}):</strong>
            ${esc(ret.adjacentFoeNames.join(', '))} will strike at <strong>+2 ATK</strong> as you turn your back — <strong>Shield AC &amp; Shield Splintering disabled</strong>!
          </div>`
        : `<div style="padding:6px 10px;background:rgba(24,52,38,0.4);border-left:3px solid #69e38a;font-size:12px;color:#b8f0c8;">
            ✓ No adjacent melee foes — <strong>0 parting blows</strong>.
          </div>`;

    const failHtml = !ret.allIncapacitated
      ? `<div style="padding:6px 10px;background:rgba(70,36,16,0.45);border-left:3px solid #ff9d5c;font-size:12px;color:#ffd9ba;line-height:1.4;">
          <strong>If Escape Fails (&gt; ${ret.chancePct}%):</strong> Pursuers cut off your exit! Party forfeits the rest of the round and enemies act immediately.
        </div>`
      : '';

    const successItems: string[] = [];
    if (ret.isWilderness) {
      successItems.push('Break free back to the overworld trail.');
    } else {
      successItems.push('Fall back <strong>~6–8 tiles</strong> along your explored path toward the entry stairs (surviving foes remain <strong>alert</strong>).');
    }
    if (ret.dropKind === 'gold' && ret.estDropGold > 0) {
      successItems.push(`Drop <strong>${ret.estDropGold} GP</strong> to distract intelligent pursuers.`);
    } else if (ret.dropKind === 'rations' && ret.dropRationsMax > 0) {
      const rSpan =
        ret.dropRationsMin === ret.dropRationsMax
          ? `${ret.dropRationsMax}`
          : `${ret.dropRationsMin}–${ret.dropRationsMax}`;
      successItems.push(`Drop <strong>${rSpan} Ration${ret.dropRationsMax === 1 ? '' : 's'}</strong> to distract pursuers.`);
    }
    if (ret.torchBurn > 0) {
      successItems.push(`Burn <strong>-${ret.torchBurn}T torchlight</strong> during the panicked flight.`);
    }
    if (ret.streakLost > 0) {
      successItems.push(`Break your Delve Streak (<strong>${esc(ret.streakLabel ?? `${ret.streakLost}`)} → 0</strong>).`);
    }
    if (ret.hirelingMoraleHit) {
      successItems.push('Shaken retreat: non-hound Hireling morale <strong>-1</strong>.');
    }

    const stairsTipHtml = ret.onStairsUp
      ? `<div style="padding:6px 10px;background:rgba(66,52,16,0.5);border-left:3px solid #ffd859;font-size:11.5px;color:#ffe9a3;">
          ★ Tip: You are standing on the entry stairs — press <strong>[E]</strong> for a direct Fighting Stair Retreat instead!
        </div>`
      : '';

    this.lootEl.className = 'retro-dialog loot-dialog loot-theme-boss';
    this.lootEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:520px;">
        <div class="panel-header loot-header">
          <span>⚔ RETREAT — ARE YOU SURE?</span>
          <button type="button" class="btn btn-sm" data-action="loot-close">[Esc]</button>
        </div>
        <div class="loot-body" style="display:flex;flex-direction:column;gap:9px;">
          <div style="font-size:13.5px;font-weight:700;color:#ffe6e6;">Are you sure you want to retreat from combat?</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px;background:rgba(14,21,34,0.92);border:1px solid #354768;">
            <div>
              <div style="font-size:11px;letter-spacing:0.08em;color:#93a8cc;text-transform:uppercase;">Contested B/X Escape Odds</div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;">${factorPills.join('')}</div>
            </div>
            <div style="font-size:28px;font-weight:700;color:${chanceColor};flex-shrink:0;padding-left:6px;">${ret.chancePct}%</div>
          </div>
          ${partingHtml}
          ${failHtml}
          <div style="padding:7px 10px;background:rgba(16,25,40,0.92);border-left:3px solid #7aa7e8;font-size:12px;color:#dbe6f7;line-height:1.45;">
            <div style="font-weight:700;color:#9cc2ff;margin-bottom:4px;">On Successful Escape (≤ ${ret.chancePct}%):</div>
            <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:3px;">
              ${successItems.map((s) => `<li>${s}</li>`).join('')}
            </ul>
          </div>
          ${stairsTipHtml}
        </div>
        <div class="lu-footer" style="justify-content:space-between;">
          <button type="button" class="btn" data-action="loot-close">[Esc] Cancel — Stand &amp; Fight</button>
          <button type="button" class="btn btn-danger" data-action="combat-retreat-confirm">[R / Enter] Yes, Retreat (${ret.chancePct}%)</button>
        </div>
      </div>
    `;
    if (!this.lootEl.open) {
      this.lootEl.showModal();
    }
  }

  public openStairRetreatConfirmDialog(preview: StairRetreatPreview): void {
    this.activeLockInfo = null;
    this.activeLootInfo = null;
    this.lootEl.dataset.mode = 'stair-retreat-confirm';
    this.lootEl.setAttribute('aria-label', 'Confirm Fighting Stair Retreat');

    const threatRows = preview.partingThreats
      .map((t) => {
        const lowHp = t.targetHp <= Math.max(2, Math.floor(t.targetMaxHp * 0.4));
        const modStr = t.partingMod === 0 ? '+0 ATK (Overloaded)' : `${t.partingMod} ATK`;
        return `<li><strong>${esc(t.monsterName)}</strong> strikes <strong>${esc(t.targetName)}</strong> (<span style="color:${lowHp ? '#ff7a7a' : '#dbe6f7'};">${t.targetHp}/${t.targetMaxHp} HP</span> · ${modStr})</li>`;
      })
      .join('');

    const partingHtml =
      preview.partingThreats.length > 0
        ? `<div style="padding:8px 10px;background:rgba(110,20,24,0.45);border-left:3px solid #ff5c5c;font-size:12px;color:#ffd0d0;line-height:1.45;">
            <div style="font-weight:700;color:#ff8484;margin-bottom:4px;">⚠ REARGUARD PARTING BLOWS (${preview.partingThreats.length}):</div>
            <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:3px;">${threatRows}</ul>
            <div style="margin-top:5px;font-size:11px;color:#ffb4b4;">Any rearguard ally dropped to 0 HP will be ${this.controller.state.world.forgivingMode ? 'knocked Unconscious [KO]' : 'SLAIN on the stairs'}!</div>
          </div>`
        : '';

    const goldHtml =
      preview.estDropGold > 0
        ? `<div style="padding:7px 10px;background:rgba(70,36,16,0.45);border-left:3px solid #ff9d5c;font-size:12px;color:#ffd9ba;">
            <strong>⚠ OVERLOADED:</strong> You will drop <strong>${preview.estDropGold} GP</strong> (20% haul) on the stairwell to escape!
          </div>`
        : '';

    this.lootEl.className = 'retro-dialog loot-dialog loot-theme-boss';
    this.lootEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:520px;">
        <div class="panel-header loot-header">
          <span>⚔ FLEE UP STAIRS — ARE YOU SURE?</span>
          <button type="button" class="btn btn-sm" data-action="loot-close">[Esc]</button>
        </div>
        <div class="loot-body" style="display:flex;flex-direction:column;gap:9px;">
          <div style="font-size:13px;color:#ffe6e6;line-height:1.45;">
            Bolt out of combat to <strong>${esc(preview.destinationLabel)}</strong> now? Allies still engaged with enemies will take immediate parting blows!
          </div>
          ${partingHtml}
          ${goldHtml}
        </div>
        <div class="lu-footer" style="justify-content:space-between;">
          <button type="button" class="btn" data-action="loot-close">[Esc] Cancel — Hold Ground</button>
          <button type="button" class="btn btn-danger" data-action="combat-stair-retreat-confirm">[E / Enter] Yes, Bolt Up Stairs</button>
        </div>
      </div>
    `;
    if (!this.lootEl.open) {
      this.lootEl.showModal();
    }
  }

  public openLockActionDialog(info: LockInteractionInfo): void {
    this.activeLootInfo = null;
    this.activeLockInfo = info;
    this.lootEl.dataset.mode = 'lock-action';
    this.lootEl.setAttribute('aria-label', info.title);

    const hasDangerWarning = info.statusWarnings.some((w) => w.includes('TRAP') || w.includes('JAMMED'));
    const themeClass = hasDangerWarning ? 'loot-theme-boss' : 'loot-theme-gold';
    const headerIcon = info.targetKind === 'door' ? '🚪' : '🗝';

    const warningsHtml =
      info.statusWarnings.length > 0
        ? `<div style="display:flex;flex-direction:column;gap:6px;">
            ${info.statusWarnings
              .map((w) => {
                const isTrap = w.includes('TRAP');
                const borderColor = isTrap ? '#ff5c5c' : '#ff9d5c';
                const bg = isTrap ? 'rgba(110,20,24,0.45)' : 'rgba(70,36,16,0.45)';
                const fg = isTrap ? '#ffd0d0' : '#ffe1bd';
                return `<div style="padding:7px 10px;background:${bg};border-left:3px solid ${borderColor};font-size:12px;color:${fg};line-height:1.4;">${esc(w)}</div>`;
              })
              .join('')}
          </div>`
        : '';

    let hotkeyNum = 0;
    const optionsHtml = info.options
      .map((opt) => {
        const disabled = Boolean(opt.disabled);
        const keyBadge = disabled ? '—' : String(++hotkeyNum);
        const borderColor = disabled
          ? '#2b364d'
          : opt.tone === 'gold'
            ? '#c9a23f'
            : opt.tone === 'magic'
              ? '#9b72e6'
              : opt.tone === 'danger'
                ? '#c44b4b'
                : '#41557a';
        const tagBg = disabled
          ? 'rgba(255,255,255,0.05)'
          : opt.tone === 'gold'
            ? 'rgba(255,216,89,0.14)'
            : opt.tone === 'magic'
              ? 'rgba(190,145,255,0.16)'
              : opt.tone === 'danger'
                ? 'rgba(255,92,92,0.16)'
                : 'rgba(122,167,232,0.14)';
        const tagFg = disabled
          ? '#7f8da6'
          : opt.tone === 'gold'
            ? '#ffe07a'
            : opt.tone === 'magic'
              ? '#dcc2ff'
              : opt.tone === 'danger'
                ? '#ff9e9e'
                : '#b8d4ff';
        return `
          <button
            type="button"
            class="btn btn-choice-card"
            data-action="lock-action-pick"
            data-lock-method="${opt.method}"
            ${disabled ? 'disabled' : ''}
            style="display:flex;flex-direction:column;align-items:stretch;gap:4px;text-align:left;padding:9px 11px;border:1px solid ${borderColor};background:${disabled ? 'rgba(16,21,32,0.65)' : 'rgba(15,23,38,0.94)'};opacity:${disabled ? '0.58' : '1'};"
          >
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;min-inline-size:0;">
              <span style="flex:1 1 auto;min-inline-size:0;font-size:13px;font-weight:700;line-height:1.3;color:${disabled ? '#8c9bb5' : '#f2f6ff'};">
                <span style="display:inline-block;min-width:22px;color:${tagFg};">[${keyBadge}]</span>
                ${esc(opt.label)}
              </span>
              <span style="flex-shrink:0;padding:2px 7px;background:${tagBg};border:1px solid ${borderColor};color:${tagFg};font-size:11px;white-space:nowrap;">${esc(opt.tag)}</span>
            </div>
            <div style="font-size:11.5px;color:${disabled ? '#7f8da6' : '#b7c7e2'};line-height:1.38;padding-left:26px;white-space:normal;overflow-wrap:break-word;">
              ${esc(opt.detail)}
            </div>
          </button>
        `;
      })
      .join('');

    this.lootEl.className = `retro-dialog loot-dialog ${themeClass}`;
    this.lootEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:540px;">
        <div class="panel-header loot-header">
          <span>${headerIcon} ${esc(info.title.toUpperCase())}</span>
          <button type="button" class="btn btn-sm" data-action="loot-close">[Esc]</button>
        </div>
        <div class="loot-body" style="display:flex;flex-direction:column;gap:9px;">
          <div style="font-size:12.5px;color:#dbe6f7;line-height:1.45;">${esc(info.subtitle)}</div>
          ${warningsHtml}
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${optionsHtml}
          </div>
        </div>
        <div class="lu-footer" style="justify-content:space-between;align-items:center;">
          <span style="font-size:11px;color:#8ea3c7;">${isMobileTouchUi() ? 'Tap an option above or Leave' : `Press [1]–[${Math.max(1, hotkeyNum)}] to act or [Esc] to step back`}</span>
          <button type="button" class="btn" data-action="loot-close">[Esc] Leave It</button>
        </div>
      </div>
    `;
    if (!this.lootEl.open) {
      this.lootEl.showModal();
    }
  }

  public chooseLockActionByIndex(zeroIdx: number): void {
    const info = this.activeLockInfo;
    if (!info) return;
    const enabled = info.options.filter((opt) => !opt.disabled);
    const chosen = enabled[zeroIdx];
    if (!chosen) return;
    this.activeLockInfo = null;
    delete this.lootEl.dataset.mode;
    if (this.lootEl.open) this.lootEl.close();
    this.controller.resolveLockAction(info, chosen.method);
  }

  public openOddityActionDialog(info: OddityInteractionInfo): void {
    this.activeLootInfo = null;
    this.activeLockInfo = null;
    this.activeOddityInfo = info;
    this.lootEl.dataset.mode = 'oddity-action';
    this.lootEl.setAttribute('aria-label', info.title);

    const probedHtml = info.probedHint
      ? `<div style="padding:7px 10px;background:rgba(16,42,56,0.75);border-left:3px solid #62e5ff;font-size:12px;color:#d6f7ff;line-height:1.45;">
          <strong style="color:#62e5ff;">✦ TESTED &amp; PROBED:</strong> ${esc(info.probedHint)}
        </div>`
      : '';

    let hotkeyNum = 0;
    const optionsHtml = info.options
      .map((opt) => {
        const disabled = Boolean(opt.disabled);
        const keyBadge = disabled ? '—' : String(++hotkeyNum);
        const borderColor = disabled ? '#2b364d' : '#41557a';
        const tagBg = disabled ? 'rgba(255,255,255,0.05)' : 'rgba(122,167,232,0.12)';
        const tagFg = disabled ? '#7f8da6' : '#b8d4ff';
        const cleanTag = sanitizeChoiceTag(opt.tag);
        return `
          <button
            type="button"
            class="btn btn-choice-card"
            data-action="oddity-action-pick"
            data-oddity-action-id="${esc(opt.actionId)}"
            ${disabled ? 'disabled' : ''}
            style="display:flex;flex-direction:column;align-items:stretch;gap:4px;text-align:left;padding:9px 11px;border:1px solid ${borderColor};background:${disabled ? 'rgba(16,21,32,0.65)' : 'rgba(15,23,38,0.94)'};opacity:${disabled ? '0.58' : '1'};"
          >
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;min-inline-size:0;">
              <span style="flex:1 1 auto;min-inline-size:0;font-size:13px;font-weight:700;line-height:1.3;color:${disabled ? '#8c9bb5' : '#f2f6ff'};">
                <span style="display:inline-block;min-width:22px;color:${tagFg};">[${keyBadge}]</span>
                ${esc(opt.label)}
              </span>
              ${cleanTag ? `<span style="flex-shrink:0;padding:2px 7px;background:${tagBg};border:1px solid ${borderColor};color:${tagFg};font-size:11px;white-space:nowrap;">${esc(cleanTag)}</span>` : ''}
            </div>
            <div style="font-size:11.5px;color:${disabled ? '#7f8da6' : '#b7c7e2'};line-height:1.38;padding-left:26px;white-space:normal;overflow-wrap:break-word;">
              ${esc(opt.detail)}
            </div>
          </button>
        `;
      })
      .join('');

    this.lootEl.className = 'retro-dialog loot-dialog loot-theme-magic';
    this.lootEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:560px;">
        <div class="panel-header loot-header">
          <span>${info.icon} ${esc(info.title.toUpperCase())}</span>
          <button type="button" class="btn btn-sm" data-action="loot-close">[Esc]</button>
        </div>
        <div class="loot-body" style="display:flex;flex-direction:column;gap:9px;">
          <div style="font-size:12.5px;color:#dbe6f7;line-height:1.5;">${esc(info.description)}</div>
          ${probedHtml}
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${optionsHtml}
          </div>
        </div>
        <div class="lu-footer" style="justify-content:space-between;align-items:center;">
          <span style="font-size:11px;color:#8ea3c7;">${isMobileTouchUi() ? 'Tap an option above or Leave' : `Press [1]–[${Math.max(1, hotkeyNum)}] to act or [Esc] to step back`}</span>
          <button type="button" class="btn" data-action="loot-close">[Esc] Leave It Alone</button>
        </div>
      </div>
    `;
    if (!this.lootEl.open) {
      this.lootEl.showModal();
    }
  }

  public chooseOddityActionByIndex(zeroIdx: number): void {
    const info = this.activeOddityInfo;
    if (!info) return;
    const enabled = info.options.filter((opt) => !opt.disabled);
    const chosen = enabled[zeroIdx];
    if (!chosen) return;
    this.activeOddityInfo = null;
    delete this.lootEl.dataset.mode;
    if (this.lootEl.open) this.lootEl.close();
    this.controller.resolveOddityAction(info.propId, chosen.actionId);
  }

  private renderLootModal(): void {
    const info = this.activeLootInfo;
    if (!info) return;
    const state = this.controller.state;
    const atlas = getSpriteAtlas();
    const enc = computePartyEncumbrance(state);

    const hasMagicOrBook =
      info.kind === 'library' ||
      info.items.some((i) => !i.identified || i.category === 'scroll' || Boolean(i.spellbookSpells?.length));
    const themeClass =
      info.kind === 'boss' ? 'loot-theme-boss' : hasMagicOrBook ? 'loot-theme-magic' : 'loot-theme-gold';
    const iconKey =
      info.kind === 'library' ? 'prop_library' : info.kind === 'boss' ? 'wight' : 'chest_open';
    const iconUrl = atlas.canvases[iconKey]?.toDataURL() ?? atlas.canvases.chest_open.toDataURL();

    const questHtml =
      info.questCompletedTitles && info.questCompletedTitles.length > 0
        ? info.questCompletedTitles
            .map(
              (qt) =>
                `<div class="loot-quest-banner">★ QUEST OBJECTIVE COMPLETE: <strong>${esc(qt)}</strong> — Return to Town to claim your reward!</div>`
            )
            .join('')
        : '';

    const bossHtml =
      info.bossNames && info.bossNames.length > 0
        ? `
          <div class="loot-section">
            <div class="lu-section-title">☠ Vanquished Foes</div>
            <div class="loot-boss-list">
              ${info.bossNames.map((b) => `<div class="loot-boss-name">${esc(b)}</div>`).join('')}
              ${info.xpGained ? `<div class="loot-xp-pill">+${info.xpGained.toLocaleString()} Boss XP Awarded!</div>` : ''}
            </div>
          </div>
        `
        : '';

    const readyHeroes = state.party.filter((m) => canLevelUp(m));
    const levelReadyHtml =
      info.kind === 'boss' && readyHeroes.length > 0
        ? `<div class="loot-level-banner">★ LEVEL UP READY: ${readyHeroes.map((h) => `<strong>${esc(h.name)}</strong>`).join(', ')} — Return to Town to advance!</div>`
        : '';

    const goldAndSupplies: string[] = [];
    if (info.gold && info.gold > 0) {
      goldAndSupplies.push(
        `<span class="loot-coin-pill">🪙 +${info.gold.toLocaleString()} GP${info.streakLabel ? ` (${esc(info.streakLabel)} Streak!)` : ''}</span>`
      );
    }
    for (const sup of info.supplies ?? []) {
      goldAndSupplies.push(`<span class="pill-badge">${esc(sup)}</span>`);
    }
    const goldRowHtml =
      goldAndSupplies.length > 0
        ? `<div class="loot-coins-row">${goldAndSupplies.join('')}</div>`
        : '';

    const spellHtml = info.learnedSpell
      ? `
        <div class="loot-item-card magic">
          <div class="loot-item-head">
            <span class="loot-item-name">✦ ${esc(info.learnedSpell.name)}</span>
            <span class="pill-badge magic">ARCANE LV ${info.learnedSpell.level}</span>
          </div>
          <div class="loot-item-meta">Inscribed permanently into ${esc(info.learnedSpell.learners.join(' & '))}’s Spellbook!</div>
          <div class="loot-item-desc">${esc(info.learnedSpell.description)}</div>
        </div>
      `
      : '';

    const itemsHtml = info.items
      .map((item) => {
        // Re-fetch live item from pack so casting Detect Magic inside the modal updates identification live!
        const live = state.pack.find((p) => p.id === item.id) ?? item;
        const isBook = Boolean(live.spellbookSpells && live.spellbookSpells.length > 0);
        const title = live.identified
          ? live.name
          : `${live.unidentifiedName ?? 'Mysterious Relic'} (Unidentified)`;
        const badge = isBook
          ? '<span class="pill-badge magic">CAPTURED SPELLBOOK</span>'
          : !live.identified
            ? '<span class="pill-badge magic">UNIDENTIFIED (?)</span>'
            : live.questId
              ? '<span class="pill-badge" style="color:var(--accent-gold);border-color:var(--accent-gold)">QUEST RELIC</span>'
              : `<span class="pill-badge">${live.category.toUpperCase()}</span>`;
        const traitLabel = live.identified && live.trait ? getItemTraitLabel(live.trait) : '';
        const statLabel = this.describeItemCombatStats(live);
        const bookList = isBook
          ? `<div class="loot-item-desc" style="color:#dfc4ff;">Inscribed Spells: ${live.spellbookSpells!
              .map((sp) => `<strong>${esc(SPELLS[sp]?.name ?? sp)}</strong> [L${SPELLS[sp]?.level ?? 1}]`)
              .join(' · ')} — Open [I] Pack to copy into your Spellbook!</div>`
          : !live.identified
            ? '<div class="loot-item-desc">Identify at a Town Chapel, or cast <strong>Detect Magic</strong> to reveal its enchantment!</div>'
            : live.category === 'scroll' && live.spellId && SPELLS[live.spellId]
              ? `<div class="loot-item-desc">${esc(SPELLS[live.spellId].description)} — Cast in battle OR copy permanently to your Spellbook in [I] Pack!</div>`
              : '';
        return `
          <div class="loot-item-card ${isBook || !live.identified || live.category === 'scroll' ? 'magic' : ''}">
            <div class="loot-item-head">
              <span class="loot-item-name">${isBook ? '📖 ' : ''}${esc(title)}</span>
              ${badge}
            </div>
            <div class="loot-item-meta">${statLabel ? `${esc(statLabel)} · ` : ''}${live.weightCn} cn${live.identified ? ` · Value ${live.valueGp.toLocaleString()} GP` : ''}</div>
            ${traitLabel ? `<div class="sheet-trait-line ${live.cursed ? 'cursed' : ''}">✦ ${esc(traitLabel)}</div>` : ''}
            ${bookList}
          </div>
        `;
      })
      .join('');

    const encWarnHtml =
      enc.tier === 'overloaded'
        ? `<div class="loot-enc-warn danger">⚠ PARTY OVERLOADED (${enc.loadCn}/${enc.capacityCn} cn): -2 MV, -1 AC, 2× Torch Burn! Open [I] Pack to drop excess gold or stash gear.</div>`
        : enc.tier === 'heavy'
          ? `<div class="loot-enc-warn">⚖ HEAVY LOAD (${enc.loadCn}/${enc.capacityCn} cn): -1 Combat MV.</div>`
          : '';

    const hasUnidentified = info.items.some((item) => {
      const live = state.pack.find((p) => p.id === item.id) ?? item;
      return !live.identified;
    });
    const canDetectMagic =
      hasUnidentified &&
      !state.combat.active &&
      this.controller
        .getLivingHeroes()
        .some((h) => h.spellsRemaining.includes('detect-magic') || h.scrolls.includes('detect-magic'));

    this.lootEl.className = `retro-dialog loot-dialog ${themeClass}`;
    delete this.lootEl.dataset.mode;
    this.lootEl.setAttribute('aria-label', info.title || 'Treasure and Spoils Acquired');
    this.lootEl.innerHTML = `
      <div class="dialog-shell">
        <div class="panel-header loot-header">
          <span>${esc(info.title.toUpperCase())}</span>
          <button type="button" class="btn btn-sm" data-action="loot-close">[Esc]</button>
        </div>
        <div class="loot-body">
          <div class="loot-banner-row">
            <img class="portrait" style="inline-size:44px;block-size:44px;" src="${iconUrl}" alt="Spoils" />
            <div class="loot-banner-text">
              <div class="loot-title">${esc(info.title)}</div>
              ${info.subtitle ? `<div class="loot-subtitle">${esc(info.subtitle)}</div>` : ''}
            </div>
          </div>
          ${questHtml}
          ${bossHtml}
          ${levelReadyHtml}
          ${goldRowHtml}
          ${spellHtml}
          ${itemsHtml}
          ${encWarnHtml}
        </div>
        <div class="lu-footer">
          ${canDetectMagic ? `<button type="button" class="btn" data-action="loot-detect-magic">✦ Cast Detect Magic</button>` : ''}
          <button type="button" class="btn" data-action="loot-open-pack">Open Party &amp; Pack [I]</button>
          <button type="button" class="btn btn-gold" data-action="loot-close">Continue Delving [Space]</button>
        </div>
      </div>
    `;
  }

  private finalizeLevelUpDialog(nextMemberId?: string): void {
    const pending = this.pendingLevelUp;
    if (pending) {
      const slotChoices = pending.report.newSlots
        .map((slot) => {
          const sp = pending.selectedSlotSpells[slot.slotIndex];
          return sp
            ? {
                slotIndex: slot.slotIndex,
                spellId: sp,
              }
            : null;
        })
        .filter((x): x is { slotIndex: number; spellId: SpellId; learnToBook: boolean } => Boolean(x));

      this.controller.applyLevelUpChoices(pending.report.memberId, {
        weaponKey: pending.selectedWeaponKey,
        slotChoices,
      });
      this.pendingLevelUp = null;
    }

    if (nextMemberId) {
      const nextReport = this.controller.levelUpHero(nextMemberId);
      if (nextReport) {
        this.openLevelUpDialog(nextReport);
        return;
      }
    }

    if (this.levelUpEl.open) {
      this.levelUpEl.close();
    }
  }

  private renderDialogueDialog(): void {
    const view = this.controller.getActiveDialogueView();
    if (!view) {
      if (this.dialogueEl.open) this.dialogueEl.close();
      return;
    }

    const state = this.controller.state;
    const isTown = state.world.currentLocation.kind === 'town';
    const availGp = isTown
      ? this.controller.getAvailableTownGp()
      : state.carriedGp + state.treasuryGp;
    const totalRations = state.supplies.rations + (state.supplies.heartyRations ?? 0);
    const totalTorches = state.supplies.torches;

    const { state: dlg, text, choices } = view;
    const attClass =
      dlg.attitude === 'Friendly'
        ? ''
        : dlg.attitude === 'Hostile'
          ? 'danger'
          : 'magic';

    let mentionsGold = false;
    let mentionsRations = false;
    let mentionsTorches = false;
    const mentionedItemIds = new Set<string>();

    const choiceHtml = choices
      .map((entry, visIdx) => {
        const c = entry.choice;
        const effs = c.effects ?? [];
        const isQuestChoice =
          (entry.index >= 10000 && entry.index < 20000) ||
          effs.some((ef) => ef.type === 'accept_quest' || ef.type === 'claim_quest');

        // Detect any resource cost or trade requirement on this dialogue choice!
        const costHints: string[] = [];
        let choiceUsesGold = false;
        let choiceUsesRations = false;
        let choiceUsesTorches = false;

        for (const ef of effs) {
          if (ef.type === 'spend_gold') {
            choiceUsesGold = true;
            mentionsGold = true;
          } else if (ef.type === 'gamble_wheel') {
            choiceUsesGold = true;
            mentionsGold = true;
          } else if (ef.type === 'spend_rations') {
            choiceUsesRations = true;
            mentionsRations = true;
          } else if (ef.type === 'consume_item') {
            mentionedItemIds.add(ef.itemId);
            const hasIt =
              state.pack.some((i) => i.templateId === ef.itemId || i.id === ef.itemId) ||
              (state.keys ?? []).some((k) => k.id === ef.itemId);
            costHints.push(hasIt ? 'Have Item ✓' : 'Missing Item');
          }
        }
        if (c.condition?.minGold) {
          choiceUsesGold = true;
          mentionsGold = true;
        }
        if (c.condition?.hasItem) {
          mentionedItemIds.add(c.condition.hasItem);
        }
        const combinedText = `${c.label} ${c.tag ?? ''}`;
        if (!choiceUsesGold && /\b\d+\s*(?:gp|gold)\b/i.test(combinedText) && !isQuestChoice) {
          choiceUsesGold = true;
          mentionsGold = true;
        }
        if (!choiceUsesRations && /\bration/i.test(combinedText)) {
          choiceUsesRations = true;
          mentionsRations = true;
        }
        if (!choiceUsesTorches && /\btorch/i.test(combinedText)) {
          choiceUsesTorches = true;
          mentionsTorches = true;
        }

        if (choiceUsesGold) costHints.push(`Have ${availGp.toLocaleString()} GP`);
        if (choiceUsesRations) costHints.push(`Have ${totalRations} Rations`);
        if (choiceUsesTorches) costHints.push(`Have ${totalTorches} Torches`);

        // Keep dialogue options visually neutral so color never telegraphs traps, ambushes, or "correct" picks!
        const toneClass = isQuestChoice ? 'btn-quest' : '';
        const cleanChoiceTag = sanitizeChoiceTag(c.tag);
        const mergedTag = [cleanChoiceTag, ...costHints].filter(Boolean).join(' · ');
        const tagHtml = mergedTag
          ? `<span class="dialogue-choice-tag">${esc(mergedTag)}</span>`
          : '';
        return `
          <button type="button" class="btn dialogue-choice-btn ${toneClass}" data-action="dialogue-choice" data-choice-idx="${entry.index}">
            <span><span class="dialogue-choice-key">[${visIdx + 1}]</span>${esc(c.label)}</span>
            ${tagHtml}
          </button>
        `;
      })
      .join('');

    const resourceChips: string[] = [];
    if (mentionsGold) {
      resourceChips.push(`<span class="dialogue-resource-chip gold">Purse: ${availGp.toLocaleString()} GP</span>`);
    }
    if (mentionsRations) {
      resourceChips.push(`<span class="dialogue-resource-chip">Rations: ${totalRations}</span>`);
    }
    if (mentionsTorches) {
      resourceChips.push(`<span class="dialogue-resource-chip">Torches: ${totalTorches}</span>`);
    }
    for (const itemId of mentionedItemIds) {
      const packItem = state.pack.find((i) => i.templateId === itemId || i.id === itemId);
      const keyItem = (state.keys ?? []).find((k) => k.id === itemId);
      const label = packItem?.name ?? keyItem?.name ?? getActiveNamedItems()[itemId]?.name ?? itemId;
      const owned = Boolean(packItem || keyItem);
      resourceChips.push(
        `<span class="dialogue-resource-chip ${owned ? 'quest' : ''}">${esc(label)}: ${owned ? 'Carried ✓' : 'None'}</span>`
      );
    }
    const resourcesBarHtml =
      resourceChips.length > 0
        ? `<div class="dialogue-resources-bar">${resourceChips.join('')}</div>`
        : '';

    this.dialogueEl.innerHTML = `
      <div class="dialogue-shell">
        <div class="dialogue-header">
          <canvas class="dialogue-portrait" width="16" height="16"></canvas>
          <div class="dialogue-speaker">
            <div class="dialogue-name">${esc(dlg.speakerName)} <span class="pill-badge ${attClass}">${esc(dlg.attitude)}</span></div>
            <div class="dialogue-title">${esc(dlg.speakerTitle)}</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="dialogue-close">Close [Esc]</button>
        </div>
        ${resourcesBarHtml}
        <div class="dialogue-text">${esc(text)}</div>
        <div class="dialogue-choices">
          ${choiceHtml}
        </div>
      </div>
    `;

    const portrait = this.dialogueEl.querySelector<HTMLCanvasElement>('.dialogue-portrait');
    if (portrait) {
      const pctx = portrait.getContext('2d');
      const atlas = getSpriteAtlas();
      const spKey = (dlg.sprite in atlas.canvases ? dlg.sprite : 'fighter') as keyof typeof atlas.canvases;
      if (pctx && atlas.canvases[spKey]) {
        pctx.imageSmoothingEnabled = false;
        pctx.clearRect(0, 0, 16, 16);
        pctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16);
      }
    }

    if (!this.dialogueEl.open) {
      this.dialogueEl.showModal();
    }
    const firstBtn = this.dialogueEl.querySelector<HTMLButtonElement>('.dialogue-choice-btn');
    if (firstBtn) firstBtn.focus();
  }

  private renderServiceDialog(): void {
    const svc = this.controller.activeServiceDialog;
    const state = this.controller.state;
    const town = getCurrentTown(state);
    if (!svc || !town) {
      if (this.serviceEl.open) this.serviceEl.close();
      return;
    }

    const bState = town.buildings[svc.buildingId];
    if (!bState) {
      if (this.serviceEl.open) this.serviceEl.close();
      return;
    }

    const layout = getBuildingInterior(svc.buildingId, town.id);
    const serviceStations = layout.stations.filter((st) => !st.dungeonPortal);
    const showTabs = bState.level > 0 && serviceStations.length > 1;
    const activeStationId = svc.stationId ?? serviceStations[0]?.id ?? null;

    const enc = computePartyEncumbrance(state);
    const encPct = Math.min(100, Math.round((enc.loadCn / Math.max(1, enc.capacityCn)) * 100));
    const encTierCls = enc.tier === 'overloaded' ? 'overloaded' : enc.tier === 'heavy' ? 'heavy' : '';
    const availGp = this.controller.getAvailableTownGp();
    const bankedGp = state.bankedGp ?? 0;
    const purseText =
      bankedGp > 0
        ? `${availGp.toLocaleString()}g (${state.carriedGp.toLocaleString()}g + ${bankedGp.toLocaleString()}g bank)`
        : `${availGp.toLocaleString()}g`;

    const tabsHtml = showTabs
      ? `
        <div class="sheet-subtabs" role="tablist">
          ${serviceStations
            .map(
              (st) =>
                `<button type="button" class="sheet-subtab ${activeStationId === st.id ? 'active' : ''}" data-action="service-station-tab" data-station-id="${st.id}">${esc(st.shortLabel)}</button>`
            )
            .join('')}
        </div>
      `
      : '';

    const mainBodyHtml = this.renderBuildingServiceBody(svc.buildingId, activeStationId);

    // Companion right pane for built buildings: live party vitals + supplies summary + quick-sell pack
    const showCompanionPane = bState.level > 0;
    let companionHtml = '';
    if (showCompanionPane) {
      const living = this.controller.getLivingParty();
      const miniPartyHtml = living
        .map((m) => {
          const hpPct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
          const hpCls = hpPct <= 30 ? 'hp-low' : hpPct <= 60 ? 'hp-warn' : 'hp-good';
          const lvlReady = canLevelUp(m);
          return `
            <div class="service-mini-hero">
              <img src="${this.portraitFor(m)}" alt="${esc(m.name)}" />
              <div style="flex:1;min-inline-size:0;display:flex;flex-direction:column;gap:2px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <span style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.name)} <span style="color:#8da6c9;font-weight:500;font-size:10px;">${esc(getRoleShortLabel(m))}${m.kind === 'hero' ? ` ${m.level}` : ''}</span></span>
                  <span style="font-size:10px;color:#b8cbe3;">${m.hp}/${m.maxHp}</span>
                </div>
                <div class="sheet-mini-bar"><div class="sheet-mini-bar-fill ${hpCls}" style="inline-size:${hpPct}%"></div></div>
              </div>
              ${lvlReady ? `<button type="button" class="btn btn-sm btn-gold" data-action="level-up" data-member-id="${m.id}" title="Level up ${esc(m.name)}">★ LVL</button>` : ''}
            </div>
          `;
        })
        .join('');

      const s = state.supplies;
      const torchCap = getMaxTorchCapacity(state);
      const totalRations = s.rations + (s.heartyRations ?? 0);
      const idCost = this.controller.getIdentifyCost();
      const sellablePack = state.pack.filter(
        (item) =>
          !item.questId &&
          (item.category !== 'relic' || item.trait === 'heavy_idol' || Boolean(item.spellbookSpells?.length))
      );

      const groupedSellable = groupIdenticalConsumables(sellablePack);
      const quickSellHtml =
        groupedSellable.length > 0
          ? groupedSellable
              .map((grp) => {
                const item = grp.rep;
                const displayName = item.identified
                  ? item.name
                  : `${item.unidentifiedName ?? 'Mysterious Relic'} (?)`;
                const unitSellGp = item.trait === 'heavy_idol'
                  ? item.valueGp
                  : Math.max(5, Math.floor(item.valueGp * 0.5));
                const sellVal = item.trait === 'heavy_idol'
                  ? `${item.valueGp}g + XP`
                  : `${Math.max(1, Math.floor(item.valueGp * 0.5))}g`;
                const sellAllVal = `${unitSellGp * grp.count}g`;
                const sellStats = this.describeItemCombatStats(item);
                const sellTrait = item.identified && item.trait ? getItemTraitLabel(item.trait) : '';
                const qtyBadge = grp.count > 1 ? ` <span class="pill-badge">×${grp.count}</span>` : '';
                const wtStr = grp.count > 1 ? `${grp.totalWeightCn} cn` : `${item.weightCn} cn`;
                return `
                  <div class="town-row" style="padding:5px 7px;">
                    <div class="town-row-info">
                      <span class="town-row-title" style="font-size:11px;">${esc(displayName)}${qtyBadge} ${!item.identified ? '<span class="pill-badge magic">?</span>' : ''}</span>
                      <span class="town-row-sub" style="font-size:10px;">${item.category.toUpperCase()}${sellStats ? ` · ${esc(sellStats)}` : ''} · ${wtStr}</span>
                      ${sellTrait ? `<div class="sheet-trait-line ${item.cursed ? 'cursed' : ''}">✦ ${esc(sellTrait)}</div>` : ''}
                    </div>
                    <div class="order-btns">
                      ${!item.identified ? `<button type="button" class="btn btn-sm" data-action="identify-item" data-item-id="${item.id}" ${availGp < idCost ? 'disabled' : ''}>ID ${idCost}g</button>` : ''}
                      <button type="button" class="btn btn-sm ${item.trait === 'heavy_idol' ? 'btn-gold' : ''}" data-action="sell-pack-item" data-item-id="${item.id}">Sell (${sellVal})</button>
                      ${grp.count > 1 ? `<button type="button" class="btn btn-sm btn-gold" data-action="sell-pack-batch" data-item-ids="${esc(grp.idsAttr)}">Sell All (${sellAllVal})</button>` : ''}
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<div class="town-row-sub">No loose loot to sell in your Pack.</div>`;

      companionHtml = `
        <div class="service-side-pane ${this.mobileServicePane === 'side' ? '' : 'mobile-pane-hidden'}">
          <div class="section-title" style="margin-top:0;">Active Party</div>
          <div class="service-mini-party">${miniPartyHtml}</div>

          <div class="section-title">Supplies &amp; Load</div>
          <div class="sheet-supplies-chips">
            <span class="sheet-supply-chip ${s.torches > torchCap ? 'warn' : ''}">🔥 ${s.torches}/${torchCap} Torches</span>
            <span class="sheet-supply-chip ${totalRations === 0 ? 'danger' : ''}">🍖 ${totalRations} Rations</span>
            <span class="sheet-supply-chip">🫙 ${s.oilFlasks} Oil</span>
            <span class="sheet-supply-chip">📌 ${s.ironSpikes} Spikes</span>
            ${(s.holyWaterVials ?? 0) > 0 ? `<span class="sheet-supply-chip">💧 ${s.holyWaterVials} Holy</span>` : ''}
          </div>
          <button type="button" class="btn btn-sm" data-action="open-sheet">Open Party &amp; Pack [I]</button>

          <div class="section-title">Quick-Sell Pack Loot (${sellablePack.length})</div>
          ${quickSellHtml}
        </div>
      `;
    }

    const prevMainScroll = this.serviceEl.open
      ? (this.serviceEl.querySelector<HTMLElement>('.service-main-pane')?.scrollTop ?? 0)
      : 0;
    const prevSideScroll = this.serviceEl.open
      ? (this.serviceEl.querySelector<HTMLElement>('.service-side-pane')?.scrollTop ?? 0)
      : 0;

    const levelBadge =
      bState.level === 0
        ? '<span class="pill-badge magic">UNBUILT PLOT</span>'
        : `<span class="pill-badge">LV ${bState.level}/${bState.maxLevel}</span>`;
    const speakerSub = svc.speakerName
      ? `${svc.speakerName}${svc.speakerTitle ? ` · ${svc.speakerTitle}` : ''} · ${town.name}`
      : `${town.name} · ${bState.description}`;

    this.serviceEl.setAttribute('aria-label', bState.name);
    this.setDialogHtmlPreservingScroll(this.serviceEl, `
      <div class="dialog-shell">
        <div class="service-header">
          <div class="service-speaker">
            ${svc.speakerSprite ? '<canvas class="service-portrait" width="16" height="16"></canvas>' : ''}
            <div>
              <div class="service-title">${esc(bState.name)} ${levelBadge}</div>
              <div class="service-subtitle">${esc(speakerSub)}</div>
            </div>
          </div>
          <div class="service-header-actions">
            <div class="sheet-load-pill ${encTierCls}" title="Town Available Gold &amp; Party Load">
              <span>${enc.loadCn}/${enc.capacityCn} cn</span>
              <div class="sheet-load-bar"><div class="sheet-load-fill ${encTierCls}" style="inline-size:${encPct}%"></div></div>
              <span style="color:#ffd859;">${purseText}</span>
            </div>
            ${svc.speakerNpcId ? `<button type="button" class="btn btn-sm" data-action="service-back-dialogue">&larr; Talk</button>` : ''}
            <button type="button" class="btn btn-sm" data-action="service-close">Close [Esc]</button>
          </div>
        </div>
        ${tabsHtml}
        ${
          showCompanionPane
            ? `<div class="mobile-pane-tabs" role="tablist" aria-label="Shop View">
                 <button type="button" class="btn btn-sm ${this.mobileServicePane === 'main' ? 'active btn-gold' : ''}" data-action="mobile-service-pane" data-pane="main">🏪 ${esc(bState.name)}</button>
                 <button type="button" class="btn btn-sm ${this.mobileServicePane === 'side' ? 'active btn-gold' : ''}" data-action="mobile-service-pane" data-pane="side">👥 Party &amp; Sell (${state.pack.filter((i) => !i.questId && (i.category !== 'relic' || i.trait === 'heavy_idol' || Boolean(i.spellbookSpells?.length))).length})</button>
               </div>`
            : ''
        }
        <div class="service-workspace ${showCompanionPane ? '' : 'single-col'}">
          <div class="service-main-pane ${showCompanionPane && this.mobileServicePane === 'side' ? 'mobile-pane-hidden' : ''}">
            ${mainBodyHtml}
          </div>
          ${companionHtml}
        </div>
      </div>
    `);

    if (svc.speakerSprite) {
      const portrait = this.serviceEl.querySelector<HTMLCanvasElement>('.service-portrait');
      if (portrait) {
        const pctx = portrait.getContext('2d');
        const atlas = getSpriteAtlas();
        const spKey = (svc.speakerSprite in atlas.canvases ? svc.speakerSprite : 'fighter') as keyof typeof atlas.canvases;
        if (pctx && atlas.canvases[spKey]) {
          pctx.imageSmoothingEnabled = false;
          pctx.clearRect(0, 0, 16, 16);
          pctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16);
        }
      }
    }

    if (!this.serviceEl.open) {
      this.serviceEl.showModal();
    }

    if (prevMainScroll > 0) {
      const nextMain = this.serviceEl.querySelector<HTMLElement>('.service-main-pane');
      if (nextMain) nextMain.scrollTop = prevMainScroll;
    }
    if (prevSideScroll > 0) {
      const nextSide = this.serviceEl.querySelector<HTMLElement>('.service-side-pane');
      if (nextSide) nextSide.scrollTop = prevSideScroll;
    }
  }

  private renderTopBarActions(opts?: { extraPrefixHtml?: string; hidePack?: boolean }): string {
    const state = this.controller.state;
    const locKind = state.world.currentLocation.kind;
    const extra = opts?.extraPrefixHtml ?? '';
    const saveWarn =
      !saveStore.isFileBacked && state.world.day >= 10 && state.world.day - saveStore.getLastExportDay() >= 10
        ? 'btn-gold'
        : '';
    const readyLevels = locKind === 'town' ? state.party.filter((m) => canLevelUp(m)).length : 0;
    const drawerLabel =
      locKind === 'town'
        ? readyLevels > 0
          ? `🏘 Town (★${readyLevels})`
          : '🏘 Town'
        : locKind === 'overworld'
          ? '🧭 Atlas'
          : '👥 Party';
    return `
      <div class="top-group top-actions">
        ${extra}
        ${this.renderTopBarQuestBtn()}
        ${this.renderTopBarCodexBtn()}
        ${opts?.hidePack ? '' : `<button type="button" class="btn btn-sm" data-action="open-sheet" title="Open Party &amp; Pack [I]: Hero gear, stats, spells &amp; carried items">🎒 Pack (${state.pack.length})</button>`}
        <button type="button" class="btn btn-sm mobile-only-btn ${readyLevels > 0 ? 'btn-gold' : ''}" data-action="toggle-mobile-drawer" title="Open side panel">${drawerLabel}</button>
        <button type="button" class="btn btn-sm" data-action="open-feedback" title="Report a Bug or Send Playtest Feedback (with Screenshot &amp; Diagnostics)">🐞</button>
        <button type="button" class="btn btn-sm mobile-only-btn" data-action="open-mobile-menu" title="Menu, Audio &amp; Save Settings">☰</button>
        <button type="button" class="btn btn-sm top-util-btn ${!music.muted ? 'active' : ''}" data-action="toggle-bgm" title="Fantasy Soundtrack (${music.muted ? 'OFF' : `${Math.round(music.volume * 100)}%`} · ${esc(music.getCurrentTrackLabel())})">BGM</button>
        <button type="button" class="btn btn-sm top-util-btn ${!sfx.muted ? 'active' : ''}" data-action="toggle-sfx" title="Sound Effects &amp; Ambience (${sfx.muted ? 'OFF' : `${Math.round(sfx.volume * 100)}%`})">SFX</button>
        <button type="button" class="btn btn-sm top-util-btn" data-action="open-mobile-menu" title="Adjust Music &amp; SFX Volume Sliders and Display Settings">🔊</button>
        <button type="button" class="btn btn-sm top-util-btn ${this.isShaderFxEnabled?.() ? 'active' : ''}" data-action="toggle-glsl" title="Toggle WebGL2 GLSL Shaders (Mist, Heat Shimmer, Bloom, Bayer Dither)">GLSL</button>
        <button type="button" class="btn btn-sm top-util-btn ${this.isCrtEnabled?.() ? 'active' : ''}" data-action="toggle-crt">CRT</button>
        <button type="button" class="btn btn-sm top-util-btn" data-action="open-manual" title="Adventurer's Field Manual & Hotkeys [?]">?</button>
        <button type="button" class="btn btn-sm top-util-btn ${saveWarn}" data-action="open-save-manager" title="Save Slots (Slot ${saveStore.getActiveSlot()}), Safe-Town Backups, .JSON Export &amp; Save Codes">💾 S${saveStore.getActiveSlot()}</button>
        <button type="button" class="btn btn-sm top-util-btn" data-action="open-title" title="Return to Title Screen">Title</button>
      </div>
    `;
  }

  private renderTopBar(): void {
    const state = this.controller.state;
    const locKind = state.world.currentLocation.kind;
    const isTown = locKind === 'town';
    const isOverworld = locKind === 'overworld';
    this.topBarEl.classList.toggle('combat-active', state.combat.active);

    const enc = computePartyEncumbrance(state);
    const encClass =
      enc.tier === 'overloaded' ? 'val-red' : enc.tier === 'heavy' ? 'val-orange' : 'val-cyan';
    const carriedHaulTop = getEffectiveCarriedHaul(state);
    const carriedHaulCnTop = getHaulWeightCn(carriedHaulTop);
    const encBreakdown = `Equipped ${enc.equippedCn} + Pack ${enc.packCn} + Supplies ${enc.suppliesCn} + Coins/Gems ${enc.goldCn} cn${carriedHaulCnTop > 0 ? ` [${formatHaulSummary(carriedHaulTop, true)}]` : ''}`;
    const encLabel = enc.tier === 'overloaded' ? ' OVERLOAD!' : enc.tier === 'heavy' ? ' HEAVY' : '';
    const loadTip =
      enc.tier === 'overloaded'
        ? `OVERLOADED (>100% / 1,600+ cn per hero — ${encBreakdown} · BECMI Hard Lift Cap ${enc.hardCapCn} cn): 2x Torch burn & wandering checks, -2 MV, -1 Init, -1 AC, Retreat drops 20% GP! Stash coins on the floor or deposit at a Town Bank.`
        : enc.tier === 'heavy'
          ? `HEAVY (>50% / 801–1,600 cn per hero — ${encBreakdown} · BECMI Hard Lift Cap ${enc.hardCapCn} cn): -1 Combat MV. Keep load under 100% to avoid Overload.`
          : `LIGHT LOAD (<=50% / 0–800 cn per hero — ${encBreakdown} · BECMI Hard Lift Cap ${enc.hardCapCn} cn): No penalties (1 GP = 1 cn; banked gold weighs 0 cn).`;
    const auxNotes: string[] = [];
    if (enc.discCapacityCn > 0) {
      auxNotes.push(`Floating Disc: ${enc.discStoredCn.toLocaleString()}/${enc.discCapacityCn.toLocaleString()} cn (0 cn on party)`);
    }
    if (enc.muleCapacityCn > 0) {
      auxNotes.push(`Pack Mule: ${enc.muleStoredCn.toLocaleString()}/${enc.muleCapacityCn.toLocaleString()} cn (0 cn on party)`);
    }
    if (enc.bagCapacityCn > 0) {
      auxNotes.push(`Bag of Holding: ${enc.bagStoredCn.toLocaleString()}/${enc.bagCapacityCn.toLocaleString()} cn stored`);
    }
    const auxTipSuffix = auxNotes.length > 0 ? ` · ${auxNotes.join(' · ')}` : '';
    const auxBadges = [
      enc.discCapacityCn > 0 ? `[DISC ${enc.discStoredCn}/${enc.discCapacityCn}]` : '',
      enc.muleCapacityCn > 0 ? `[MULE ${enc.muleStoredCn}/${enc.muleCapacityCn}]` : '',
      enc.bagCapacityCn > 0 ? `[BAG ${enc.bagStoredCn}/${enc.bagCapacityCn}]` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const loadStatHtml = `<span class="top-stat" title="${esc(loadTip)}${esc(auxTipSuffix)}"><span class="label">LOAD</span> <span class="${encClass}">${enc.loadCn}/${enc.capacityCn}${encLabel}${auxBadges ? ` ${auxBadges}` : ''}</span></span>`;
    const activeSoloScout = this.controller.getSoloScout();
    const packHasBag = state.pack.some((it) => it.trait === 'bag_of_holding');
    const soloLoadStatHtml = (() => {
      if (!activeSoloScout) return '';
      const se = computeSoloScoutEncumbrance(activeSoloScout, state.soloHaulCn ?? 0, packHasBag);
      const bagHolder =
        se.bagCapacityCn === 0 && enc.bagCapacityCn > 0
          ? this.controller
              .getLivingHeroes()
              .find(
                (h) =>
                  h.id !== activeSoloScout.id &&
                  (h.trinketTrait === 'bag_of_holding' || h.ringTrait === 'bag_of_holding')
              )
          : undefined;
      const sCls = se.freeCn === 0 || se.tier === 'overloaded' ? 'val-red' : se.tier === 'heavy' ? 'val-orange' : 'val-cyan';
      const sTag = se.freeCn === 0 ? ' FULL!' : se.tier === 'overloaded' ? ' OVERLOAD!' : '';
      const bagBadge =
        se.bagCapacityCn > 0
          ? ` [BAG ${se.bagStoredCn}/${se.bagCapacityCn}]`
          : bagHolder
            ? ` (Bag on ${esc(bagHolder.name)}!)`
            : '';
      const sTip = `Solo Scout Personal Carry (${activeSoloScout.name}): Physical Load ${se.loadCn}/${se.hardCapCn} cn (Normal Capacity ${se.capacityCn} cn)${se.bagCapacityCn > 0 ? ` · Bag of Holding (${se.bagStoredCn}/${se.bagCapacityCn} cn)` : bagHolder ? ` · Bag of Holding is equipped on ${bagHolder.name} (unequip or give it to ${activeSoloScout.name} to use it solo!)` : ''} · Remaining Loot Room: ${se.freeCn.toLocaleString()} cn.`;
      return `<span class="top-stat" style="border-color:#62e5ff;background:rgba(98,229,255,0.08);" title="${esc(sTip)}"><span class="label">🗡 ${esc(activeSoloScout.name.toUpperCase())}</span> <span class="${sCls}">${se.loadCn}/${se.hardCapCn}cn (+${se.freeCn.toLocaleString()} free${sTag})${bagBadge}</span></span>`;
    })();

    if (isOverworld) {
      const ow = this.controller.getOverworldState();
      const cal = getCalendarDate(state.world.day);
      const wm = WEATHER_META[this.controller.getWeather()];
      const cel = getCelestialAlignment(state.world.day);
      const celPill = cel
        ? `<span class="top-stat" title="${esc(cel.label)}: ${esc(cel.effectText)}"><span class="tod-pill" style="color:${cel.color};border-color:${cel.color};">${cel.icon} ${cel.shortLabel}</span></span>`
        : '';
      const terrain = TERRAIN_META[getHexTerrain(ow.partyHex.q, ow.partyHex.r)];
      const boatBadge = ow.hasBoat
        ? `<span class="top-stat" style="border-color:var(--accent-cyan);"><span class="val-cyan">⚓ SKIFF</span></span>`
        : '';
      const carBadge = ow.activeCaravan
        ? `<span class="top-stat" style="border-color:#7dffb2;"><span style="color:#7dffb2;font-weight:bold;">CARAVAN &rarr; ${esc(state.world.towns[ow.activeCaravan.toTownId]?.name ?? '')}</span></span>`
        : '';
      const rs = this.controller.getOverworldRationStatus();
      const starveDays = rs.starvationDays;
      const starveBadge =
        starveDays >= 2
          ? `<span class="top-stat ration-crit" title="STARVING (Day ${starveDays} without food): 1d4–1d6 daily HP loss, 45% slower travel, hireling desertion risk &amp; -2 ATK! Press [F] Forage or reach a Town!"><span class="val-red">☠ STARVING (D${starveDays})</span></span>`
          : starveDays === 1
            ? `<span class="top-stat ration-crit" title="FAMISHED (Day 1 without food): 1d3 daily HP loss, 45% slower travel &amp; -1 ATK! Press [F] Forage or reach a Town!"><span class="val-orange">⚠ FAMISHED</span></span>`
            : '';
      const rationStatClass =
        rs.level === 'starving' || rs.level === 'empty'
          ? 'top-stat ration-crit'
          : rs.level === 'low'
            ? 'top-stat ration-low'
            : 'top-stat';
      const rationValClass =
        rs.level === 'starving' || rs.level === 'empty'
          ? 'val-red'
          : rs.level === 'low'
            ? 'val-orange'
            : 'val-gold';
      const rationDaysStr =
        rs.total === 0
          ? '0 · OUT!'
          : `${rs.standard}${rs.hearty > 0 ? `+${rs.hearty}★` : ''}${rs.cartRations > 0 ? `+${rs.cartRations}🛒` : ''} (~${rs.daysLeft.toFixed(1)}d)`;
      const rationTip = `Road Food: ${rs.standard} Iron · ${rs.hearty} Hearty${rs.cartRations > 0 ? ` · ${rs.cartRations} in Cart` : ''} = ${rs.total} total (${rs.dailyBurn}/day${rs.extraWeatherRation > 0 ? ' incl. +1 harsh weather' : ''} → ~${rs.daysLeft.toFixed(1)}d left).`;
      const owTownId = findTownAtHex(ow.partyHex.q, ow.partyHex.r);
      const owTownHere = owTownId ? state.world.towns[owTownId] : null;
      const owShHere = this.controller.isAtStrongholdHex() ? state.world.stronghold : null;
      const owDunId = findDungeonAtHex(ow.partyHex.q, ow.partyHex.r);
      const owDunHere =
        owDunId && ow.discoveredDungeons.includes(owDunId) ? state.world.dungeons[owDunId] : null;
      const owNavToggleBtn = owShHere
        ? `<button type="button" class="btn btn-sm btn-gold" data-action="ow-enter-stronghold" title="Enter ${esc(owShHere.name)} [E]">🏰 Enter ${esc(owShHere.name)}</button>`
        : owTownHere
          ? `<button type="button" class="btn btn-sm btn-gold" data-action="ow-enter-town" title="Enter ${esc(owTownHere.name)} [E]">🏘 Enter ${esc(owTownHere.name)}</button>`
          : owDunHere
            ? `<button type="button" class="btn btn-sm btn-gold" data-action="ow-descend" title="Descend into ${esc(owDunHere.name)} [E]">⚔ Enter Dungeon</button>`
            : `<button type="button" class="btn btn-sm active" disabled title="Currently viewing the Overworld Atlas — march to a settlement or stronghold hex to enter">🗺 World Map</button>`;
      this.topBarEl.innerHTML = `
        <div class="top-group top-location">
          <span class="top-stat"><span class="val-gold">HEXCRAWL ATLAS</span> <span class="label" style="margin-left:4px;color:var(--accent-cyan);">· ${esc(terrain.label.toUpperCase())}</span></span>
          <span class="top-stat"><span class="val-cyan">${cal.seasonIcon} ${esc(cal.formattedDate)}</span></span>
          <span class="top-stat" title="${esc(wm.label)}: ${esc(wm.flavor)}"><span class="tod-pill" style="color:${wm.color};border-color:${wm.color};">${wm.icon} ${wm.shortLabel}</span></span>
          ${celPill}
          ${boatBadge}
          ${carBadge}
        </div>
        <div class="top-group top-resources">
          <span class="top-stat" title="Carried Purse coins (1 cn per GP)"><span class="label">GP</span> <span class="val-gold">${state.treasuryGp}</span></span>
          ${
            state.carriedGp > 0 || state.delveMonsterXp > 0
              ? `<span class="top-stat" style="border-color:var(--accent-gold);background:rgba(255,216,89,0.12);" title="Carried Dungeon Haul — march safely into any settlement to bank gold &amp; convert to 1:1 XP!"><span class="label">HAUL</span> <span class="val-gold">${state.carriedGp}</span></span>`
              : ''
          }
          ${loadStatHtml}
          <span class="${rationStatClass}" title="${esc(rationTip)}"><span class="label">RAT</span> <span class="${rationValClass}">${rationDaysStr}</span></span>
          ${starveBadge}
        </div>
        ${this.renderTopBarActions({ extraPrefixHtml: owNavToggleBtn })}
      `;
      return;
    }

    if (isTown) {
      const town = getCurrentTown(state);
      const tod = this.controller.getTimeOfDay();
      const todIcon =
        tod === 'dawn' ? '☀' : tod === 'day' ? '☀' : tod === 'dusk' ? '◑' : '☾';
      const todTip =
        tod === 'dawn'
          ? 'Dawn — Crisp morning light. Roads are clear and merchants are opening.'
          : tod === 'day'
            ? 'Day — Full daylight across the Borderlands.'
            : tod === 'dusk'
              ? 'Dusk — Twilight falls; street lanterns and town guards light their torches.'
              : 'Night — Villagers shelter indoors. Departing on road travel at Night adds +15% ambush risk unless Town Watch is Lv 2!';
      const waitTip =
        tod === 'night'
          ? 'Wait until Dawn (advances to next Day — ticks construction, bank interest & Threat)'
          : 'Pass time to the next phase of the day (Dawn → Day → Dusk → Night)';
      const cal = getCalendarDate(state.world.day);
      const wm = WEATHER_META[this.controller.getWeather()];
      const celTown = getCelestialAlignment(state.world.day);
      const celTownPill = celTown
        ? `<span class="tod-pill" style="color:${celTown.color};border-color:${celTown.color};" title="${esc(celTown.label)}: ${esc(celTown.effectText)}">${celTown.icon} ${celTown.shortLabel}</span>`
        : '';
      const seasonMeta = SEASON_META[cal.season];
      const calTip = `${cal.formattedDate} (Day ${state.world.day}) — ${cal.seasonLabel}: ${seasonMeta.flavor} Next festival: ${cal.nextFestival.festival.name} in ${cal.nextFestival.daysUntil}d.`;
      const festPill = cal.activeFestival
        ? `<span class="top-stat" title="${esc(cal.activeFestival.announcement)}" style="border-color:#ffd859;background:rgba(255,216,89,0.14);"><span class="val-gold">${cal.activeFestival.icon} ${esc(cal.activeFestival.name.toUpperCase())}</span></span>`
        : '';
      const insideShTop = this.controller.isInsideStronghold();
      const shTop = insideShTop ? state.world.stronghold : null;
      const shTierTop = shTop ? STRONGHOLD_TIERS[shTop.tier as StrongholdTier] ?? STRONGHOLD_TIERS[1] : null;
      const tierInfo = town ? getSettlementTierInfo(town) : null;
      const tierTip = tierInfo
        ? `${tierInfo.label} (Pop ${tierInfo.population})${tierInfo.nextTierLabel ? ` — Next: ${tierInfo.nextTierLabel} at Pop ${tierInfo.nextPopNeeded}` : ' — Highest Settlement Tier!'}${tierInfo.weeklyIncomeGp > 0 ? ` · Weekly Housing Rent: +${tierInfo.weeklyIncomeGp} GP / 7d` : ''}`
        : '';
      const totalRations = state.supplies.rations + (state.supplies.heartyRations ?? 0);
      const townMapBtn =
        insideShTop && this.controller.isStrongholdReturningToOverworld()
          ? `<button type="button" class="btn btn-sm btn-gold" data-action="exit-building" title="Step back out of ${esc(shTop?.name ?? 'Stronghold')} onto the Overworld Hex Atlas">🗺 World Map</button>`
          : `<button type="button" class="btn btn-sm btn-gold" data-action="town-view" data-view="map" title="Leave ${esc(town?.name ?? 'Town')} to the Overworld Hex Atlas">🗺 World Map</button>`;
      const topLocBadge =
        insideShTop && shTop && shTierTop
          ? `<span class="top-stat"><span class="val-gold">🏰 ${esc(shTop.name)}</span> <span class="label" style="color:var(--accent-cyan);">· ${esc(shTierTop.shortName.toUpperCase())} (T${shTop.tier}/4${shTop.hex ? ` · ${shTop.hex.q},${shTop.hex.r}` : ''})</span></span>`
          : `<span class="top-stat"><span class="val-gold">${esc(town?.name ?? 'TOWN')}</span>${tierInfo ? ` <span class="label" title="${esc(tierTip)}" style="color:var(--accent-cyan);">· ${esc(tierInfo.label.toUpperCase())} (${tierInfo.population})</span>` : ''}</span>`;
      this.topBarEl.innerHTML = `
        <div class="top-group top-location">
          ${topLocBadge}
          <span class="top-stat" title="${esc(calTip)}"><span class="val-cyan">${cal.seasonIcon} ${esc(cal.formattedDate)}</span></span>
          <span class="tod-pill tod-${tod}" title="${todTip}">${todIcon} ${tod.toUpperCase()}</span>
          <span class="tod-pill" style="color:${wm.color};border-color:${wm.color};" title="${esc(wm.label)}: ${esc(wm.flavor)}">${wm.icon} ${wm.shortLabel}</span>
          ${celTownPill}
          <button type="button" class="btn btn-sm" data-action="pass-time" title="${waitTip}">Wait</button>
          ${festPill}
        </div>
        <div class="top-group top-resources">
          <span class="top-stat" title="Unbanked Purse coins weigh 1 cn per GP! Deposit at the Bank to drop weight to 0 cn."><span class="label">GP</span> <span class="val-gold">${state.treasuryGp}</span></span>
          <span class="top-stat" title="Bank Vault reserves (0 cn weight — spent automatically by town shops if Purse is empty)"><span class="label">BANK</span> <span class="val-cyan">${(state.bankedGp ?? 0).toLocaleString()}</span></span>
          ${loadStatHtml}
          <span class="top-stat" title="Carried Rations (${state.supplies.rations} Iron${(state.supplies.heartyRations ?? 0) > 0 ? ` + ${state.supplies.heartyRations} Hearty` : ''}) for overland travel &amp; field camps"><span class="label">RAT</span> <span class="${totalRations === 0 ? 'val-red' : 'val-gold'}">${totalRations}</span></span>
        </div>
        ${this.renderTopBarActions({ extraPrefixHtml: townMapBtn })}
      `;
      return;
    }

    const dungeon = getCurrentDungeon(state);
    const floor = getCurrentFloor(state);

    if (state.combat.active) {
      const activeMember = this.controller.getActiveCombatMember();
      const inDark = this.controller.isPartyInDarkness();
      const moveTip = activeMember
        ? (() => {
            const baseMv =
              activeMember.kind === 'hireling'
                ? 4
                : activeMember.heroClass === 'thief' || activeMember.heroClass === 'halfling'
                  ? 5
                  : activeMember.armorId === 'plate'
                    ? 3
                    : 4;
            const armorNote = activeMember.armorId === 'plate' ? ' (Plate Armor)' : '';
            const encNote =
              enc.movePenalty > 0
                ? ` - ${enc.movePenalty} (${enc.tier === 'overloaded' ? 'OVERLOAD' : 'Heavy'})`
                : '';
            return `Base ${baseMv} MV${armorNote}${encNote} = ${activeMember.maxMoves} MV (Tip: bump an adjacent ally with WASD/Arrows to swap for 1 MV!)`;
          })()
        : '';
      const who =
        state.combat.phase === 'party'
          ? `PARTY INIT (${state.combat.partyInitiative} vs ${state.combat.monsterInitiative})`
          : `FOES ACTING (${state.combat.monsterInitiative} vs ${state.combat.partyInitiative})`;
      this.topBarEl.innerHTML = `
        <div class="top-group top-location">
          <span class="top-stat"><span class="val-red">COMBAT — R${state.combat.round}</span></span>
          <span class="top-stat">${who}</span>
          ${inDark ? `<span class="top-stat" title="Pitch Darkness: -4 Attack & -2 AC! Cast Light or light a torch!"><span class="val-red">DARK (-4 ATK / -2 AC)</span></span>` : ''}
        </div>
        <div class="top-group top-resources">
          <span class="top-stat">
            <span class="label">ACTIVE</span>
            <span class="val-gold">${activeMember ? `${esc(activeMember.name)} (${getRoleShortLabel(activeMember)})` : 'FOES...'}</span>
          </span>
          ${activeMember ? `<span class="top-stat" title="${moveTip}"><span class="label">MV</span> <span class="${encClass}">${activeMember.movesRemaining}/${activeMember.maxMoves}</span></span>` : ''}
          ${loadStatHtml}
        </div>
        ${this.renderTopBarActions({ hidePack: true })}
      `;
      return;
    }

    const inDark = this.controller.isPartyInDarkness();
    const torchPct = Math.round((state.supplies.torchTurnsLeft / 60) * 100);
    const mom = getDelveMomentum(state.delveStreak ?? 0);
    const momClass = mom.tier >= 4 ? 'val-orange' : mom.tier >= 2 ? 'val-gold' : 'val-cyan';
    const keyCount = state.keys?.length ?? 0;
    const keyNames = (state.keys ?? [])
      .map((k) => {
        if (k.dungeonName && k.scope === 'floor' && k.floorDepth) {
          return `${k.name} (${k.dungeonName} Fl ${k.floorDepth})`;
        }
        if (k.dungeonName) return `${k.name} (${k.dungeonName})`;
        return k.name;
      })
      .join(', ');

    const heroTorchCarrier = this.controller.getHeroTorchCarrier();
    const hasRevealing = this.controller.hasPartyTrait('revealing');
    const hasGlowingSword = this.controller.hasPartyTrait('glowing_light');
    const lightSpellLeft = state.supplies.lightSpellTurns ?? 0;
    const torchBearerNote = this.controller.hasActiveTorchbearer()
      ? 'Held by your Torchbearer hireling (6.2 tile radius; all heroes keep both hands free!).'
      : lightSpellLeft > 0
        ? `Magical Light spell active (${lightSpellLeft}T remaining; both hands free!).`
        : hasRevealing
          ? 'Lantern of Revealing / True Sight relic provides permanent magical light (both hands free!).'
          : hasGlowingSword
            ? 'Radiant Blade casts permanent magical light (no torches needed!).'
            : heroTorchCarrier
              ? `No Torchbearer! ${heroTorchCarrier.name} holds the torch in their off-hand (stows shield, -2 ATK on 2H weapons). Change carrier in [I] Sheet or hire a Torchbearer!`
              : 'Torchlight remaining.';

    const hasInfra = this.controller
      .getLivingHeroes()
      .some((h) => h.heroClass && CLASS_META[h.heroClass].hasInfravision);
    const floorEnv = getFloorEnvironment(floor, dungeon?.theme ?? 'crypt');
    const cal = getCalendarDate(state.world.day);
    const isSunlitOutdoor = this.controller.isFloorSunlit(floor);
    const darkLabel = hasInfra ? 'INFRAVISION (DARK -4 ATK/-2 AC)' : 'PITCH DARK (-4 ATK/-2 AC)';
    const lightStatHtml = isSunlitOutdoor
      ? `<span class="top-stat" title="Open-Sky Daylight (${cal.seasonLabel} · ${this.controller.getTimeOfDay().toUpperCase()}): Full natural visibility, 0 torch burn!"><span class="val-gold">${cal.seasonIcon} SUNLIT</span> <span class="label">(${state.supplies.torches} Torches)</span></span>`
      : inDark
      ? `<span class="top-stat" title="1981 B/X Darkness${hasInfra ? ' (Dwarf/Elf Thermal Infravision: cold blue-gray stone + red heat signatures on living foes; undead & oozes stay cold!)' : ''}: -4 ATK, -2 AC, -2 Init, no ranged attacks, cannot Search or read clues!"><span class="val-red">${darkLabel}</span>${state.supplies.torches > 0 ? `<button type="button" class="btn btn-sm btn-gold" data-action="light-torch">[T] Torch (${state.supplies.torches})</button>` : ''}</span>`
      : state.supplies.torchTurnsLeft <= 0 && (hasRevealing || hasGlowingSword)
        ? `<span class="top-stat" title="${esc(torchBearerNote)}"><span class="label">LIGHT</span> <span class="val-cyan">${hasGlowingSword ? 'RADIANT BLADE' : 'REVEALING RELIC'}</span> <span class="label">(0 Torches)</span></span>`
        : state.supplies.torchTurnsLeft <= 0 && lightSpellLeft > 0
          ? `<span class="top-stat" title="${esc(torchBearerNote)}"><span class="label">LIGHT SPELL</span> <span class="val-cyan">${lightSpellLeft}T</span> <span class="label">(${state.supplies.torches} Torches)</span></span>`
          : `<span class="top-stat" title="${esc(torchBearerNote)}">
                <span class="label">LIGHT</span>
                <span class="val-orange">${state.supplies.torchTurnsLeft}T</span>
                <span class="torch-meter"><span class="torch-meter-fill" style="display:block;inline-size:${torchPct}%"></span></span>
                <span class="label">(${state.supplies.torches}${heroTorchCarrier ? ` · ${esc(heroTorchCarrier.name)}` : ''})</span>
              </span>`;

    const cartObj = state.cart;
    const cartTopBtn =
      cartObj?.attached && floor?.isExteriorClearing
        ? `<button type="button" class="btn btn-sm btn-gold" data-action="open-cart" title="Load/Unload Expedition Cart (${(cartObj.haulGp + cartObj.goldGp).toLocaleString()} GP · ${cartObj.items.length} items)">🛒 Cart (${(cartObj.haulGp + cartObj.goldGp).toLocaleString()}g)</button>`
        : '';
    const atlasTopBtn = dungeon?.horizontalMegadungeon
      ? `<button type="button" class="btn btn-sm" data-action="open-megadungeon-atlas" title="View Megadungeon Sectors & Surface Entrance Status">🗺️ Atlas</button>`
      : '';
    const floorTitle =
      floor?.sectorName ??
      dungeon?.floorLabels?.[floor?.depth ?? 0] ??
      (floor?.isExteriorClearing ? 'OUTSIDE STAGING CAMP' : `FL ${floor?.depth ?? 1}`);

    this.topBarEl.innerHTML = `
      <div class="top-group top-location">
        <span class="top-stat" title="${esc(floorEnv.biomeRuleLabel)}"><span class="val-gold">${esc(dungeon?.name ?? 'DUNGEON')} — ${esc(floorTitle)}</span></span>
        ${lightStatHtml}
        ${floor?.isExteriorClearing ? '' : `<span class="top-stat" title="Delve Momentum: Clear rooms, open chests & descend deeper in one run to boost XP tally, chest gold & rare loot odds!"><span class="label">STREAK</span> <span class="${momClass}">${mom.label}</span></span>`}
      </div>
      <div class="top-group top-resources">
        <span class="top-stat" title="Carried Dungeon Haul — return safely to any Town to bank gold &amp; convert to 1:1 XP!"><span class="label">HAUL</span> <span class="val-gold">${state.carriedGp}</span></span>
        ${soloLoadStatHtml}
        ${loadStatHtml}
        <span class="top-stat" title="Iron Rations for [C] Field Camp"><span class="label">RAT</span> <span class="${state.supplies.rations === 0 ? 'val-red' : ''}">${state.supplies.rations}</span></span>
        <span class="top-stat"><span class="label">OIL</span> ${state.supplies.oilFlasks}</span>
        <span class="top-stat"><span class="label">SPK</span> ${state.supplies.ironSpikes}</span>
        ${keyCount > 0 ? `<span class="top-stat" title="Carried Dungeon Keys (unlock locked doors silently): ${esc(keyNames)}"><span class="label">KEYS</span> <span class="val-gold">${keyCount}</span></span>` : ''}
        ${(state.supplies.holyWaterVials ?? 0) > 0 ? `<span class="top-stat" title="Consecrated Holy Water vials — throw in combat for 1d8 radiant damage + 1d4 splash vs Undead!"><span class="label">HOLY</span> <span class="val-gold">${state.supplies.holyWaterVials}</span></span>` : ''}
      </div>
      ${this.renderTopBarActions({ extraPrefixHtml: `${atlasTopBtn}${cartTopBtn}` })}
    `;
  }

  private renderMinimapToggleButton(): void {
    const loc = this.controller.state.world.currentLocation;
    if (this.owZoomControlsEl) {
      this.owZoomControlsEl.hidden = loc.kind !== 'overworld';
    }
    const btn = this.minimapToggleEl;
    if (!btn) return;
    const inTownStreet =
      loc.kind === 'town' &&
      !this.controller.getCurrentBuildingId() &&
      !this.controller.isInsideStronghold() &&
      this.townView.kind !== 'map';
    const inDungeon = loc.kind === 'dungeon';
    const showBtn = inTownStreet || inDungeon;
    btn.hidden = !showBtn;
    if (!showBtn) return;
    const on = Boolean(this.isMinimapEnabled?.());
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '🗺 Map ✕' : '🗺 Map';
    btn.title = on ? 'Hide minimap' : 'Show minimap';
  }

  private renderViewportOverlay(): void {
    const state = this.controller.state;
    if (this.controller.isPartyWiped() && state.world.currentLocation.kind !== 'town') {
      const dun = getCurrentDungeon(state);
      const homeTownId = dun?.connectedTownId ?? 'oakhaven';
      const homeTownName = state.world.towns[homeTownId]?.name ?? 'Oakhaven';
      this.overlayEl.className = 'viewport-overlay center';
      this.overlayEl.innerHTML = `
        <div class="wipe-card">
          <h2>EXPEDITION LOST</h2>
          <p>Every adventurer fell in the Borderlands. Their names are carved in the Hall of the Fallen — your Towns, Bank Vault, Quests &amp; explored maps remain intact!</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
            <button type="button" class="btn btn-gold" data-action="return-after-wipe-rally">⚔️ Return to ${esc(homeTownName)} &amp; Rally Fresh 4-Hero Band</button>
            <button type="button" class="btn" data-action="return-after-wipe">Return to ${esc(homeTownName)} Tavern (Pick Recruits)</button>
          </div>
        </div>
      `;
      return;
    }

    if (state.world.currentLocation.kind === 'overworld') {
      const ow = this.controller.getOverworldState();
      const enc = ow.pendingEncounter;
      if (enc) {
        this.overlayEl.className = 'viewport-overlay center';
        const availGp = state.carriedGp + state.treasuryGp + (state.bankedGp ?? 0);
        const living = this.controller.getLivingHeroes();
        const hasThief = living.some((h) => h.heroClass === 'thief');
        const hasElfHalfling = living.some((h) => h.heroClass === 'elf' || h.heroClass === 'halfling');
        const evadePct = Math.round(
          Math.min(
            0.92,
            (enc.isCaravanAmbush ? 0.25 : 0.5) + (hasThief ? 0.22 : 0) + (hasElfHalfling ? 0.12 : 0)
          ) * 100
        );
        const buttons = enc.friendly
          ? `
            <button type="button" class="btn btn-gold" data-action="ow-encounter" data-choice="friendly_accept">${
              enc.friendlyKind === 'pilgrims'
                ? 'Share Campfire (Heal + Cure)'
                : enc.friendlyKind === 'elven_wardens'
                  ? 'Accept Maps & Trail Bread'
                  : enc.friendlyKind === 'smuggler_skiff'
                    ? 'Trade Provisions (10 GP)'
                    : 'Buy Torches & Rations (8 GP)'
            }</button>
            <button type="button" class="btn" data-action="ow-encounter" data-choice="dismiss">Farewell</button>
          `
          : `
            <button type="button" class="btn btn-danger" data-action="ow-encounter" data-choice="fight">Draw Steel! (Battlemap)</button>
            <button type="button" class="btn btn-gold" data-action="ow-encounter" data-choice="evade">Scout &amp; Evade (${evadePct}%)</button>
            ${
              enc.bribeGp
                ? `<button type="button" class="btn" data-action="ow-encounter" data-choice="bribe" ${availGp < enc.bribeGp ? 'disabled' : ''}>Pay Tribute (${enc.bribeGp} GP)</button>`
                : ''
            }
          `;
        this.overlayEl.innerHTML = `
          <div class="wipe-card" style="max-inline-size:440px;border-color:${enc.friendly ? '#62e5ff' : '#d99a2b'};">
            <h2 style="color:${enc.friendly ? '#62e5ff' : '#ffd859'};font-size:15px;">${esc(enc.title)}</h2>
            <p style="font-size:12px;line-height:1.5;">${esc(enc.description)}</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:10px;">
              ${buttons}
            </div>
          </div>
        `;
        return;
      }
      const rs = this.controller.getOverworldRationStatus();
      if (!rs.onTownHex && rs.level !== 'ok') {
        this.overlayEl.className = 'viewport-overlay top-banner';
        const isDanger = rs.level === 'starving' || rs.level === 'empty';
        const headline =
          rs.level === 'starving'
            ? rs.starvationDays >= 3
              ? `☠ CRITICAL STARVATION (Day ${rs.starvationDays}): -1d6 LETHAL HP/day · 45% Slower · -2 ATK!`
              : rs.starvationDays === 2
                ? `☠ STARVING (Day 2): -1d4 HP/day · Hirelings may desert! · 45% Slower · -2 ATK`
                : `⚠ OUT OF RATIONS — FAMISHED (Day 1): -1d3 HP/day · 45% Slower · -1 ATK`
            : rs.level === 'empty'
              ? `⚠ OUT OF RATIONS (${rs.total}/${rs.dailyBurn} needed for tomorrow) — Starvation begins next day!`
              : `⚠ RATIONS RUNNING LOW — ${rs.total} left (~${rs.daysLeft.toFixed(1)}d at ${rs.dailyBurn}/day)`;
        const actionHtml = rs.canForageHere
          ? `<button type="button" class="btn btn-sm ${isDanger ? 'btn-danger ration-pulse-btn' : 'btn-gold'}" data-action="ow-forage">[F] Forage Here (0.5d)</button>`
          : `<span class="alert-barren">Barren hex — march to Plains, Forest, or Town!</span>`;
        this.overlayEl.innerHTML = `
          <div class="overworld-alert-banner ${isDanger ? 'alert-danger' : 'alert-warn'}">
            <span>${esc(headline)}</span>
            ${actionHtml}
          </div>
        `;
        return;
      }
      this.overlayEl.className = 'viewport-overlay';
      this.overlayEl.innerHTML = '';
      return;
    }

    if (state.world.currentLocation.kind !== 'dungeon') {
      this.overlayEl.className = 'viewport-overlay';
      this.overlayEl.innerHTML = '';
      return;
    }

    if (this.controller.isPartyWiped()) {
      this.overlayEl.className = 'viewport-overlay center';
      this.overlayEl.innerHTML = `
        <div class="wipe-card">
          <h2>EXPEDITION LOST</h2>
          <p>Every adventurer fell beneath Oakhaven. Their names are carved in the Hall of the Fallen — and the mapped crypt remains as they left it.</p>
          <button type="button" class="btn btn-gold" data-action="return-after-wipe">Return to Oakhaven &amp; Recruit</button>
        </div>
      `;
      return;
    }

    this.overlayEl.className = 'viewport-overlay';
    const floor = getCurrentFloor(state);
    const leader = this.controller.getLeader();
    if (!floor || !leader) {
      this.overlayEl.innerHTML = '';
      return;
    }

    if (state.combat.active) {
      const caveExit = (floor.portals ?? []).find(
        (p) => p.kind === 'cave_mouth' && p.shortLabel === 'TO RAVINE'
      );
      const heroOnCaveExit =
        state.combat.phase === 'party' &&
        Boolean(caveExit) &&
        this.controller.getLivingHeroes().some((h) => h.x === caveExit!.x && h.y === caveExit!.y);
      const heroOnStairsUp =
        state.combat.phase === 'party' &&
        this.controller.getLivingHeroes().some((h) => floor.tiles[h.y]?.[h.x] === 'stairs_up');
      const darkBanner = this.controller.isPartyInDarkness()
        ? `<div class="stairs-prompt" style="border-color:var(--accent-red);background:rgba(46,12,18,0.92);color:#ff9c9c;"><span>PITCH DARKNESS — -4 ATK · -2 AC · -2 INIT · NO RANGED SHOTS!</span></div>`
        : '';
      if (heroOnCaveExit || heroOnStairsUp) {
        const isWildernessSkirmish =
          state.world.currentLocation.kind === 'dungeon' &&
          state.world.currentLocation.dungeonId === '__wilderness__';
        const townName =
          state.world.towns[getCurrentDungeon(state)?.connectedTownId ?? 'oakhaven']?.name ?? 'Town';
        const dun = getCurrentDungeon(state);
        const isOverlandDungeon = Boolean(dun && getDungeonHexes()[dun.id]);
        const escapeLabel = isWildernessSkirmish
          ? 'Flee to Overworld Map'
          : heroOnCaveExit
            ? 'Flee Out to Ravine of Chaos'
            : floor.depth === 1
              ? isOverlandDungeon
                ? 'Flee Out to Overworld Map'
                : `Flee Up to ${townName}`
              : `Flee Up to Floor ${floor.depth - 1}`;
        const spotLabel = isWildernessSkirmish
          ? 'At Trail Edge'
          : heroOnCaveExit
            ? 'At Cave Mouth Exit'
            : 'At Entry Stairs';
        this.overlayEl.innerHTML = `
          ${darkBanner}
          <div class="stairs-prompt">
            <span>${spotLabel}</span>
            <button type="button" class="btn btn-gold btn-sm" data-action="use-stairs" title="Break off combat (adjacent foes get 1 parting blow)">[E] ${esc(escapeLabel)}</button>
          </div>
        `;
      } else {
        this.overlayEl.innerHTML = darkBanner;
      }
      return;
    }

    const parley = this.controller.getParleyCandidate();
    if (parley) {
      const { leader: monLeader, group, bribeGp, rationCost, hasRivalsOnFloor } = parley;
      const availGp = state.carriedGp + state.treasuryGp;
      const chaMod = abilityMod(leader.abilities.cha);
      const isSurr = monLeader.disposition === 'surrendered';
      const facLabel = getFactionLabel(monLeader.faction);
      const inciteCost = isSurr ? 0 : 20;
      const talkNamedBtn = monLeader.dialogueNpcId
        ? `<button type="button" class="btn btn-gold btn-sm" data-action="talk-npc" data-npc-id="${esc(monLeader.dialogueNpcId)}" data-monster-id="${esc(monLeader.id)}" title="Speak directly with ${esc(monLeader.name)}">Talk to ${esc(monLeader.name)}</button>`
        : '';
      const parleyThief = this.controller.getLivingHeroes().find((h) => h.heroClass === 'thief');
      const canPickPocketParley = Boolean(parleyThief && !monLeader.pickpocketed && !monLeader.undead);
      const ppChance = parleyThief
        ? getThiefSkills(parleyThief, Boolean(state.supplies.hasThievesTools), leader.id === parleyThief.id).pickPocketsPct
        : 0;
      const pickPocketBtn = canPickPocketParley
        ? `<button type="button" class="btn btn-sm" data-action="parley-action" data-parley="pickpocket" title="Risky Thief Pick Pocket (${ppChance}%): lift GP & potions silently — getting caught starts combat!">Pick Pocket (${ppChance}%)</button>`
        : '';
      this.overlayEl.innerHTML = `
        <div class="stairs-prompt" style="flex-wrap:wrap;justify-content:center;gap:6px;max-inline-size:94%">
          <span>${isSurr ? 'SURRENDERED' : 'PARLEY'}: ${esc(monLeader.name)}${group.length > 1 ? ` (+${group.length - 1} ${facLabel}s)` : ` (${facLabel})`}</span>
          ${talkNamedBtn}
          <button type="button" class="btn ${talkNamedBtn ? '' : 'btn-gold'} btn-sm" data-action="parley-action" data-parley="negotiate" title="${isSurr ? 'Accept surrender for 15 GP tribute & dungeon tip' : `Roll 2d6${formatMod(chaMod)} CHA${monLeader.friendlyReaction ? '+2' : ''} vs 8 for Truce & secret tip`}">${isSurr ? 'Spare (+15 GP)' : `Parley (CHA ${formatMod(chaMod)})`}</button>
          <button type="button" class="btn btn-sm" data-action="parley-action" data-parley="bribe" ${availGp < bribeGp ? 'disabled' : ''} title="Pay ${bribeGp} GP for guaranteed Truce & a secret/trap hint">Bribe (${bribeGp} GP)</button>
          <button type="button" class="btn btn-sm" data-action="parley-action" data-parley="rations" ${state.supplies.rations < rationCost ? 'disabled' : ''} title="Share ${rationCost} Iron Ration(s) for safe passage (Truce)">Feed (${rationCost}r)</button>
          ${hasRivalsOnFloor ? `<button type="button" class="btn btn-sm" data-action="parley-action" data-parley="incite" ${availGp < inciteCost ? 'disabled' : ''} title="Send them raiding their rival faction on this floor!">${inciteCost > 0 ? `Incite Rivals (${inciteCost} GP)` : 'Incite Rivals (Free)'}</button>` : ''}
          ${pickPocketBtn}
          <button type="button" class="btn btn-danger btn-sm" data-action="parley-action" data-parley="attack">Attack</button>
        </div>
      `;
      return;
    }

    const tile = floor.tiles[leader.y][leader.x];
    const nearbyPortal = (floor.portals ?? []).find(
      (p) => Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1
    );

    if (
      state.world.currentLocation.kind === 'dungeon' &&
      state.world.currentLocation.dungeonId === '__wilderness__' &&
      !state.combat.active
    ) {
      this.overlayEl.innerHTML = `
        <div class="stairs-prompt">
          <span>Wilderness Skirmish Cleared!</span>
          <button type="button" class="btn btn-gold btn-sm" data-action="ow-return-from-skirmish">[E] Return to Overworld Map</button>
        </div>
      `;
      return;
    }

    if (tile === 'stairs_up') {
      const isB6Streets = floor.blueprintId === 'b6_streets_f2';
      const isB6Chambers = floor.blueprintId === 'b6_chambers_f3';
      const isRavineTrailhead = floor.blueprintId === 'caves_of_chaos_ravine';
      const isChaosCaveExit =
        floor.blueprintId === 'caves_of_chaos_f1' ||
        floor.blueprintId === 'caves_of_chaos_f2' ||
        floor.blueprintId === 'caves_of_chaos_f3' ||
        floor.blueprintId === 'caves_of_chaos_f4';
      const currDun = getCurrentDungeon(state);
      const isOverlandExit = Boolean(currDun && getDungeonHexes()[currDun.id]);
      const label = floor.isExteriorClearing
        ? `Exit to World Map${state.carriedGp > 0 ? ` (Haul: ${state.carriedGp} GP)` : ''}`
        : floor.depth === 1 || floor.scriptState?.collapseActive || isB6Streets || isB6Chambers
          ? isOverlandExit
            ? `Exit to Staging Clearing${state.carriedGp > 0 ? ` (Haul: ${state.carriedGp} GP)` : ''}`
            : `Return to ${isB6Streets || isB6Chambers ? 'Specularum' : 'Town'} & Tally XP (+${state.carriedGp} GP)`
          : isChaosCaveExit
            ? 'Step Out into the Ravine of Chaos'
            : `Ascend to Floor ${floor.depth - 1}`;
      const title = floor.isExteriorClearing
        ? 'Wilderness Trailhead'
        : floor.scriptState?.collapseActive
          ? 'Sunlit Escape Shaft (Pit Collapsing!)'
          : isRavineTrailhead
            ? 'Ravine Trailhead'
            : isChaosCaveExit
              ? 'Cave Mouth Exit'
              : isB6Streets
                ? 'Vinter’s Lane Alley / Cellar Hatch'
                : isB6Chambers
                  ? 'Blue Water Mead Hall Exit'
                  : 'Stone Stairs Up';
      const secondaryBtn = isB6Streets
        ? `<button type="button" class="btn btn-sm" data-action="use-stairs-prev">Descend Hatch &rarr; Cellars (F1)</button>`
        : isB6Chambers
          ? `<button type="button" class="btn btn-sm" data-action="use-stairs-prev">Return to Streets (F2)</button>`
          : '';
      this.overlayEl.innerHTML = `
        <div class="stairs-prompt">
          <span>${title}</span>
          <button type="button" class="btn btn-gold btn-sm" data-action="use-stairs">[E] ${label}</button>
          ${secondaryBtn}
        </div>
      `;
    } else if (tile === 'stairs_down') {
      const isB6CellarUp = floor.blueprintId === 'b6_cellars_f1';
      const isB6MeadHall = floor.blueprintId === 'b6_streets_f2';
      const downTitle = floor.isExteriorClearing
        ? 'Dungeon Entrance Archway'
        : isB6CellarUp
          ? 'Cellar Stairs Up to Specularum Streets (Act II)'
          : isB6MeadHall
            ? 'Blue Water Mead Hall Entrance (Act III)'
            : `Stairs Down to Floor ${floor.depth + 1}`;
      const downAction = floor.isExteriorClearing
        ? 'Enter Floor 1'
        : isB6CellarUp
          ? 'Climb Up to Streets'
          : isB6MeadHall
            ? 'Enter Mead Hall (Act III)'
            : 'Descend Deeper';
      this.overlayEl.innerHTML = `
        <div class="stairs-prompt">
          <span>${downTitle}</span>
          <button type="button" class="btn btn-gold btn-sm" data-action="use-stairs">[E] ${downAction}</button>
        </div>
      `;
    } else if (nearbyPortal) {
      const actionLabel =
        nearbyPortal.kind === 'cave_mouth'
          ? nearbyPortal.shortLabel === 'TO RAVINE'
            ? '[E] Exit to Ravine'
            : `[E] Enter ${nearbyPortal.shortLabel ?? 'Cave'}`
          : '[E] Activate Portal';
      this.overlayEl.innerHTML = `
        <div class="stairs-prompt">
          <span>${esc(nearbyPortal.name)}</span>
          <button type="button" class="btn btn-gold btn-sm" data-action="use-stairs">${esc(actionLabel)}</button>
        </div>
      `;
    } else if (this.controller.isPartyInDarkness()) {
      const hasInfra = this.controller
        .getLivingHeroes()
        .some((h) => h.heroClass && CLASS_META[h.heroClass].hasInfravision);
      const darkMsg = hasInfra
        ? 'THERMAL INFRAVISION (PITCH DARK) — Cold stone, red heat on living foes, undead unseen as heat · -4 ATK · -2 AC · No Search/Ranged!'
        : 'PITCH DARKNESS — -4 ATK · -2 AC · -2 Init · Cannot Search, Read Clues, or Shoot Ranged!';
      this.overlayEl.innerHTML = `
        <div class="stairs-prompt" style="border-color:var(--accent-red);background:rgba(46,12,18,0.92);color:#ff9c9c;">
          <span>${darkMsg}</span>
          ${state.supplies.torches > 0 ? `<button type="button" class="btn btn-gold btn-sm" data-action="light-torch">[T] Light Torch (${state.supplies.torches})</button>` : ''}
        </div>
      `;
    } else {
      this.overlayEl.innerHTML = '';
    }
  }

  private renderLog(): void {
    const entries = this.controller.state.log;
    this.logEl.innerHTML = entries
      .map((e) => `<div class="log-line ${e.tone}">&gt; ${esc(e.text)}</div>`)
      .join('');
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private describeItemCombatStats(item: InventoryItem): string {
    if (item.category === 'weapon') {
      const w = WEAPONS[item.templateId];
      if (!w) return '';
      const masteryType = WEAPONS[getMasteryWeaponKey(item.templateId)]?.name ?? w.name;
      const bonus = item.identified && (item.magicBonus ?? 0) > 0 ? `+${item.magicBonus}` : '';
      const reach = w.range > 1 ? `Rng ${w.range}` : 'Melee';
      const hands = w.twoHanded ? ' · 2H' : '';
      return `${masteryType} · ${w.damageDice}d${w.damageSides}${bonus} · ${reach}${hands}`;
    }
    if (item.category === 'armor') {
      const a = ARMORS[item.templateId];
      if (!a) return '';
      const bonus = item.identified ? (item.magicBonus ?? 0) : 0;
      return `AC ${a.baseAc + bonus}${a.id === 'plate' ? ' · Heavy (3 MV)' : ''}`;
    }
    if (item.category === 'shield') {
      const bonus = item.identified ? (item.magicBonus ?? 0) : 0;
      return `+${1 + bonus} AC`;
    }
    if ((item.category === 'ring' || item.category === 'trinket') && item.identified && (item.magicBonus ?? 0) > 0) {
      return `+${item.magicBonus} AC`;
    }
    if (item.category === 'scroll' && item.spellId && SPELLS[item.spellId]) {
      const sp = SPELLS[item.spellId];
      return `${sp.school === 'divine' ? 'Divine' : 'Arcane'} L${sp.level}`;
    }
    return '';
  }

  private portraitFor(m: PartyMember): string {
    const atlas = getSpriteAtlas();
    const key =
      m.kind === 'hero' && m.heroClass
        ? m.heroClass
        : m.hirelingRole === 'warhound'
          ? 'wolf'
          : m.hirelingRole ?? 'torchbearer';
    return atlas.portraitUrls[key] ?? atlas.portraitUrls.fighter;
  }

  private renderMemberCard(m: PartyMember, idx: number, allowReorder: boolean, inTown = false): string {
    const state = this.controller.state;
    const isCombat = state.combat.active;
    const isActive = isCombat && state.combat.activeMemberId === m.id;
    const isDone = isCombat && m.alive && m.movesRemaining <= 0 && m.hasActed;
    const isUndoable = isDone && this.controller.canUndoEndedTurnForMember(m.id);
    const hpPct = m.maxHp > 0 ? Math.max(0, Math.round((m.hp / m.maxHp) * 100)) : 0;
    const hpClass = hpPct <= 35 ? 'low' : hpPct <= 65 ? 'mid' : '';
    const enc = computePartyEncumbrance(state);
    const holdingTorch = this.controller.isMemberHoldingOffhandTorch(m);
    const ac = getMemberAc(m, false, enc.acPenalty, holdingTorch);
    const weapon = getMemberWeapon(m);
    const atk = getMemberAttackBonus(m, false, holdingTorch);
    const atkStr = formatMod(atk);

    const classes = [
      'member-card',
      m.kind === 'hireling' ? 'hireling' : '',
      !m.alive ? 'dead' : '',
      isActive ? 'active-turn' : '',
      isDone ? 'turn-done' : '',
      isCombat && m.alive && (!isDone || isUndoable) ? 'clickable' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const statusTags: string[] = [];
    if (this.controller.isMemberGuardingCartUnderground(m)) {
      statusTags.push('GUARDING CART');
    } else if (state.cart?.guardMemberId === m.id) {
      statusTags.push('CART GUARD');
    }
    if (holdingTorch) statusTags.push('TORCH');
    if (m.poisoned) statusTags.push('PSN');
    if (m.diseased) statusTags.push('FEVER');
    if (m.petrified) statusTags.push('STONE');
    if ((m.paralyzedRounds ?? 0) > 0 && !m.petrified) statusTags.push('PARA');
    if ((m.blindedRounds ?? 0) > 0) statusTags.push('BLIND');
    if ((m.silencedRounds ?? 0) > 0) statusTags.push('SIL');
    if ((m.stenchedRounds ?? 0) > 0) statusTags.push('SICK');
    if ((m.laughingRounds ?? 0) > 0) statusTags.push('LAUGH');
    if (m.pitCursed) statusTags.push('CURSED');
    if (m.invisible) statusTags.push('INV');
    if ((m.mirrorImages ?? 0) > 0) statusTags.push(`IMGx${m.mirrorImages}`);
    if ((m.shieldBuffRounds ?? 0) > 0) statusTags.push('SHD');
    if ((m.protEvilRounds ?? 0) > 0) statusTags.push('PROT');
    if ((m.blessCombatRounds ?? 0) > 0) statusTags.push('BLESS');

    const spellSummary =
      m.spellsMemorized.length > 0 || m.scrolls.length > 0
        ? `Sp:${m.spellsRemaining.length}/${m.spellsMemorized.length}${m.scrolls.length ? `+${m.scrolls.length}S` : ''}`
        : `${weapon.name}${m.weaponMagicBonus ? `+${m.weaponMagicBonus}` : ''} (${atkStr})`;

    const subText =
      isCombat && m.alive && !isDone
        ? `MV ${m.movesRemaining}/${m.maxMoves} · ${spellSummary}`
        : isUndoable
          ? `Turn skipped — click to Undo`
          : statusTags.length > 0
            ? `[${statusTags.join('/')}] ${spellSummary}`
            : spellSummary;

    const soloScout = this.controller.getSoloScout();
    const canSoloScout =
      !inTown &&
      !isCombat &&
      state.world.currentLocation.kind === 'dungeon' &&
      m.kind === 'hero' &&
      m.alive &&
      this.controller.getLivingParty().length > 1;
    const soloBtn = canSoloScout
      ? soloScout?.id === m.id
        ? `<button type="button" class="btn btn-sm btn-gold" data-action="regroup-party" title="Reunite waiting companions with ${esc(m.name)}">🔗 Regroup</button>`
        : `<button type="button" class="btn btn-sm" data-action="scout-solo" data-member-id="${m.id}" title="Detach ${esc(m.name)} to scout ahead alone while the rest of the party holds position with the torch!">🗡 Scout</button>`
      : '';

    const orderControls =
      allowReorder && m.alive
        ? `<span class="order-btns">
            ${soloBtn}
            <button type="button" class="btn btn-sm" data-action="open-sheet" data-member-id="${m.id}" title="Open Party &amp; Pack for ${esc(m.name)} [I]">Inspect</button>
            <button type="button" class="btn btn-sm" data-action="order-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="btn btn-sm" data-action="order-down" data-idx="${idx}" ${idx === state.party.length - 1 ? 'disabled' : ''}>↓</button>
            ${inTown ? `<button type="button" class="btn btn-sm btn-danger" data-action="dismiss-member" data-member-id="${m.id}" title="Dismiss from party">×</button>` : ''}
          </span>`
        : m.alive
          ? `<span class="order-btns">${soloBtn}<button type="button" class="btn btn-sm" data-action="open-sheet" data-member-id="${m.id}" title="Open Party &amp; Pack for ${esc(m.name)} [I]">Inspect</button></span>`
          : inTown && m.kind === 'hireling'
            ? `<button type="button" class="btn btn-sm btn-danger" data-action="dismiss-member" data-member-id="${m.id}" title="Dismiss fallen hireling">×</button>`
            : '';

    const levelBadge =
      inTown && canLevelUp(m)
        ? `<button type="button" class="btn btn-gold btn-sm" data-action="level-up" data-member-id="${m.id}">LVL UP!</button>`
        : '';
    const levelReadyPill =
      !inTown && canLevelUp(m)
        ? ' <span class="pill-badge" title="Return to a Town to level up!">LVL READY</span>'
        : '';

    const pointBadge =
      soloScout && m.alive
        ? soloScout.id === m.id
          ? ' <span class="pill-badge" style="border-color:#62e5ff;color:#62e5ff;" title="Scouting ahead solo while the party holds position with the torch!">SOLO SCOUT</span>'
          : ' <span class="pill-badge" style="opacity:0.65" title="Holding position while your Solo Scout creeps ahead.">HOLDING</span>'
        : idx === 0 && m.alive
          ? m.heroClass === 'thief'
            ? ' <span class="pill-badge" title="Thief on Point: Passive trap & secret scouting, 95% Search, +10% Disarm, +1 Round 1 Initiative — high risk up front!">POINT SCOUT</span>'
            : ' <span class="pill-badge" style="opacity:0.75" title="Party Leader (Marches in front & takes first contact). Put a Thief on point for scouting bonuses!">LEAD</span>'
          : '';

    const packHasBagCard = state.pack.some((it) => it.trait === 'bag_of_holding');
    const heroCarryMeta =
      m.kind === 'hero' && m.alive
        ? (() => {
            const isActiveScout = soloScout?.id === m.id;
            const se = computeSoloScoutEncumbrance(m, isActiveScout ? (state.soloHaulCn ?? 0) : 0, packHasBagCard);
            const carryColor = isActiveScout
              ? se.freeCn === 0 || se.tier === 'overloaded'
                ? '#ff7a7a'
                : se.tier === 'heavy'
                  ? '#ffb86b'
                  : '#62e5ff'
              : 'var(--text-dim)';
            const tip = `${m.name} Personal Carry: ${se.loadCn} cn carried · ${se.capacityCn} cn normal capacity · ${se.hardCapCn} cn hard lift cap (+${se.freeCn.toLocaleString()} cn free for solo loot${se.bagCapacityCn > 0 ? ', incl. Bag of Holding' : ''})`;
            return `<span style="color:${carryColor}" title="${esc(tip)}">⚖ ${se.loadCn}/${se.hardCapCn}cn${isActiveScout ? ` (+${se.freeCn.toLocaleString()})` : ''}</span>`;
          })()
        : '';

    const formatCompactXp = (n: number): string => {
      if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
      if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
      return String(n);
    };
    const xpMetaHtml =
      m.kind === 'hero'
        ? `<span title="Experience: ${m.xp.toLocaleString()} / ${m.nextLevelXp.toLocaleString()} XP">XP ${formatCompactXp(m.xp)}/${formatCompactXp(m.nextLevelXp)}</span>`
        : `<span>Morale ${m.morale}</span>`;
    const xpBarHtml =
      m.kind === 'hero' && m.heroClass
        ? (() => {
            const xpReady = canLevelUp(m);
            const isMaxLv = m.level >= MAX_HERO_LEVEL;
            const floorXp = CLASS_META[m.heroClass].xpTable[m.level] ?? 0;
            const span = Math.max(1, m.nextLevelXp - floorXp);
            const xpPct =
              isMaxLv || xpReady
                ? 100
                : Math.max(0, Math.min(100, Math.round(((m.xp - floorXp) / span) * 100)));
            const xpTip = isMaxLv
              ? `Max Level (${m.xp.toLocaleString()} XP)`
              : xpReady
                ? `Level Up Ready! (${m.xp.toLocaleString()} / ${m.nextLevelXp.toLocaleString()} XP)`
                : `XP Progress: ${m.xp.toLocaleString()} / ${m.nextLevelXp.toLocaleString()} (${xpPct}%)`;
            return `<div class="xp-bar" title="${esc(xpTip)}"><div class="xp-fill${xpReady ? ' ready' : ''}" style="inline-size:${xpPct}%"></div></div>`;
          })()
        : '';

    const guardingSurface = this.controller.isMemberGuardingCartUnderground(m);
    return `
      <div class="${classes}" title="${esc(guardingSurface ? `${m.name} is stationed outside guarding your Expedition Cart` : getClassTitle(m))}" ${isCombat && m.alive && !guardingSurface ? `data-action="select-combat-member" data-member-id="${m.id}"` : ''}>
        <img class="portrait" src="${this.portraitFor(m)}" alt="${esc(m.name)}" />
        <div class="member-info">
          <div class="member-top">
            <span class="member-name">${esc(m.name)}${m.epithet ? ` <span class="member-epithet">${esc(m.epithet)}</span>` : ''}${!m.alive ? (m.unconscious ? ' [KO]' : ' [DEAD]') : ''}${pointBadge}${levelReadyPill}</span>
            <span class="member-class">${getRoleShortLabel(m)} ${m.kind === 'hero' ? `Lv${m.level}` : ''}</span>
          </div>
          <div class="hp-bar"><div class="hp-fill ${hpClass}" style="inline-size:${hpPct}%"></div></div>
          ${xpBarHtml}
          <div class="member-meta">
            <span>HP ${m.hp}/${m.maxHp}</span>
            <span>AC ${ac}</span>
            ${xpMetaHtml}
            ${heroCarryMeta}
          </div>
          <div class="member-sub">
            <span class="member-sub-text" title="${esc(subText)}">${esc(subText)}</span>
            <span class="member-sub-actions">${levelBadge || orderControls}</span>
          </div>
        </div>
      </div>
    `;
  }

  private renderDungeonSidebar(): void {
    const state = this.controller.state;
    const allowReorder = !state.combat.active;
    const cards = state.party
      .map((m, i) => this.renderMemberCard(m, i, allowReorder, false))
      .join('');

    this.sidePanelEl.innerHTML = `
      ${this.renderMobileDrawerHeader('PARTY & ORDER', state.combat.active ? 'Tap ready hero' : 'Front → Rear')}
      <div class="panel-header">
        <span>MARCHING ORDER</span>
        <span style="font-size:11px;color:var(--text-dim)">${state.combat.active ? 'Click ready hero' : 'Front -> Rear'}</span>
      </div>
      <div class="scroll-region">
        ${this.renderPinnedQuestStrip('dungeon')}
        ${cards}
      </div>
    `;
  }

  private renderDungeonActionBar(): void {
    const state = this.controller.state;

    if (!state.combat.active) {
      const floor = getCurrentFloor(state);
      const leader = this.controller.getLeader();
      if (floor?.isExteriorClearing) {
        const dungeon = getCurrentDungeon(state);
        const cart = state.cart;
        const onTile = leader ? floor.tiles[leader.y]?.[leader.x] : null;
        const heroCount = this.controller.getLivingHeroes().length;
        const canCamp = (state.supplies.rations + (state.supplies.heartyRations ?? 0)) >= heroCount && heroCount > 0;
        const isMultiEntranceSurface = Boolean(
          dungeon?.horizontalMegadungeon || ((floor.portals?.length ?? 0) > 0 && !floor.stairsDown)
        );
        const nearbySurfacePortal =
          isMultiEntranceSurface && leader
            ? (floor.portals ?? []).find(
                (p) => Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1
              )
            : undefined;
        let primaryClearingBtn = '';
        if (onTile === 'stairs_up') {
          primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="use-stairs">[E] Leave to World Map</button>`;
        } else if (isMultiEntranceSurface) {
          if (nearbySurfacePortal) {
            const portalChoked =
              nearbySurfacePortal.destinations.length > 0 &&
              nearbySurfacePortal.destinations.every(
                (d) => Boolean(d.requiredFlag) && !this.controller.getWorldFlag(d.requiredFlag!)
              );
            const pLabel = nearbySurfacePortal.shortLabel ?? nearbySurfacePortal.name;
            if (portalChoked) {
              primaryClearingBtn = `<button type="button" class="btn btn-primary-span" data-action="use-stairs">[E] Inspect ${esc(pLabel)} (Choked)</button>`;
            } else if (nearbySurfacePortal.lockState === 'covered') {
              primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="use-stairs">[E] Excavate ${esc(pLabel)}</button>`;
            } else if (nearbySurfacePortal.lockState === 'sealed') {
              primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="use-stairs">[E] Unseal ${esc(pLabel)}</button>`;
            } else if (nearbySurfacePortal.lockState === 'collapsed') {
              primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="use-stairs">[E] Rig Rope — ${esc(pLabel)}</button>`;
            } else {
              primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="use-stairs">[E] Enter ${esc(pLabel)}</button>`;
            }
          } else if (dungeon?.horizontalMegadungeon) {
            primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="open-megadungeon-atlas">🗺 Megadungeon Atlas &amp; Entrances</button>`;
          }
        } else if (onTile === 'stairs_down') {
          primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="use-stairs">[E] Descend into ${esc(dungeon?.name ?? 'Dungeon')} — Floor 1</button>`;
        } else {
          primaryClearingBtn = `<button type="button" class="btn btn-gold btn-primary-span" data-action="clearing-descend">▼ Descend into Floor 1</button>`;
        }
        const cartBtnHtml = cart?.attached
          ? `<button type="button" class="btn btn-gold" data-action="open-cart">🛒 Manage ${esc(CART_TIER_META[cart.tier].shortName)} (${(cart.haulGp + cart.goldGp).toLocaleString()}g)</button>
             ${state.carriedGp > 0 ? `<button type="button" class="btn" data-action="cart-stash-gp">⬇ Stash ${state.carriedGp} GP</button>` : ''}`
          : '';
        const clearingShortcuts = this.controller
          .getUnlockedShortcutDepths()
          .map(
            (d) =>
              `<button type="button" class="btn btn-gold" data-action="shortcut-descend" data-depth="${d}" title="Rappel down your unlocked Rope-Shaft Shortcut directly to Floor ${d} (-5T torchlight)!">⛓ Rappel → Fl ${d}</button>`
          )
          .join('');
        this.actionBarEl.classList.remove('combat-grid');
        const clearingHasSpell = (spId: SpellId): boolean => {
          return (
            this.controller
              .getLivingHeroes()
              .some(
                (m) =>
                  canHeroCastSpell(m, spId) &&
                  (m.spellsRemaining.includes(spId) ||
                    m.scrolls.includes(spId) ||
                    state.pack.some((i) => i.category === 'scroll' && i.spellId === spId))
              )
          );
        };
        const clearingMostWounded = [...this.controller.getLivingParty()]
          .filter((m) => m.hp < m.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        const clearingUtilityBtns = [
          !state.supplies.floatingDiscActive && clearingHasSpell('floating-disc')
            ? `<button type="button" class="btn btn-gold" data-action="cast-explore-utility" data-spell="floating-disc" title="Cast Floating Disc: carries up to 5,000 cn of loot &amp; supplies weightlessly (0 cn on party)!">✨ Disc 5000</button>`
            : '',
          clearingMostWounded && clearingHasSpell('cure-light-wounds')
            ? `<button type="button" class="btn btn-gold" data-action="cast-explore-cure" title="Cast Cure Light Wounds on ${esc(clearingMostWounded.name)}">✨ Cure</button>`
            : '',
          state.pack.some((i) => !i.identified) && clearingHasSpell('detect-magic')
            ? `<button type="button" class="btn" data-action="cast-explore-utility" data-spell="detect-magic" title="Cast Detect Magic to identify a Pack item">✨ Detect Magic</button>`
            : '',
        ]
          .filter(Boolean)
          .join('');
        this.actionBarEl.innerHTML = `
          ${primaryClearingBtn}
          ${clearingShortcuts}
          ${cartBtnHtml}
          ${clearingUtilityBtns}
          <button type="button" class="btn" data-action="clearing-camp" ${canCamp ? '' : 'disabled'} title="Camp at the Staging Clearing campfire (-1 ration/hero, +1 Day, heals 1d4+1 HP [1d6+1 w/ Hearty Rations] & restores spells; rest at a Town Inn for full HP)">🔥 Camp at Clearing</button>
          <button type="button" class="btn" data-action="clearing-leave">← Exit to Overworld</button>
          <button type="button" class="btn" data-action="open-sheet">[I] Pack (${state.pack.length})</button>
        `;
        return;
      }
      const onStairs =
        floor && leader
          ? floor.tiles[leader.y][leader.x] === 'stairs_up' ||
            floor.tiles[leader.y][leader.x] === 'stairs_down'
          : false;
      const heroCount = this.controller.getLivingHeroes().length;
      const canCamp = state.supplies.rations + (state.supplies.heartyRations ?? 0) >= heroCount && heroCount > 0;
      const countExploreCharges = (spId: SpellId): number => {
        const livingHeroes = this.controller.getLivingHeroes();
        const ready = livingHeroes.reduce(
          (sum, m) =>
            canHeroCastSpell(m, spId)
              ? sum +
                m.spellsRemaining.filter((sp) => sp === spId).length +
                m.scrolls.filter((sp) => sp === spId).length
              : sum,
          0
        );
        const canReadPack = livingHeroes.some((h) => canHeroCastSpell(h, spId));
        const inPack = canReadPack
          ? state.pack.filter((i) => i.category === 'scroll' && i.spellId === spId).length
          : 0;
        return ready + inPack;
      };
      const cureCharges = countExploreCharges('cure-light-wounds');
      const mostWounded = [...this.controller.getLivingParty()]
        .filter((m) => m.hp < m.maxHp)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      const lightCharges = countExploreCharges('light');
      const contLightCharges = countExploreCharges('continual-light');
      const discCharges = countExploreCharges('floating-disc');
      const detectCharges = countExploreCharges('detect-magic');
      const knockCharges = countExploreCharges('knock');
      const findTrapsCharges = countExploreCharges('find-traps');
      const invisCharges = countExploreCharges('invisibility');
      const cureDisCharges = countExploreCharges('cure-disease');
      const remCurseCharges = countExploreCharges('remove-curse');
      const hasAfflicted = this.controller.getLivingParty().some((m) => m.diseased || m.poisoned);
      const hasCursed =
        this.controller
          .getLivingParty()
          .some((m) => this.controller.isMemberCursed(m) || m.petrified) ||
        state.pack.some((i) => this.controller.isPackItemCursed(i));
      const exploreOpenerSpells: Array<{ id: SpellId; label: string; tip: string }> = [
        { id: 'sleep', label: 'Sleep', tip: 'Aim Sleep out of combat (6-tile range, LOS) to open a fight by putting up to 2d8 HD of foes to sleep!' },
        { id: 'magic-missile', label: 'M.Missile', tip: 'Aim Magic Missile out of combat (auto-hit 1d6+1 force bolts) to open a fight or detonate an oil cask!' },
        { id: 'web', label: 'Web', tip: 'Aim Web out of combat (3x3 area) to snare foes before they can charge!' },
        { id: 'fireball', label: 'Fireball', tip: 'Aim Fireball out of combat (3x3 explosive blast) to ambush a room!' },
        { id: 'lightning-bolt', label: 'Lightning', tip: 'Aim Lightning Bolt out of combat (6-tile piercing line) down a corridor!' },
        { id: 'charm-person', label: 'Charm', tip: 'Aim Charm Person out of combat to turn a humanoid foe into an ally!' },
        { id: 'hold-person', label: 'Hold', tip: 'Aim Hold Person out of combat to paralyze a living foe before battle!' },
        { id: 'shield', label: 'Shield', tip: 'Pre-cast Shield (+4 AC for 12 rounds) before opening a dangerous door!' },
        { id: 'mirror-image', label: 'Mirrors', tip: 'Pre-cast Mirror Image (1d4 illusory decoys) before engaging!' },
        { id: 'bless', label: 'Bless', tip: 'Pre-cast Bless (+1 ATK & Morale to the whole party) before a tough room!' },
        { id: 'protection-from-evil', label: 'Prot.Evil', tip: 'Pre-cast Protection from Evil on your point hero (+2 AC, +1 Saves, Ghoul ward)!' },
        { id: 'haste', label: 'Haste', tip: 'Pre-cast Haste (double movement & +1 bonus attack) right before charging in!' },
        { id: 'striking', label: 'Striking', tip: 'Pre-cast Striking (+1d6 magical weapon damage, hits silver/magic-only foes) on point hero!' },
      ];
      const aimNow = this.controller.exploreSpellAim;
      const distAimNow = this.controller.exploreDistractionAim;
      const openerBtnsHtml = exploreOpenerSpells
        .map((sp) => {
          const ch = countExploreCharges(sp.id);
          if (ch <= 0) return '';
          const isAiming = aimNow?.spellId === sp.id;
          return `<button type="button" class="btn ${isAiming ? 'active btn-gold' : ''}" data-action="cast-explore-opener" data-spell="${sp.id}" title="${esc(sp.tip)}">${isAiming ? `🎯 ${sp.label}` : `✨ ${sp.label}`} (${ch})</button>`;
        })
        .join('');
      const cancelAimBtn = aimNow
        ? `<button type="button" class="btn btn-danger" data-action="cancel-explore-aim">✕ Cancel ${esc(SPELLS[aimNow.spellId]?.name ?? 'Spell')} [Esc]</button>`
        : distAimNow
          ? `<button type="button" class="btn btn-danger" data-action="cancel-explore-aim">✕ Cancel ${distAimNow === 'bait' ? 'Bait' : 'Stone'} [Esc]</button>`
          : '';
      const lowLight = this.controller.isPartyInDarkness() || state.supplies.torchTurnsLeft <= 15;
      const thief = this.controller.getLivingHeroes().find((m) => m.heroClass === 'thief');
      const nearbyTrap = this.controller.getNearbyDisarmableTrap();
      const nearbyTrappedChest = nearbyTrap ? null : this.controller.getNearbyTrappedChest();
      const disarmChance = thief ? this.controller.getThiefDisarmChance(thief) : 0;
      const nearbyProp = this.controller.getNearbyInteractiveProp();
      const nearbyNpc = this.controller.getNearbyDungeonNpc();
      const nearbyTruce = this.controller.getNearbyTruceMonster();
      const nearDoor =
        floor && leader
          ? [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([dx, dy]) => {
              const t = floor.tiles[leader.y + dy]?.[leader.x + dx];
              return t === 'door_closed' || t === 'door_locked' || t === 'door_spiked' || t === 'gate_closed';
            })
          : false;

      const disarmBtn =
        thief && (nearbyTrap || nearbyTrappedChest)
          ? `<button type="button" class="btn btn-gold" data-action="disarm-trap" title="Thief Remove Traps (${disarmChance}%): 1 attempt on ${nearbyTrappedChest ? 'trapped chest lock' : 'floor trap'} — narrow miss locks trap armed, fumble >${Math.min(100, disarmChance + 15)}% springs it!">[R] ${nearbyTrappedChest ? 'Disarm Chest' : 'Disarm'} (${disarmChance}%)</button>`
          : thief
            ? `<button type="button" class="btn" data-action="disarm-trap" disabled title="Stand next to a detected floor trap or trapped chest to disarm it with your Thief">[R] Disarm Trap</button>`
            : '';
      const thiefSkills = thief
        ? getThiefSkills(thief, Boolean(state.supplies.hasThievesTools), leader?.id === thief.id)
        : null;
      const isSneaking = this.controller.isPartyStealthActive();
      const soloScout = this.controller.getSoloScout();
      const packHasBagBar = state.pack.some((it) => it.trait === 'bag_of_holding');
      const soloEnc = soloScout
        ? computeSoloScoutEncumbrance(soloScout, state.soloHaulCn ?? 0, packHasBagBar)
        : null;
      const stashCoinsBtn =
        state.carriedGp > 0 || (!soloScout && state.treasuryGp > 0)
          ? `<button type="button" class="btn" data-action="drop-gold" data-qty="all" title="Set loose carried coins down on this dungeon tile as a pickupable Coin Stash (nothing lost — collect later with your party or Porter!)">💰 Stash Coins</button>`
          : '';
      const scoutActionBtn =
        this.controller.getLivingParty().length > 1
          ? soloScout && soloEnc
            ? `<button type="button" class="btn btn-gold" data-action="regroup-party" title="Reunite the waiting party with ${esc(soloScout.name)} (Solo Carry: ${soloEnc.loadCn}/${soloEnc.hardCapCn} cn · +${soloEnc.freeCn.toLocaleString()} free). You can also bump any waiting ally to relink!">🔗 Regroup (${esc(soloScout.name)} · +${soloEnc.freeCn.toLocaleString()}cn)</button>${stashCoinsBtn}`
            : `<button type="button" class="btn" data-action="scout-solo" title="Detach a single hero (defaults to your Thief, or click 🗡 Scout on any hero card) to sneak ahead alone without the party's Plate Mail or torch glare!">🗡 Scout Solo</button>${stashCoinsBtn}`
          : stashCoinsBtn;
      const stealthBtn =
        thief && thiefSkills && (!soloScout || soloScout.id === thief.id)
          ? `<button type="button" class="btn ${isSneaking ? 'active btn-gold' : ''}" data-action="toggle-stealth" title="${soloScout ? `Solo Stealth (${thief.name} ${thiefSkills.stealthPct}%): creeps alone without party Plate/torch glare!` : `Party-Wide Stealth (${thief.name} ${thiefSkills.stealthPct}% shadow-meld): whole party ducks into stealth, revealing crimson enemy sight outlines (stay outside to avoid combat!), plus Pick Pocket [V] &amp; Backstab ×${thiefSkills.backstabMult}!`}">[X] ${thief.stealthed ? (soloScout ? 'Solo Stealth ✓' : 'Party Stealth ✓') : state.partySneaking ? (soloScout ? 'Solo Creep ✓' : 'Party Creep ✓') : `${soloScout ? 'Solo' : 'Party'} Stealth (${thiefSkills.stealthPct}%)`}</button>`
          : `<button type="button" class="btn ${isSneaking ? 'active btn-gold' : ''}" data-action="toggle-stealth" title="Stealth (Creep): creep quietly, revealing crimson enemy sight outlines so you can stay outside enemy vision! Armor &amp; torchlight affect range.">[X] ${state.partySneaking ? (soloScout ? 'Solo Creep ✓' : 'Party Creep ✓') : soloScout ? 'Solo Creep' : 'Party Creep'}</button>`;
      const stoneBtn = `<button type="button" class="btn ${distAimNow === 'stone' ? 'active btn-gold' : ''}" data-action="toss-stone" title="Toss a pebble onto any visible tile (up to 6 tiles) to lure unaware guards away from chests/doors — or onto armed traps!">[G] ${distAimNow === 'stone' ? '🎯 Stone' : 'Stone'}</button>`;
      const baitBtn = `<button type="button" class="btn ${distAimNow === 'bait' ? 'active btn-gold' : ''}" data-action="toss-bait" ${state.supplies.rations <= 0 ? 'disabled' : ''} title="Toss 1 Iron Ration onto a tile (up to 5 tiles) to lure &amp; occupy beasts or hungry raiders for 6 turns while you slip past!">[Y] ${distAimNow === 'bait' ? '🎯 Bait' : `Bait (${state.supplies.rations}r)`}</button>`;
      const canDouseTorch =
        Boolean(floor && !floor.isExteriorClearing && !this.controller.isFloorSunlit(floor)) &&
        (state.supplies.lightSpellTurns ?? 0) <= 0 &&
        state.supplies.torchTurnsLeft > 0;
      const douseTorchBtn =
        canDouseTorch && isSneaking
          ? `<button type="button" class="btn" data-action="toggle-douse-torch" title="Bank your torch into pitch darkness (removes +0.8/+1.2 torch glare &amp; grants -1.3 detection radius while Creeping or Invisible; Dwarves &amp; Elves see via Infravision; [T] to relight).">🌑 Dim Torch</button>`
          : '';
      const ppCand = thief ? this.controller.getPickPocketCandidate() : null;
      const pickPocketExploreBtn =
        thief && thiefSkills && ppCand
          ? `<button type="button" class="btn btn-gold" data-action="pick-pocket" title="Pick Pocket ${esc(ppCand.name)} (${thiefSkills.pickPocketsPct}%): lift GP & potions silently — getting caught starts combat!">[V] Pick Pocket (${thiefSkills.pickPocketsPct}%)</button>`
          : '';

      const propLabel = nearbyProp
        ? nearbyProp.kind === 'oddity'
          ? `[E] Inspect ${nearbyProp.name}`
          : nearbyProp.kind === 'lever'
          ? '[E] Pull Lever'
          : nearbyProp.kind === 'vault_seal'
            ? '[E] Touch Rune Seal'
            : nearbyProp.kind === 'shortcut_shaft'
              ? '[E] Unbolt Rope-Shaft'
              : nearbyProp.kind === 'note'
                ? '[E] Read Clue'
                : nearbyProp.kind === 'key_cache'
                  ? '[E] Take Key'
                  : nearbyProp.kind === 'shrine'
                    ? '[E] Use Shrine'
                    : nearbyProp.kind === 'library'
                      ? '[E] Research Library'
                      : '[E] Ignite Cask'
        : '';

      const floor1Shortcuts =
        floor && floor.depth === 1
          ? this.controller
              .getUnlockedShortcutDepths()
              .map(
                (d) =>
                  `<button type="button" class="btn btn-gold" data-action="shortcut-descend" data-depth="${d}" title="Rappel down your unlocked Rope-Shaft Shortcut straight to Floor ${d} (-5T torchlight, bypassing upper rooms)!">⛓ Rappel → Fl ${d}</button>`
              )
              .join('')
          : '';

      const canCloseDoor = Boolean(this.controller.getAdjacentCloseableDoor());
      const pullableObj = this.controller.getAdjacentPullableMovable();
      const currentRoomNarr = this.controller.getCurrentRoomNarration();

      this.actionBarEl.classList.remove('combat-grid');
      this.actionBarEl.innerHTML = `
        <button type="button" class="btn" data-action="probe-pole" ${!state.supplies.hasTenFootPole ? 'disabled' : ''} title="Probe flagstones ahead for hidden traps, or safely spring an adjacent detected floor trap from 1 tile away (noisy, 0 dmg).">[P] 10' Pole</button>
        <button type="button" class="btn" data-action="search-traps">[F] Search</button>
        <button type="button" class="btn ${nearDoor ? 'btn-gold' : ''}" data-action="listen-door" ${!nearDoor ? 'disabled' : ''} title="Listen &amp; crack open an adjacent closed door or portcullis to peek inside without alerting guards (Thief on Point = 4-in-6)!">[L] Listen / Peek</button>
        <button type="button" class="btn ${canCloseDoor ? 'btn-gold' : ''}" data-action="close-door" ${!canCloseDoor ? 'disabled' : ''} title="Shut an adjacent empty open doorway to block line of sight or prepare to spike it!">[O] Close Door</button>
        <button type="button" class="btn" data-action="spike-door" ${state.supplies.ironSpikes <= 0 ? 'disabled' : ''}>[K] Spike Door</button>
        ${pullableObj ? `<button type="button" class="btn btn-gold" data-action="pull-movable" title="Drag ${esc(pullableObj.label)} out behind you (or hold Shift + Arrow/WASD away)">Pull ${esc(pullableObj.label)}</button>` : ''}
        <button type="button" class="btn" data-action="field-camp" ${!canCamp ? 'disabled' : ''} title="Heal 1d3 HP each (or 1d6+1 w/ Hearty Rations) without losing Delve Streak! Costs ${heroCount} Rations + 10T Light. Spike a door first for 0% ambush risk!">[C] Camp (${state.supplies.rations + (state.supplies.heartyRations ?? 0)}r)</button>
        <button type="button" class="btn" data-action="open-sheet">[I] Pack (${state.pack.length})</button>
        ${currentRoomNarr ? `<button type="button" class="btn" data-action="reopen-room-narration" title="Re-read the DM’s boxed-text description for ${esc(currentRoomNarr.title)}">📖 Room</button>` : ''}
        ${
          cureCharges > 0
            ? `<button type="button" class="btn ${mostWounded ? 'btn-gold' : ''}" data-action="cast-explore-cure" ${!mostWounded ? 'disabled' : ''} title="${mostWounded ? `Cast Cure Light Wounds (1d6+1 HP) on ${esc(mostWounded.name)} (${mostWounded.hp}/${mostWounded.maxHp} HP) — or open [I] Sheet to pick target!` : 'Everyone is already at full HP'}">Cure (${cureCharges})</button>`
            : ''
        }
        ${
          lightCharges > 0
            ? `<button type="button" class="btn ${lowLight ? 'btn-gold' : ''}" data-action="cast-explore-light" title="Cast Light spell (60T bright light, frees off-hand torch!)">Light (${lightCharges})</button>`
            : ''
        }
        ${
          contLightCharges > 0 && (state.supplies.lightSpellTurns ?? 0) < 500
            ? `<button type="button" class="btn ${lowLight ? 'btn-gold' : ''}" data-action="cast-explore-utility" data-spell="continual-light" title="Cast Continual Light: permanent delve daylight (0 torch burn)!">C.Light (${contLightCharges})</button>`
            : ''
        }
        ${
          cureDisCharges > 0 && hasAfflicted
            ? `<button type="button" class="btn btn-gold" data-action="cast-explore-utility" data-spell="cure-disease" title="Cast Cure Disease: purges poison &amp; disease and heals 1d6 HP!">Cure Dis (${cureDisCharges})</button>`
            : ''
        }
        ${
          remCurseCharges > 0 && hasCursed
            ? `<button type="button" class="btn btn-gold" data-action="cast-explore-utility" data-spell="remove-curse" title="Cast Remove Curse: breaks curses &amp; cursed gear bonds!">Uncurse (${remCurseCharges})</button>`
            : ''
        }
        ${
          knockCharges > 0
            ? `<button type="button" class="btn btn-gold" data-action="cast-explore-utility" data-spell="knock" title="Cast Knock (Lv2): silently opens nearest locked door, iron portcullis, or locked chest within 5 tiles!">Knock (${knockCharges})</button>`
            : ''
        }
        ${
          findTrapsCharges > 0
            ? `<button type="button" class="btn btn-gold" data-action="cast-explore-utility" data-spell="find-traps" title="Cast Find Traps (Lv2): reveals all hidden traps within 6 tiles!">Find Traps (${findTrapsCharges})</button>`
            : ''
        }
        ${
          detectCharges > 0
            ? `<button type="button" class="btn" data-action="cast-explore-utility" data-spell="detect-magic" title="Cast Detect Magic: identifies 1 pack relic for free &amp; pings nearby enchanted chests!">Detect Magic (${detectCharges})</button>`
            : ''
        }
        ${
          discCharges > 0 && !state.supplies.floatingDiscActive
            ? `<button type="button" class="btn" data-action="cast-explore-utility" data-spell="floating-disc" title="Cast Floating Disc: carries up to 5,000 cn of loot &amp; supplies weightlessly (0 cn on party) for this delve!">Disc 5000 (${discCharges})</button>`
            : ''
        }
        ${
          invisCharges > 0 && !(leader?.invisible)
            ? `<button type="button" class="btn" data-action="cast-explore-utility" data-spell="invisibility" title="Cast Invisibility (Lv2) on party leader: unseen until they strike (+4 ATK first hit)!">Invis (${invisCharges})</button>`
            : ''
        }
        ${openerBtnsHtml}
        ${cancelAimBtn}
        ${
          nearbyNpc
            ? `<button type="button" class="btn btn-gold" data-action="talk-npc" data-npc-id="${esc(nearbyNpc.npcId)}" data-dungeon-npc-id="${esc(nearbyNpc.id)}" title="Speak with ${esc(nearbyNpc.name)}">[E] Talk: ${esc(nearbyNpc.name)}</button>`
            : nearbyProp
              ? `<button type="button" class="btn btn-gold" data-action="interact-prop" title="${esc(nearbyProp.text ?? nearbyProp.name)}">${propLabel}</button>`
              : (() => {
                  const adjPortal = floor && leader
                    ? (floor.portals ?? []).find((p) => Math.abs(p.x - leader.x) + Math.abs(p.y - leader.y) <= 1)
                    : null;
                  if (adjPortal) {
                    return `<button type="button" class="btn btn-gold" data-action="use-stairs">[E] ${esc(adjPortal.name)}</button>`;
                  }
                  if (
                    state.world.currentLocation.kind === 'dungeon' &&
                    state.world.currentLocation.dungeonId === '__wilderness__'
                  ) {
                    return `<button type="button" class="btn btn-gold" data-action="ow-return-from-skirmish">[E] Return to Overworld</button>`;
                  }
                  return `<button type="button" class="btn ${onStairs ? 'btn-gold' : ''}" data-action="use-stairs" ${!onStairs ? 'disabled' : ''}>[E] Use Stairs</button>`;
                })()
        }
        ${disarmBtn}
        ${floor1Shortcuts}
        ${scoutActionBtn}
        ${stealthBtn}
        ${stoneBtn}
        ${baitBtn}
        ${douseTorchBtn}
        ${pickPocketExploreBtn}
        ${nearbyTruce?.dialogueNpcId ? `<button type="button" class="btn btn-gold" data-action="talk-npc" data-npc-id="${esc(nearbyTruce.dialogueNpcId)}" data-monster-id="${esc(nearbyTruce.id)}">Talk: ${esc(nearbyTruce.name)}</button>` : ''}
        ${nearbyTruce ? `<button type="button" class="btn btn-danger" data-action="break-truce" title="Intentionally break your truce and attack ${esc(nearbyTruce.name)}'s band!">Break Truce</button>` : ''}
      `;
      return;
    }

    const actor = this.controller.getActiveCombatMember();
    const disabled = !actor || state.combat.phase !== 'party';
    const acted = disabled || actor.hasActed;
    const mode = state.combat.actionMode;

    // Gather unique combat-castable spells for the active combatant (strictly knows spell + unlocked circle!)
    const castableSpells: SpellId[] = [];
    if (actor) {
      for (const sp of actor.spellsRemaining) {
        if (canHeroCastSpell(actor, sp) && spellToCombatMode(sp) && !castableSpells.includes(sp)) {
          castableSpells.push(sp);
        }
      }
      for (const scr of actor.scrolls) {
        if (canHeroCastSpell(actor, scr) && spellToCombatMode(scr) && !castableSpells.includes(scr)) {
          castableSpells.push(scr);
        }
      }
    }

    const primarySpell = castableSpells[0];
    const secondarySpell = castableSpells[1];
    const usedSpells = new Set<SpellId>();
    const canOil = !acted && state.supplies.oilFlasks > 0;

    const turnUsed = Boolean(state.combat.turnUndeadUsed);
    const turnTitle = turnUsed
      ? 'Turn Undead already invoked in this encounter (1x per combat limit)'
      : 'Turn or destroy visible Undead with holy power (1x per combat encounter)';

    // Row 1, Col 2: Primary Class Skill / Spell 1 ([2])
    let slot2Html = `<button type="button" class="btn btn-slot-empty" disabled title="No class skill or combat spell ready">[2] Class Skill</button>`;
    if (primarySpell) {
      const spMode = spellToCombatMode(primarySpell)!;
      const scrollOnly = !actor?.spellsRemaining.includes(primarySpell);
      usedSpells.add(primarySpell);
      slot2Html = `<button type="button" class="btn ${mode === spMode ? 'active' : ''}" data-action="combat-mode" data-mode="${spMode}" ${acted ? 'disabled' : ''} title="${esc(SPELLS[primarySpell].description)}">[2] ${scrollOnly ? '📜 ' : ''}${SPELLS[primarySpell].name}</button>`;
    } else if (actor?.heroClass === 'cleric') {
      slot2Html = `<button type="button" class="btn ${mode === 'turn_undead' ? 'active' : ''}" data-action="combat-mode" data-mode="turn_undead" ${acted || turnUsed ? 'disabled' : ''} title="${turnTitle}">[2] Turn Undead${turnUsed ? ' (Used)' : ''}</button>`;
    } else if (actor?.heroClass === 'fighter' || actor?.heroClass === 'dwarf') {
      slot2Html = `<button type="button" class="btn" data-action="spike-door" ${acted || state.supplies.ironSpikes <= 0 ? 'disabled' : ''} title="Wedge an adjacent closed door shut with an Iron Spike (${state.supplies.ironSpikes} left)">[2] Spike Door</button>`;
    } else if (actor?.heroClass === 'thief') {
      slot2Html = `<button type="button" class="btn" data-action="swap-active-weapon" ${!actor.backupWeaponId ? 'disabled' : ''} title="Free action: swap between primary and backup weapon">[Q] Swap Blade</button>`;
    }

    // Row 2, Col 2: Secondary Class Skill / Spell 2 / Oil ([3])
    let slot3IsOil = false;
    let slot3Html: string;
    if (actor?.heroClass === 'cleric' && primarySpell) {
      slot3Html = `<button type="button" class="btn ${mode === 'turn_undead' ? 'active' : ''}" data-action="combat-mode" data-mode="turn_undead" ${acted || turnUsed ? 'disabled' : ''} title="${turnTitle}">[3] Turn Undead${turnUsed ? ' (Used)' : ''}</button>`;
    } else if (secondarySpell) {
      const spMode = spellToCombatMode(secondarySpell)!;
      const scrollOnly = !actor?.spellsRemaining.includes(secondarySpell);
      usedSpells.add(secondarySpell);
      slot3Html = `<button type="button" class="btn ${mode === spMode ? 'active' : ''}" data-action="combat-mode" data-mode="${spMode}" ${acted ? 'disabled' : ''} title="${esc(SPELLS[secondarySpell].description)}">[3] ${scrollOnly ? '📜 ' : ''}${SPELLS[secondarySpell].name}</button>`;
    } else {
      slot3IsOil = true;
      slot3Html = `<button type="button" class="btn ${mode === 'throw_oil' ? 'active' : ''}" data-action="combat-mode" data-mode="throw_oil" ${!canOil ? 'disabled' : ''} title="Throw a Flask of Oil (1d8 fire + 1d4 splash, ignites oil casks &amp; halts regeneration)">[3] Oil (${state.supplies.oilFlasks})</button>`;
    }

    const remainingSpells = castableSpells.filter((sp) => !usedSpells.has(sp));

    // Row 1, Col 3: End Turn / Finish Round ([5])
    const undoAction = this.controller.getLastUndoableCombatAction();
    const awaitingConfirm = this.controller.awaitingRoundEndConfirm;
    const endTurnBtn = awaitingConfirm
      ? `<button type="button" class="btn btn-gold" data-action="combat-end-turn" title="Finish the party phase and pass the round to enemies">[5] Finish Round</button>`
      : `<button type="button" class="btn" data-action="combat-end-turn" ${disabled ? 'disabled' : ''} title="End the active character's turn">[5] End Turn</button>`;

    // Row 2, Col 3: Undo Move / Ended Turn ([Z]) — fixed slot so buttons never jump!
    const undoBtn = undoAction
      ? undoAction.kind === 'move'
        ? `<button type="button" class="btn" data-action="combat-undo-turn" title="Undo ${esc(undoAction.memberName)}'s last movement step">[Z] Undo Move</button>`
        : `<button type="button" class="btn ${awaitingConfirm ? 'btn-gold' : ''}" data-action="combat-undo-turn" title="Restore ${esc(undoAction.memberName)}'s ended turn">[Z] Undo (${esc(undoAction.memberName)})</button>`
      : `<button type="button" class="btn btn-slot-empty" disabled title="No move or ended hero turn to undo this round">[Z] Undo</button>`;

    // Row 4, Col 1: Non-Lethal Subdue Toggle ([U])
    const curFloor = getCurrentFloor(state);
    const subdueOn = Boolean(state.combat.subdueMode);
    const hasCharmedFoe = Boolean(curFloor?.monsters.some((m) => m.alive && m.charmedInnocent));
    const subdueBtn = `<button type="button" class="btn ${subdueOn ? 'active btn-gold' : hasCharmedFoe ? 'btn-gold' : ''}" data-action="combat-subdue-toggle" title="Toggle Non-Lethal Subdue Mode: melee strikes knock living foes unconscious &amp; capture them alive">[U] Subdue: ${subdueOn ? 'ON' : 'OFF'}</button>`;

    // Row 3, Col 1: Charge ([H]) — fixed slot (disabled with clear reason for ranged / blocked lane)
    const isMeleeEquipped = Boolean(actor && getMemberWeapon(actor).range <= 1);
    const canCharge = isMeleeEquipped && !acted && this.controller.canActorCharge(actor);
    const chargeTitle = !isMeleeEquipped
      ? 'Charge requires a melee weapon'
      : 'Straight-line Charge (target 2+ squares away): rush in for +2 ATK, +2 DMG, and -2 AC until next round';
    const chargeBtn = `<button type="button" class="btn ${mode === 'charge' ? 'active btn-gold' : !isMeleeEquipped ? 'btn-slot-empty' : ''}" data-action="combat-mode" data-mode="${mode === 'charge' ? 'move_or_attack' : 'charge'}" ${!canCharge ? 'disabled' : ''} title="${esc(chargeTitle)}">[H] Charge</button>`;

    // Row 3, Col 2: Class Stance / Stealth / 3rd Spell — fixed slot!
    const isTauntClass =
      actor?.heroClass === 'fighter' || actor?.heroClass === 'elf' || actor?.heroClass === 'dwarf';
    let classStanceBtn: string;
    if (isTauntClass) {
      classStanceBtn = `<button type="button" class="btn ${mode === 'taunt' ? 'active' : ''}" data-action="combat-mode" data-mode="taunt" ${acted ? 'disabled' : ''} title="Challenge all visible foes within 4 tiles for 2 rounds &amp; raise Guard (+2 AC). Bosses &amp; Undead roll Save vs. Spells.">[T] Taunt</button>`;
    } else if (actor?.heroClass === 'thief') {
      const sk = getThiefSkills(actor, Boolean(state.supplies.hasThievesTools), false);
      classStanceBtn = `<button type="button" class="btn ${actor.stealthed ? 'active btn-gold' : ''}" data-action="toggle-stealth" ${acted ? 'disabled' : ''} title="Hide in Shadows (${sk.stealthPct}%): disappear from enemy sight &amp; empower your next melee strike with +4 ATK &amp; Backstab ×${sk.backstabMult}!">[X] ${actor.stealthed ? 'Hidden ✓' : `Hide (${sk.stealthPct}%)`}</button>`;
    } else if (remainingSpells.length > 0) {
      const thirdSpell = remainingSpells.shift()!;
      const spMode = spellToCombatMode(thirdSpell)!;
      const scrollOnly = !actor?.spellsRemaining.includes(thirdSpell);
      classStanceBtn = `<button type="button" class="btn ${mode === spMode ? 'active' : ''}" data-action="combat-mode" data-mode="${spMode}" ${acted ? 'disabled' : ''} title="${esc(SPELLS[thirdSpell].description)}">${scrollOnly ? '📜 ' : ''}${SPELLS[thirdSpell].name}</button>`;
    } else {
      classStanceBtn = `<button type="button" class="btn btn-slot-empty" disabled title="No class stance or extra spell for this character">— Stance</button>`;
    }

    // Row 4, Col 2: Close Door ([O]) — fixed slot so stepping next to a door never shifts buttons!
    const canCloseDoor = Boolean(this.controller.getAdjacentCloseableDoor());
    const combatCloseDoorBtn = `<button type="button" class="btn ${canCloseDoor && !acted ? 'btn-gold' : !canCloseDoor ? 'btn-slot-empty' : ''}" data-action="close-door" ${acted || !canCloseDoor ? 'disabled' : ''} title="${canCloseDoor ? 'Costs Action: Slam an adjacent empty open doorway shut to cut enemy line of sight!' : 'Stand adjacent to an empty open doorway to slam it shut'}">[O] Close Door</button>`;

    // Row 3, Col 3: Healing Potion — fixed slot!
    const healPotions = this.controller.getCombatHealPotions();
    const lowHp = Boolean(actor && actor.hp / Math.max(1, actor.maxHp) <= 0.45);
    const combatPotionBtn =
      healPotions.length > 0
        ? `<button type="button" class="btn ${lowHp && !acted ? 'btn-gold' : ''}" data-action="combat-drink-potion" ${acted ? 'disabled' : ''} title="Costs Action: Drink ${esc(healPotions[0].name)} from your Expedition Pack (${healPotions.length} available)">🧪 Potion (${healPotions.length})</button>`
        : `<button type="button" class="btn btn-slot-empty" disabled title="No healing potions in your Expedition Pack">🧪 Potion (0)</button>`;

    // Row 5+ Overflow (strictly below the 12 fixed core buttons so nothing above ever shifts!)
    const overflowButtons: string[] = [];
    const holyVials = state.supplies.holyWaterVials ?? 0;
    if (holyVials > 0) {
      overflowButtons.push(
        `<button type="button" class="btn ${mode === 'throw_holy_water' ? 'active' : 'btn-gold'}" data-action="combat-mode" data-mode="throw_holy_water" ${acted ? 'disabled' : ''} title="Throw a Vial of Holy Water at visible Undead (Range 4: 1d8 radiant dmg + 1d4 splash, full dmg vs Wights!)">Holy Water (${holyVials})</button>`
      );
    }
    if (!slot3IsOil && state.supplies.oilFlasks > 0) {
      overflowButtons.push(
        `<button type="button" class="btn ${mode === 'throw_oil' ? 'active' : ''}" data-action="combat-mode" data-mode="throw_oil" ${!canOil ? 'disabled' : ''} title="Throw a Flask of Oil (1d8 fire + 1d4 splash, ignites oil casks &amp; halts regeneration)">Oil (${state.supplies.oilFlasks})</button>`
      );
    }
    for (const sp of remainingSpells) {
      const spMode = spellToCombatMode(sp)!;
      const scrollOnly = !actor?.spellsRemaining.includes(sp);
      overflowButtons.push(
        `<button type="button" class="btn ${mode === spMode ? 'active' : ''}" data-action="combat-mode" data-mode="${spMode}" ${acted ? 'disabled' : ''} title="${esc(SPELLS[sp].description)}">${scrollOnly ? '📜 ' : ''}${SPELLS[sp].name}</button>`
      );
    }

    const ret = this.controller.getRetreatPreview();
    const retFactors: string[] = ret.allIncapacitated
      ? ['100% (all foes incapacitated)']
      : [
          `Base ${ret.basePct}% (${ret.encTier})`,
          ...(ret.adjacentFoes > 0 ? [`-${Math.min(40, ret.adjacentFoes * 10)}% (${ret.adjacentFoes} adjacent)`] : []),
          ...(ret.hasBossPursuer ? ['-15% Boss/Elite'] : []),
          ...(ret.outnumbered ? ['-10% Outnumbered'] : []),
          ...(ret.scoutBonus ? [`+15% Scout (${ret.scoutReason ?? 'point'})`] : []),
        ];
    const retCostParts: string[] = [];
    if (ret.adjacentFoes > 0) {
      retCostParts.push(`${ret.adjacentFoes} parting blow(s) at +2 ATK ignoring shields`);
    }
    if (ret.dropKind === 'gold' && ret.estDropGold > 0) {
      retCostParts.push(`drop ${ret.estDropGold} GP`);
    } else if (ret.dropKind === 'rations' && ret.dropRationsMax > 0) {
      const rSpan =
        ret.dropRationsMin === ret.dropRationsMax
          ? `${ret.dropRationsMax}`
          : `${ret.dropRationsMin}-${ret.dropRationsMax}`;
      retCostParts.push(`drop ${rSpan} ration(s)`);
    }
    if (ret.torchBurn > 0) retCostParts.push(`-${ret.torchBurn}T torch`);
    if (ret.streakLost > 0) retCostParts.push(`reset Delve Streak`);
    if (ret.hirelingMoraleHit) retCostParts.push(`hireling morale -1`);
    const retreatTooltip = [
      `Contested B/X Retreat: ${ret.chancePct}% escape chance [${retFactors.join(', ')}].`,
      retCostParts.length > 0 ? `Risks & Costs: ${retCostParts.join('; ')}.` : '',
      !ret.allIncapacitated ? `Failure forfeits the rest of the round to enemies.` : '',
      `Click or press [R] to open the Retreat confirmation dialog.`,
    ]
      .filter(Boolean)
      .join(' ');

    this.actionBarEl.classList.remove('overworld-grid');
    this.actionBarEl.classList.add('combat-grid');
    this.actionBarEl.innerHTML = `
      <button type="button" class="btn ${mode === 'move_or_attack' || mode === 'attack' ? 'active' : ''}" data-action="combat-mode" data-mode="attack" ${acted ? 'disabled' : ''} title="Melee or ranged attack against a target">[1] ${subdueOn ? 'Subdue' : 'Attack'}</button>
      ${slot2Html}
      ${endTurnBtn}
      <button type="button" class="btn" data-action="combat-guard" ${acted ? 'disabled' : ''} title="Take a defensive stance (+2 AC until next round)">[4] Guard (+2AC)</button>
      ${slot3Html}
      ${undoBtn}
      ${chargeBtn}
      ${classStanceBtn}
      ${combatPotionBtn}
      ${subdueBtn}
      ${combatCloseDoorBtn}
      <button type="button" class="btn btn-danger" data-action="combat-retreat" ${state.combat.phase !== 'party' ? 'disabled' : ''} title="${esc(retreatTooltip)}">[R] Retreat (${ret.chancePct}%${ret.adjacentFoes > 0 ? ' ⚠' : ''})</button>
      ${overflowButtons.join('')}
    `;
  }

  // ---------------------------------------------------------------------------
  // BECMI Hexcrawl Overworld Sidebar & Action Bar
  // ---------------------------------------------------------------------------

  private renderOverworldActionBar(): void {
    const state = this.controller.state;
    const ow = this.controller.getOverworldState();
    const sh = state.world.stronghold;
    const atStrongholdHex = this.controller.isAtStrongholdHex();
    const townId = findTownAtHex(ow.partyHex.q, ow.partyHex.r);
    const dungeonId = findDungeonAtHex(ow.partyHex.q, ow.partyHex.r);
    const poi = findPoiAtHex(ow.partyHex.q, ow.partyHex.r);
    const roamerHere = (ow.roamers ?? []).find(
      (rm) => !rm.resolved && rm.q === ow.partyHex.q && rm.r === ow.partyHex.r
    );
    const autoPath = this.controller.getOverworldAutoPath();

    const primaryBtn =
      atStrongholdHex && sh
        ? `<button type="button" class="btn btn-gold btn-primary-span" data-action="ow-enter-stronghold">[E] Enter ${esc(sh.name)}</button>`
        : townId
          ? `<button type="button" class="btn btn-gold btn-primary-span" data-action="ow-enter-town">[E] Enter ${esc(state.world.towns[townId]?.name ?? 'Town')}</button>`
          : dungeonId && ow.discoveredDungeons.includes(dungeonId)
            ? `<button type="button" class="btn btn-gold btn-primary-span" data-action="ow-descend">[E] Delve ${esc(state.world.dungeons[dungeonId]?.name ?? 'Dungeon')}</button>`
            : roamerHere
              ? `<button type="button" class="btn btn-gold btn-primary-span" data-action="ow-roamer" data-roamer-id="${roamerHere.id}">[E] ${roamerHere.kind === 'tinker_wagon' ? 'Trade with' : roamerHere.kind === 'rival_party' ? 'Parley with' : 'Engage'} ${esc(roamerHere.name)}</button>`
              : poi && !ow.visitedPois.includes(poi.id)
                ? `<button type="button" class="btn btn-gold btn-primary-span" data-action="ow-poi">[E] Investigate ${esc(poi.name)}</button>`
                : `<button type="button" class="btn btn-primary-span" disabled>${isMobileTouchUi() ? 'Tap Any Hex to March' : '[E] March with WASD or Click Any Hex'}</button>`;

    const rs = this.controller.getOverworldRationStatus();
    const forageBtnClass = !rs.canForageHere
      ? 'btn'
      : rs.level === 'starving' || rs.level === 'empty'
        ? 'btn btn-danger ration-pulse-btn'
        : rs.level === 'low'
          ? 'btn btn-gold'
          : 'btn';
    const forageLabel =
      rs.forageCooldownDays > 0
        ? `[F] Foraged (${rs.forageCooldownDays}d)`
        : rs.canForageHere && (rs.level === 'starving' || rs.level === 'empty')
          ? '[F] Forage NOW! (+Rations)'
          : '[F] Forage (+Rations)';
    const forageTitle =
      rs.forageCooldownDays > 0
        ? `Already foraged this hex — move to fresh ground or wait ${rs.forageCooldownDays} more day${rs.forageCooldownDays === 1 ? '' : 's'}!`
        : rs.canForageHere
          ? `Hunt & gather rations in this hex (0.5 day · 3d hex cooldown · 20% ambush risk; Elf/Halfling bonus! Currently ${rs.total} rations, ~${rs.daysLeft.toFixed(1)}d left)`
          : 'Cannot forage on barren Desert or Deep Sea — march to green land or a Town!';

    this.actionBarEl.classList.remove('combat-grid');
    this.actionBarEl.classList.add('overworld-grid');
    const isMob = isMobileTouchUi();
    const surveyCheck = this.controller.canSurveyCurrentHex();
    const surveyBtnLabel = surveyCheck.alreadySurveyed
      ? 'Surveyed ✓'
      : isMob
        ? 'Survey'
        : '[V] Survey Hex (0.5d)';
    const surveyBtnTitle = surveyCheck.ok
      ? 'Spend 0.5 days scouting this hex for uncharted ruins, shrines, supply caches, monster tracks & a wider map sweep (Thief/Elf/Halfling/Poacher bonus!)'
      : surveyCheck.reason ?? 'Cannot survey this hex';
    const mobForageLabel =
      rs.forageCooldownDays > 0
        ? `Foraged (${rs.forageCooldownDays}d)`
        : rs.canForageHere && (rs.level === 'starving' || rs.level === 'empty')
          ? 'Forage!'
          : 'Forage';
    const owHasUtilitySpell = (spId: SpellId): boolean => {
      const spSchool = SPELLS[spId]?.school;
      const livingHeroes = this.controller.getLivingHeroes();
      const canReadPack = livingHeroes.some((h) =>
        spSchool === 'arcane'
          ? h.heroClass === 'magic-user' || h.heroClass === 'elf'
          : spSchool === 'divine'
            ? h.heroClass === 'cleric'
            : false
      );
      return (
        livingHeroes.some((m) => m.spellsRemaining.includes(spId) || m.scrolls.includes(spId)) ||
        (canReadPack && state.pack.some((i) => i.category === 'scroll' && i.spellId === spId))
      );
    };
    const owDiscBtn =
      !state.supplies.floatingDiscActive && owHasUtilitySpell('floating-disc')
        ? `<button type="button" class="btn btn-gold" data-action="cast-explore-utility" data-spell="floating-disc" title="Cast Floating Disc (carries up to 5,000 cn of loot &amp; supplies weightlessly off your encumbrance!)">${isMob ? '✨ Disc' : '✨ Floating Disc (5000 cn)'}</button>`
        : '';
    const siteCheckOw = this.controller.canFoundStrongholdAtHex(ow.partyHex.q, ow.partyHex.r);
    const owStrongholdBtn =
      !sh?.claimed && this.controller.isStrongholdEligible()
        ? `<button type="button" class="btn ${siteCheckOw.ok ? 'btn-gold' : ''}" data-action="open-stronghold" title="${esc(siteCheckOw.reason)}">${isMob ? '🏰 Found' : '🏰 Found Stronghold'}</button>`
        : sh?.claimed && !sh.hex
          ? `<button type="button" class="btn ${siteCheckOw.ok ? 'btn-gold' : ''}" data-action="sh-place-here" ${siteCheckOw.ok ? '' : 'disabled'} title="${esc(siteCheckOw.ok ? `Anchor ${sh.name} at Hex (${ow.partyHex.q}, ${ow.partyHex.r}) for free` : siteCheckOw.reason)}">${isMob ? '🏰 Place Keep' : '🏰 Place Keep Here (Free)'}</button>`
          : '';
    this.actionBarEl.innerHTML = `
      ${primaryBtn}
      ${owStrongholdBtn}
      <button type="button" class="btn ${surveyCheck.ok ? 'btn-gold' : ''}" data-action="ow-survey" ${surveyCheck.ok ? '' : 'disabled'} title="${esc(surveyBtnTitle)}">${surveyBtnLabel}</button>
      <button type="button" class="btn" data-action="ow-camp" title="Camp in the wilds (-1 ration/hero, +1 day, heals 1d4 HP or 1d6+1 with Hearty Rations & restores spells!)">${isMob ? 'Camp' : '[C] Wilderness Camp'}</button>
      <button type="button" class="${forageBtnClass}" data-action="ow-forage" ${rs.canForageHere ? '' : 'disabled'} title="${esc(forageTitle)}">${isMob ? mobForageLabel : forageLabel}</button>
      <button type="button" class="btn" data-action="ow-open-pin" title="Drop or edit a custom personal note pin on hex (${ow.partyHex.q}, ${ow.partyHex.r})">${isMob ? 'Pin' : '[N] Pin Hex'}</button>
      ${owDiscBtn}
      ${autoPath.length > 0 ? `<button type="button" class="btn btn-danger ${isMob ? 'btn-primary-span' : ''}" data-action="ow-stop-march">Stop March (${autoPath.length} hexes)</button>` : ''}
      ${isMob ? '' : `<button type="button" class="btn" data-action="open-sheet">[I] Pack (${state.pack.length})</button>`}
    `;
  }

  public openMapPinDialog(): void {
    const ow = this.controller.getOverworldState();
    const { q, r } = ow.partyHex;
    const existing = (ow.mapPins ?? []).find((p) => p.q === q && p.r === r);
    if (existing) this.selectedPinIcon = existing.icon;
    const terrain = TERRAIN_META[getHexTerrain(q, r)];

    const iconBtns = (Object.keys(MAP_PIN_META) as MapPinIcon[])
      .map((ik) => {
        const pm = MAP_PIN_META[ik];
        const active = this.selectedPinIcon === ik;
        return `<button type="button" class="btn btn-sm ${active ? 'active btn-gold' : ''}" data-action="ow-pin-pick-icon" data-icon="${ik}" style="border-color:${active ? pm.color : '#3a4c6b'};color:${pm.color};">${pm.glyph} ${esc(pm.label)}</button>`;
      })
      .join('');

    this.chronicleEl.setAttribute('aria-label', 'Pin Overworld Hex Note');
    this.chronicleEl.innerHTML = `
      <div class="dialog-shell" style="max-inline-size:480px;">
        <div class="panel-header">
          <span>📌 PIN ATLAS NOTE — ${esc(terrain.label.toUpperCase())} (${q}, ${r})</span>
          <button type="button" class="btn btn-sm" data-action="close-chronicle">[Esc]</button>
        </div>
        <div class="dialog-body" style="display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:12px;color:#b8d4ff;">Mark this hex on your Hexcrawl Atlas with an icon and a short personal reminder:</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${iconBtns}</div>
          <input id="ow-pin-input" type="text" maxlength="42" value="${esc(existing?.label ?? '')}" placeholder="e.g. Too deadly — return at Lv 4" style="width:100%;padding:8px 10px;background:#0c1322;border:1px solid #41587d;color:#f2f6ff;font-family:inherit;font-size:12.5px;" />
        </div>
        <div class="lu-footer" style="justify-content:space-between;">
          ${existing ? `<button type="button" class="btn btn-danger" data-action="ow-pin-remove" data-pin-id="${esc(existing.id)}">Remove Pin</button>` : `<button type="button" class="btn" data-action="close-chronicle">Cancel</button>`}
          <button type="button" class="btn btn-gold" data-action="ow-pin-save">Save Map Pin</button>
        </div>
      </div>
    `;
    if (!this.chronicleEl.open) this.chronicleEl.showModal();
  }

  private renderOverworldSidebar(): void {
    const state = this.controller.state;
    const ow = this.controller.getOverworldState();
    const { q, r } = ow.partyHex;
    const terrain = TERRAIN_META[getHexTerrain(q, r)];
    const townId = findTownAtHex(q, r);
    const townHere = townId ? state.world.towns[townId] : null;
    const dungeonId = findDungeonAtHex(q, r);
    const dungeonHere =
      dungeonId && ow.discoveredDungeons.includes(dungeonId) ? state.world.dungeons[dungeonId] : null;
    const poiHere = findPoiAtHex(q, r);
    const poiUnvisited = Boolean(poiHere && !ow.visitedPois.includes(poiHere.id));

    let caravanBanner = '';
    if (ow.activeCaravan) {
      const destPos = getTownHexes()[ow.activeCaravan.toTownId];
      const destName = state.world.towns[ow.activeCaravan.toTownId]?.name ?? ow.activeCaravan.toTownId;
      const dist = destPos ? hexDistance(q, r, destPos.q, destPos.r) : 0;
      caravanBanner = `
        <div class="town-row" style="border-color:#7dffb2;background:#14291e;margin-bottom:6px;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#7dffb2;">Caravan Escort &rarr; ${esc(destName)} (${dist} hexes)</span>
            <span class="town-row-sub">Cargo: ${esc(ow.activeCaravan.cargoName)} · Pays <strong>+${ow.activeCaravan.rewardGp} GP</strong> &amp; <strong>+${ow.activeCaravan.rewardXpEach} XP</strong> each!</span>
          </div>
          ${destPos ? `<button type="button" class="btn btn-sm btn-gold" data-action="ow-march-to" data-q="${destPos.q}" data-r="${destPos.r}">Auto-March</button>` : ''}
        </div>
      `;
    }

    // Port Boat Purchase & Caravan Contracts when standing at a Settlement Hex!
    let townServicesHtml = '';
    if (townHere && townId) {
      const isPort = Boolean(getTownHexes()[townId]?.isPort);
      const boatCost = this.controller.getEffectivePrice(180);
      const availGp = this.controller.getAvailableTownGp();
      const boatRow =
        isPort && !ow.hasBoat
          ? `
            <div class="town-row" style="border-color:var(--accent-cyan);background:#132233;">
              <div class="town-row-info">
                <span class="town-row-title" style="color:var(--accent-cyan);">⚓ Harbor Shipyard: River Skiff</span>
                <span class="town-row-sub">Unlock 2× water speed (0.5d/hex) along River Shrill &amp; Bay of Specularum!</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="ow-buy-boat" ${availGp < boatCost ? 'disabled' : ''}>${boatCost} GP</button>
            </div>
          `
          : '';
      const sloopCost = this.controller.getEffectivePrice(450);
      const sloopRow =
        townId === 'specularum' && !ow.hasSloop
          ? `
            <div class="town-row" style="border-color:#ffd859;background:#1d1d2d;">
              <div class="town-row-info">
                <span class="town-row-title" style="color:#ffd859;">⛵ Specularum Naval Shipyard: Coastal Sloop</span>
                <span class="town-row-sub">Sail deep Sea of Dread waters (r=15) to chart 4 uncharted sea islands (includes River Skiff access)!</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="ow-buy-sloop" ${availGp < sloopCost ? 'disabled' : ''}>${sloopCost} GP</button>
            </div>
          `
          : ow.hasSloop && townId === 'specularum'
            ? `<div class="town-row" style="border-color:#4fb3d9;background:#101f2b;"><div class="town-row-info"><span class="town-row-title" style="color:#7ce2ff;">⛵ Coastal Sloop Moored &amp; Ready</span><span class="town-row-sub">Sail south into the Sea of Dread to discover Smuggler’s Atoll, Sea-Wyrm Wreck, Storm-Beacon &amp; Coral Vault!</span></div></div>`
            : '';

      const contracts = !ow.activeCaravan ? this.controller.getCaravanContractsForTown(townId).slice(0, 3) : [];
      const caravanRows =
        contracts.length > 0
          ? `
            <div class="section-title">Caravan Escort Contracts (From ${esc(townHere.name)})</div>
            ${contracts
              .map(
                (c) => `
                  <div class="town-row">
                    <div class="town-row-info">
                      <span class="town-row-title">Guard &rarr; ${esc(c.toTownName)} (${c.distHexes} hexes)</span>
                      <span class="town-row-sub">${esc(c.cargoName)} · Pays <strong>+${c.rewardGp} GP</strong> &amp; +${c.rewardXpEach} XP</span>
                    </div>
                    <button type="button" class="btn btn-sm btn-gold" data-action="ow-accept-caravan" data-town-id="${c.toTownId}">Escort</button>
                  </div>
                `
              )
              .join('')}
          `
          : '';

      const hasCoach = (townHere.buildings.stables?.level ?? 0) >= 3;
      const hasWaygate = (townHere.buildings.mage_tower?.level ?? 0) >= 3;
      const fastTravelHtml =
        hasCoach || hasWaygate
          ? `
            <div class="section-title">Instant Fast Travel (0 Days)</div>
            ${Object.values(state.world.towns)
              .filter((t) => t.id !== townId)
              .map((t) => {
                const coachGp = this.controller.getEffectivePrice(15);
                const wayGp = this.controller.getEffectivePrice(25);
                return `
                  <div class="town-row">
                    <div class="town-row-info">
                      <span class="town-row-title">${esc(t.name)}</span>
                      <span class="town-row-sub">${hasWaygate ? 'Arcane Waygate' : 'Express Stagecoach'} · Instant arrival</span>
                    </div>
                    <div style="display:flex;gap:4px;">
                      ${hasCoach ? `<button type="button" class="btn btn-sm" data-action="fast-travel" data-mode="stagecoach" data-town-id="${t.id}" ${availGp < coachGp ? 'disabled' : ''}>Coach ${coachGp}g</button>` : ''}
                      ${hasWaygate ? `<button type="button" class="btn btn-sm btn-gold" data-action="fast-travel" data-mode="waygate" data-town-id="${t.id}" ${availGp < wayGp ? 'disabled' : ''}>Waygate ${wayGp}g</button>` : ''}
                    </div>
                  </div>
                `;
              })
              .join('')}
          `
          : '';

      townServicesHtml = `
        <div class="town-row" style="border-color:var(--accent-gold);background:#241e12;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:var(--accent-gold);">Outside ${esc(townHere.name)}</span>
            <span class="town-row-sub">${esc(townHere.description)}</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="ow-enter-town">Enter Town</button>
        </div>
        ${boatRow}
        ${sloopRow}
        ${caravanRows}
        ${fastTravelHtml}
      `;
    }

    const sh = state.world.stronghold;
    const atStrongholdHex = this.controller.isAtStrongholdHex();
    const shSiteCheck = this.controller.canFoundStrongholdAtHex(q, r);
    let strongholdOwCardHtml = '';
    if (atStrongholdHex && sh) {
      const shTierMeta = STRONGHOLD_TIERS[sh.tier as StrongholdTier] ?? STRONGHOLD_TIERS[1];
      const shProj = this.controller.getWeeklyDomainProjection();
      strongholdOwCardHtml = `
        <div class="town-row" style="border-color:#ffd859;background:linear-gradient(90deg,#251d10,#151d2e);margin-bottom:6px;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;">🏰 ${esc(sh.name)} <span class="pill-badge">TIER ${sh.tier}/4</span></span>
            <span class="town-row-sub">${esc(shTierMeta.shortName)} · ${shProj.families} families · ${sh.garrisonCount} troops · Free rest &amp; Class Wings inside!</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-gold" data-action="ow-enter-stronghold">🚶 Enter</button>
            <button type="button" class="btn btn-sm" data-action="open-stronghold">📜 Domain</button>
          </div>
        </div>
      `;
    } else if (sh?.claimed && !sh.hex) {
      strongholdOwCardHtml = `
        <div class="town-row" style="border-color:#ffd859;background:#211b10;margin-bottom:6px;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;">🏰 Place ${esc(sh.name)} on the World Map</span>
            <span class="town-row-sub">${esc(shSiteCheck.ok ? `Anchor your existing Stronghold at ${shSiteCheck.terrainLabel} Hex (${q}, ${r}) for free!` : shSiteCheck.reason)}</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="sh-place-here" ${shSiteCheck.ok ? '' : 'disabled'}>Place Here</button>
        </div>
      `;
    } else if (!sh?.claimed && this.controller.isStrongholdEligible()) {
      const claimCostOw = this.controller.getStrongholdClaimCost();
      strongholdOwCardHtml = `
        <div class="town-row" style="border-color:${shSiteCheck.ok ? '#ffd859' : '#4a6080'};background:#161d2e;margin-bottom:6px;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;">🏰 Found Domain Stronghold (${claimCostOw.toLocaleString()} GP)</span>
            <span class="town-row-sub">${esc(shSiteCheck.ok ? `Site ready at ${shSiteCheck.terrainLabel} Hex (${q}, ${r})! Click to charter your keep here.` : shSiteCheck.reason)}</span>
          </div>
          <button type="button" class="btn btn-sm ${shSiteCheck.ok ? 'btn-gold' : ''}" data-action="open-stronghold">${shSiteCheck.ok ? 'Found Here' : 'Info'}</button>
        </div>
      `;
    }

    const strongholdRouteRow =
      sh?.claimed && sh.hex
        ? (() => {
            const shDist = hexDistance(q, r, sh.hex.q, sh.hex.r);
            return `
              <div class="town-row" style="border-color:#ffd859;background:#1e1a12;">
                <div class="town-row-info">
                  <span class="town-row-title" style="color:#ffd859;">🏰 ${esc(sh.name)} <span class="pill-badge">TIER ${sh.tier}/4</span></span>
                  <span class="town-row-sub">Hex (${sh.hex.q}, ${sh.hex.r}) · ${shDist === 0 ? 'Current Hex' : `${shDist} hexes away`}</span>
                </div>
                <button type="button" class="btn btn-sm ${shDist === 0 ? 'btn-gold' : ''}" data-action="${shDist === 0 ? 'ow-enter-stronghold' : 'ow-march-to'}" data-q="${sh.hex.q}" data-r="${sh.hex.r}">${shDist === 0 ? 'Enter' : 'March'}</button>
              </div>
            `;
          })()
        : '';

    const currentFeatureHtml = dungeonHere
      ? `
        <div class="town-row" style="border-color:#ff6b57;background:#2b1616;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffb8a8;">At ${esc(dungeonHere.name)}</span>
            <span class="town-row-sub">${esc(dungeonHere.subtitle)}</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="ow-descend">Delve</button>
        </div>
      `
      : poiHere && poiUnvisited
        ? `
          <div class="town-row" style="border-color:#62e5ff;background:#132433;">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#62e5ff;">${esc(poiHere.name)}</span>
              <span class="town-row-sub">${esc(poiHere.description)}</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-action="ow-poi">Investigate</button>
          </div>
        `
        : '';

    const allOwQuests = Object.values(state.world.quests);
    const townRouteRows = Object.entries(getTownHexes())
      .map(([tid, pos]) => {
        const t = state.world.towns[tid];
        if (!t) return '';
        const dist = hexDistance(q, r, pos.q, pos.r);
        const tier = getSettlementTierInfo(t);
        const turnInsHere = allOwQuests.filter((qu) => qu.townId === tid && qu.status === 'completed').length;
        const activeLocalHere = allOwQuests.filter(
          (qu) => qu.townId === tid && qu.status === 'active' && (!qu.dungeonId || !getDungeonHexes()[qu.dungeonId])
        ).length;
        const qBadge =
          turnInsHere > 0
            ? ` <span class="pill-badge" style="color:#8cf2a7;border-color:#69e38a;">?${turnInsHere} Turn-In</span>`
            : activeLocalHere > 0
              ? ` <span class="pill-badge" style="color:#ffd859;border-color:#ffd859;">★${activeLocalHere} Quest</span>`
              : '';
        return `
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">${esc(t.name)}${pos.isPort ? ' ⚓' : ''} <span class="pill-badge">${esc(tier.label.toUpperCase())}</span>${qBadge}</span>
              <span class="town-row-sub">${dist === 0 ? 'Current Hex' : `${dist} hexes away`}</span>
            </div>
            <button type="button" class="btn btn-sm ${dist === 0 ? 'btn-gold' : ''}" data-action="${dist === 0 ? 'ow-enter-town' : 'ow-march-to'}" data-q="${pos.q}" data-r="${pos.r}">${dist === 0 ? 'Enter' : 'March'}</button>
          </div>
        `;
      })
      .join('');

    const partyLvOw = this.controller.getPartyMaxLevel();
    const dungeonRouteRows = ow.discoveredDungeons
      .map((did) => {
        const d = state.world.dungeons[did];
        const pos = getDungeonHexes()[did];
        if (!d || !pos) return '';
        const dist = hexDistance(q, r, pos.q, pos.r);
        const recLv = Math.max(1, d.difficulty);
        const activeQHere = allOwQuests.filter((qu) => qu.dungeonId === did && qu.status === 'active').length;
        const questTag =
          activeQHere > 0
            ? `<span class="pill-badge" style="color:#ffd859;border-color:#ffd859;">★ ${activeQHere} Quest${activeQHere === 1 ? '' : 's'}</span>`
            : '';
        const dangerTag = d.bossDefeated
          ? '<span class="pill-badge" style="color:var(--accent-green);">PACIFIED</span>'
          : recLv >= partyLvOw + 2
            ? `<span class="pill-badge danger">DEADLY · Lv ${recLv}+</span>`
            : recLv === partyLvOw + 1
              ? `<span class="pill-badge" style="color:var(--accent-orange);border-color:var(--accent-orange);">RISKY · Lv ${recLv}</span>`
              : `<span class="pill-badge" style="color:#8cf2cc;border-color:#8cf2cc;">Lv ${recLv}</span>`;
        const threatTag = !d.bossDefeated && (d.threat ?? 0) > 0
          ? `<span class="pill-badge ${(d.threat ?? 0) >= 60 ? 'danger' : ''}">THREAT ${d.threat ?? 0}%</span>`
          : '';
        return `
          <div class="town-row" style="${activeQHere > 0 ? 'border-color:#c9a23f;' : ''}">
            <div class="town-row-info">
              <span class="town-row-title">${esc(d.name)} ${questTag} ${dangerTag} ${threatTag}</span>
              <span class="town-row-sub">${dist === 0 ? 'At Entrance' : `${dist} hexes away`}</span>
            </div>
            <button type="button" class="btn btn-sm ${dist === 0 ? 'btn-gold' : ''}" data-action="${dist === 0 ? 'ow-descend' : 'ow-march-to'}" data-q="${pos.q}" data-r="${pos.r}">${dist === 0 ? 'Delve' : 'March'}</button>
          </div>
        `;
      })
      .join('');

    const partyCards = state.party
      .map((m, idx) => this.renderMemberCard(m, idx, true, false))
      .join('');

    const activeRoamers = (ow.roamers ?? []).filter((rm) => !rm.resolved);
    const roamersSectionHtml =
      activeRoamers.length > 0
        ? `
          <div class="section-title">Living World: Bounties, Raiders &amp; Travelers</div>
          ${activeRoamers
            .map((rm) => {
              const dist = hexDistance(q, r, rm.q, rm.r);
              const daysLeft = Math.max(1, rm.expiresDay - state.world.day);
              const tag =
                rm.kind === 'raider_warband'
                  ? `<span class="pill-badge danger">RAID · +${rm.rewardGp ?? 150}g</span>`
                  : rm.kind === 'monster_bounty'
                    ? `<span class="pill-badge" style="color:var(--accent-orange);border-color:var(--accent-orange)">BOUNTY · +${rm.rewardGp ?? 250}g</span>`
                    : rm.kind === 'tinker_wagon'
                      ? `<span class="pill-badge magic">TINKER · ${rm.offerSpellId ? esc(SPELLS[rm.offerSpellId]?.name ?? 'Scroll') : 'Scroll'}</span>`
                      : `<span class="pill-badge">RIVALS</span>`;
              return `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(rm.name)} ${tag}</span>
                    <span class="town-row-sub">${dist === 0 ? 'Here Now!' : `${dist} hexes away (${rm.q},${rm.r})`} · ${daysLeft}d left</span>
                  </div>
                  <button type="button" class="btn btn-sm ${dist === 0 ? 'btn-gold' : ''}" data-action="${dist === 0 ? 'ow-roamer' : 'ow-march-to'}" data-roamer-id="${rm.id}" data-q="${rm.q}" data-r="${rm.r}">${dist === 0 ? 'Engage' : 'Track'}</button>
                </div>
              `;
            })
            .join('')}
        `
        : '';

    const foundMapIds = ow.foundTreasureMaps ?? [];
    const dugMapIds = ow.dugTreasureMaps ?? [];
    const activeMaps = getActiveTreasureMaps().filter(
      (m) => foundMapIds.includes(m.id) && !dugMapIds.includes(m.id)
    );
    const treasureMapsHtml =
      activeMaps.length > 0
        ? `
          <div class="section-title" style="color:#ffd859;">🗺️ Weathered Treasure Maps (${activeMaps.length} Active)</div>
          ${activeMaps
            .map((tm) => {
              const dist = hexDistance(q, r, tm.q, tm.r);
              const bearing = getCompassBearing(q, r, tm.q, tm.r);
              return `
                <div class="town-row" style="${dist === 0 ? 'border-color:#ffd859;background:#261f10;' : 'background:#161923;'}">
                  <div class="town-row-info">
                    <span class="town-row-title" style="color:#ffd859;">✕ ${esc(tm.title)} <span class="pill-badge">${dist === 0 ? 'HERE!' : `${dist} hex ${bearing}`}</span></span>
                    <span class="town-row-sub" style="font-style:italic;">"${esc(tm.clue)}"</span>
                  </div>
                  <button type="button" class="btn btn-sm ${dist === 0 ? 'btn-gold' : ''}" data-action="${dist === 0 ? 'ow-dig-cache' : 'ow-march-to'}" data-q="${tm.q}" data-r="${tm.r}">${dist === 0 ? '⛏️ Dig!' : 'March'}</button>
                </div>`;
            })
            .join('')}
        `
        : '';

    let cartBanner = '';
    if (state.cart) {
      const cMeta = CART_TIER_META[state.cart.tier];
      const cargo = computeCartCargoCn(state.cart);
      const guard = this.controller.getCartGuard();
      const canHitchHere =
        !state.cart.attached &&
        Boolean(state.cart.parkedHex && state.cart.parkedHex.q === q && state.cart.parkedHex.r === r);
      const locNote = state.cart.attached
        ? `Rolling with party · ${cargo.loadCn.toLocaleString()}/${cargo.capacityCn.toLocaleString()} cn · ${(state.cart.haulGp + state.cart.goldGp).toLocaleString()} GP${guard ? ` · 🛡️ ${esc(guard.name)}` : ''}`
        : `Parked at (${state.cart.parkedHex?.q ?? '?'},${state.cart.parkedHex?.r ?? '?'}) · ${(state.cart.haulGp + state.cart.goldGp).toLocaleString()} GP inside`;
      cartBanner = `
        <div class="town-row" style="border-color:${state.cart.attached ? '#ffd859' : '#ff8e3c'};background:#1a1912;margin-bottom:6px;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:#ffd859;">🛒 ${esc(cMeta.shortName)} ${state.cart.attached ? '<span class="pill-badge">HITCHED</span>' : '<span class="pill-badge danger">PARKED</span>'}</span>
            <span class="town-row-sub">${locNote}</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${state.cart.attached || canHitchHere ? `<button type="button" class="btn btn-sm btn-gold" data-action="open-cart">Cargo</button>` : ''}
            ${state.cart.attached || canHitchHere ? `<button type="button" class="btn btn-sm" data-action="cart-toggle-park">${state.cart.attached ? 'Park' : 'Hitch'}</button>` : ''}
            ${!state.cart.attached && !canHitchHere && state.cart.parkedHex ? `<button type="button" class="btn btn-sm" data-action="ow-march-to" data-q="${state.cart.parkedHex.q}" data-r="${state.cart.parkedHex.r}">March</button>` : ''}
          </div>
        </div>
      `;
    }

    const readyCarto = this.controller.getClaimableCartographyMilestones();
    const cartoBanner =
      readyCarto.length > 0
        ? `<div class="town-row" style="border-color:#ffd859;background:#262010;margin-bottom:6px;">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#ffd859;">🗺 Cartographer’s Bounty Ready (${readyCarto[0].pct}% Charted!)</span>
              <span class="town-row-sub">${esc(readyCarto[0].title)}: +${readyCarto[0].rewardGp} GP, +${readyCarto[0].rewardXpEach} XP/hero &amp; Rangers rep!</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-action="codex-claim-cartography" data-pct="${readyCarto[0].pct}">Claim</button>
          </div>`
        : '';

    const pinsHtml =
      (ow.mapPins ?? []).length > 0
        ? `
          <div class="section-title">📌 Personal Atlas Pins (${ow.mapPins!.length})</div>
          ${ow.mapPins!
            .map((pin) => {
              const pm = MAP_PIN_META[pin.icon] ?? MAP_PIN_META.star;
              const dist = hexDistance(q, r, pin.q, pin.r);
              return `
                <div class="town-row" style="border-left:3px solid ${pm.color};">
                  <div class="town-row-info">
                    <span class="town-row-title" style="color:${pm.color};">${pm.glyph} ${esc(pin.label)}</span>
                    <span class="town-row-sub">Hex (${pin.q}, ${pin.r}) · ${dist === 0 ? 'Here' : `${dist} hexes away`}</span>
                  </div>
                  <div style="display:flex;gap:4px;">
                    ${dist > 0 ? `<button type="button" class="btn btn-sm" data-action="ow-march-to" data-q="${pin.q}" data-r="${pin.r}">March</button>` : ''}
                    <button type="button" class="btn btn-sm" data-action="ow-pin-remove" data-pin-id="${esc(pin.id)}" title="Remove Pin">×</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        `
        : '';

    const owFooterButtons =
      atStrongholdHex && sh
        ? `<button type="button" class="btn btn-gold" data-action="ow-enter-stronghold">🏰 ENTER ${esc(sh.name.toUpperCase())}</button>`
        : townHere
          ? `<button type="button" class="btn btn-gold" data-action="ow-enter-town">&larr; ENTER ${esc(townHere.name.toUpperCase())}</button>`
          : dungeonHere
            ? `<button type="button" class="btn btn-gold" data-action="ow-descend">⚔ ENTER ${esc(dungeonHere.name.toUpperCase())}</button>`
            : poiUnvisited && poiHere
              ? `<button type="button" class="btn btn-gold" data-action="ow-poi">✦ EXPLORE ${esc(poiHere.name.toUpperCase())}</button>`
              : `<button type="button" class="btn" data-action="ow-camp">⛺ Camp</button><button type="button" class="btn" data-action="ow-survey">🧭 Survey Hex</button>`;

    this.sidePanelEl.innerHTML = `
      ${this.renderMobileDrawerHeader('HEXCRAWL ATLAS', `${terrain.label} (${q},${r})`)}
      <div class="scroll-region" style="padding:10px;">
        ${this.renderPinnedQuestStrip('overworld')}
        ${cartoBanner}
        <div class="town-row" style="background:#141d2e;border-color:#3a567a;margin-bottom:6px;">
          <div class="town-row-info">
            <span class="town-row-title" style="color:var(--accent-gold);">${esc(terrain.label)} (${q}, ${r})</span>
            <span class="town-row-sub">${esc(terrain.flavor)}</span>
            <span class="town-row-sub">Hexes Charted: ${ow.exploredHexes.length} · Surveyed: ${(ow.surveyedHexes ?? []).length} · Ruins: ${ow.discoveredDungeons.filter((did) => Boolean(getDungeonHexes()[did])).length}/${Object.keys(getDungeonHexes()).length}</span>
          </div>
        </div>
        ${caravanBanner}
        ${cartBanner}
        ${strongholdOwCardHtml}
        ${townServicesHtml}
        ${currentFeatureHtml}
        ${pinsHtml}
        ${treasureMapsHtml}
        ${roamersSectionHtml}
        <div class="section-title">Known Settlements &amp; Stronghold (Auto-March)</div>
        ${strongholdRouteRow}
        ${townRouteRows}
        <div class="section-title">Discovered Dungeons &amp; Ruins</div>
        ${dungeonRouteRows}
        <div class="section-title">Marching Party</div>
        ${partyCards}
      </div>
      <div class="town-footer" style="flex-wrap:wrap;">
        ${owFooterButtons}
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // Town Hub Sidebar
  // ---------------------------------------------------------------------------

  private renderTownSidebar(): void {
    const state = this.controller.state;
    const town = getCurrentTown(state);
    if (!town) return;

    const insideBid = this.controller.getCurrentBuildingId();
    const insideStronghold = this.controller.isInsideStronghold();
    const exitToOw = this.controller.isStrongholdReturningToOverworld();

    let panelBody = '';
    if (insideStronghold) {
      panelBody = this.renderStrongholdInteriorPanel();
    } else if (this.townView.kind === 'building') {
      panelBody = this.renderBuildingPanel(
        this.townView.buildingId,
        this.townView.stationId ?? this.controller.activeInteriorStationId
      );
    } else {
      panelBody = this.renderTownOverviewPanel();
    }

    const footerButtons = insideStronghold
      ? `<button type="button" class="btn btn-green" data-action="sh-rest" title="Rest inside your Stronghold quarters for free (full HP, spells &amp; conditions restored)">🛏️ Rest (Free)</button><button type="button" class="btn btn-gold" data-action="exit-building">&larr; ${exitToOw ? 'EXIT TO WORLD MAP' : `EXIT TO ${esc(town.name.toUpperCase())} STREETS`}</button>`
      : insideBid
        ? `<button type="button" class="btn btn-gold" data-action="exit-building">&larr; EXIT TO ${esc(town.name.toUpperCase())} STREETS</button>`
        : `<button type="button" class="btn btn-gold" data-action="town-view" data-view="map">🗺 LEAVE TOWN &rarr; WORLD MAP</button>`;

    const drawerHeaderTop = insideStronghold
      ? (state.world.stronghold?.name ?? 'STRONGHOLD').toUpperCase()
      : town.name.toUpperCase();
    const drawerTitle = insideStronghold
      ? `Tier ${state.world.stronghold?.tier ?? 1}/4 Stronghold`
      : insideBid
        ? town.buildings[insideBid]?.name
        : 'Town Square';
    this.sidePanelEl.innerHTML = `
      ${this.renderMobileDrawerHeader(drawerHeaderTop, drawerTitle)}
      <div class="scroll-region" role="region" aria-label="${esc(drawerHeaderTop)} Panel">
        ${panelBody}
      </div>
      <div class="town-footer" style="flex-wrap:wrap;">
        ${footerButtons}
      </div>
    `;
  }

  private renderStrongholdInteriorPanel(): string {
    const state = this.controller.state;
    const sh = state.world.stronghold;
    if (!sh?.claimed) return '';
    const tierMeta = STRONGHOLD_TIERS[sh.tier as StrongholdTier] ?? STRONGHOLD_TIERS[1];
    const proj = this.controller.getWeeklyDomainProjection();
    const bonuses = this.controller.getStrongholdBonuses();
    const maxGuards = this.controller.getStrongholdMaxGuards();
    const heroCount = state.party.filter((m) => m.kind === 'hero' && m.alive).length;
    const hireCount = state.party.filter((m) => m.kind === 'hireling' && m.alive).length;
    const partyCards = state.party
      .map((m, idx) => this.renderMemberCard(m, idx, true, true))
      .join('');
    const returnBanner = state.lastReturnSummary
      ? `<div class="town-banner good">Haul banked: <strong>+${state.lastReturnSummary.goldBanked} GP</strong>${(state.lastReturnSummary.monsterXpBanked ?? 0) > 0 ? ` + <strong>${state.lastReturnSummary.monsterXpBanked} Kill XP</strong>` : ''} &rarr; <strong>+${state.lastReturnSummary.xpPerHero} XP</strong> per survivor!</div>`
      : '';
    const builtWings = (Object.entries(sh.wings ?? {}) as Array<[HeroClass, number]>)
      .filter(([, lv]) => (lv ?? 0) > 0)
      .map(([cls, lv]) => `<span class="pill-badge">${esc(STRONGHOLD_WINGS[cls].name)} L${lv}</span>`)
      .join(' ');

    return `
      ${returnBanner}
      <div class="town-row" style="border-color:#ffd859;background:linear-gradient(90deg,#251d10,#151d2e);margin-bottom:8px;">
        <div class="town-row-info" style="width:100%;">
          <span class="town-row-title" style="color:#ffd859;">🏰 ${esc(sh.name)} — ${esc(tierMeta.name)}</span>
          <span class="town-row-sub">${sh.hex ? `📍 World Map Hex (${sh.hex.q}, ${sh.hex.r}) · ` : ''}Tier ${sh.tier}/4 · ${proj.families} families · ${sh.garrisonCount}/${maxGuards} troops · Confidence ${proj.confidence}%</span>
          <span class="town-row-sub" style="color:${proj.netGp >= 0 ? '#7cf59b' : '#ff7b7b'};">Weekly Net: <strong>${proj.netGp >= 0 ? '+' : ''}${proj.netGp.toLocaleString()} GP/wk</strong></span>
          ${builtWings ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${builtWings}</div>` : ''}
        </div>
      </div>

      <div class="section-title">Stronghold Chambers &amp; Services</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
        <button type="button" class="btn btn-sm btn-green" data-action="sh-rest">🛏️ Rest Quarters (Free)</button>
        <button type="button" class="btn btn-sm btn-gold" data-action="sh-open-tab" data-tab="domain">📜 War Table &amp; Ledger</button>
        <button type="button" class="btn btn-sm btn-gold" data-action="sh-open-tab" data-tab="wings">🏛️ Class Wings</button>
        <button type="button" class="btn btn-sm btn-gold" data-action="sh-open-tab" data-tab="forge">⚒️ Runeforge</button>
        <button type="button" class="btn btn-sm btn-gold" data-action="sh-open-tab" data-tab="research">📖 Scriptorium</button>
      </div>

      <div class="section-title">Stronghold Treasury Vault (0 cn Weight)</div>
      <div class="town-row" style="margin-bottom:8px;">
        <div class="town-row-info">
          <span class="town-row-title">Vault: <strong style="color:var(--accent-cyan);">${(state.bankedGp ?? 0).toLocaleString()} GP</strong></span>
          <span class="town-row-sub">Purse: ${state.treasuryGp.toLocaleString()} GP (${state.treasuryGp.toLocaleString()} cn)</span>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-gold" data-action="bank-deposit-gp" data-amount="all" ${state.treasuryGp <= 0 ? 'disabled' : ''}>Deposit All</button>
          <button type="button" class="btn btn-sm" data-action="bank-withdraw-gp" data-amount="500" ${(state.bankedGp ?? 0) < 1 ? 'disabled' : ''}>Take 500g</button>
        </div>
      </div>

      <div class="section-title">Active Party (${heroCount}/4 Heroes, ${hireCount}/2 Hirelings)</div>
      ${partyCards}

      <div class="section-title">🏆 Trophy Wall (${bonuses.trophyCount} Banners)</div>
      <div class="town-row" style="background:#131a29;">
        <div class="town-row-info">
          <span class="town-row-sub">${sh.trophies.length > 0 ? esc(sh.trophies.join(' · ')) : 'Defeat Dungeon Lords to hang their banners along your Great Hall wall!'}</span>
        </div>
      </div>
    `;
  }

  private renderBuildingHeader(b: BuildingState): string {
    const town = getCurrentTown(this.controller.state);
    const isUnbuilt = b.level === 0;
    const badge = isUnbuilt
      ? '<span class="pill-badge magic">UNBUILT PLOT</span>'
      : b.maxLevel > 1
        ? `<span class="pill-badge">LV ${b.level}/${b.maxLevel}</span>`
        : '';

    let peopleHtml = '';
    if (town && !isUnbuilt) {
      const npcs = this.controller.getNpcsForBuilding(town.id, b.id);
      if (npcs.length > 0) {
        const btns = npcs
          .map((npc) => {
            const qInd = this.controller.getNpcQuestIndicator(npc);
            const badges =
              (qInd.hasClaimable ? ' <span class="quest-badge-claim">?</span>' : '') +
              (qInd.hasAvailable ? ' <span class="quest-badge-avail">!</span>' : '');
            const highlight = qInd.hasClaimable || qInd.hasAvailable ? 'btn-gold' : '';
            const tipSuffix =
              qInd.hasClaimable && qInd.hasAvailable
                ? ' — [?] Ready to Turn In & [!] New Quest Available'
                : qInd.hasClaimable
                  ? ' — [?] Ready to Hand In Quest!'
                  : qInd.hasAvailable
                    ? ' — [!] Has a Quest to Offer!'
                    : ' — Click to Talk';
            return `<button type="button" class="btn btn-sm ${highlight}" data-action="talk-npc" data-npc-id="${esc(npc.id)}" title="${esc(npc.title)}${tipSuffix}">Talk: ${esc(npc.name)}${badges}</button>`;
          })
          .join('');
        peopleHtml = `
          <div class="npc-strip">
            <span class="npc-strip-title">People Here (${npcs.length})</span>
            <div class="npc-strip-list">${btns}</div>
          </div>
        `;
      }
    }

    let portalHtml = '';
    if (town && !isUnbuilt) {
      const interior = getBuildingInterior(b.id, town.id);
      const portalStations = interior.stations.filter((st) => Boolean(st.dungeonPortal));
      if (portalStations.length > 0) {
        portalHtml = portalStations
          .map((st) => {
            const dp = st.dungeonPortal!;
            const dun = this.controller.state.world.dungeons[dp.dungeonId];
            return `
              <div class="town-row" style="border-color:#c88842;background:#1d1712;margin-top:6px;">
                <div class="town-row-info">
                  <span class="town-row-title" style="color:#ffd859;">⬇ ${esc(st.shortLabel)}</span>
                  <span class="town-row-sub">${esc(dun ? `${dun.name} — ${dun.subtitle}` : st.label)}</span>
                </div>
                <button type="button" class="btn btn-sm btn-gold" data-action="descend" data-dungeon-id="${esc(dp.dungeonId)}">Descend</button>
              </div>
            `;
          })
          .join('');
      }
    }

    return `
      <div class="building-panel-header">
        <div class="building-panel-header-title">
          <span class="building-panel-header-name">${esc(b.name)} ${badge}</span>
          <span class="town-row-sub">${esc(b.description)}</span>
        </div>
        <button type="button" class="btn btn-sm" data-action="town-view" data-view="overview">&larr; Square</button>
      </div>
      ${peopleHtml}
      ${portalHtml}
    `;
  }

  private renderBuildingUpgradeCard(b: BuildingState): string {
    const state = this.controller.state;
    const currentTown = getCurrentTown(state);
    if (currentTown?.noConstruction) return '';
    const currDay = state.world.day;
    const isUnbuilt = b.level === 0;
    const proj = b.construction;
    const nextCost = isUnbuilt
      ? b.buildCost
      : b.level < b.maxLevel
        ? b.upgradeCosts?.[b.level - 1]
        : undefined;
    const nextDays = this.controller.getBuildingProjectDays(b);
    const nextNote = !isUnbuilt && b.level < b.maxLevel ? b.upgradeNotes?.[b.level - 1] : undefined;

    if (b.maxLevel <= 1 && !isUnbuilt) return '';

    if (proj) {
      const daysLeft = Math.max(1, proj.completeDay - currDay);
      const elapsed = Math.max(0, Math.min(proj.totalDays, currDay - proj.startedDay));
      const pct = Math.max(12, Math.round((elapsed / Math.max(1, proj.totalDays)) * 100));
      return `
        <div class="section-title">Construction In Progress</div>
        <div class="town-row" style="border-color:#d99a2b;background:#262014">
          <div class="town-row-info">
            <span class="town-row-title">${isUnbuilt ? `Constructing ${esc(b.name)}` : `Upgrading to Level ${proj.targetLevel}`} <span class="pill-badge build">${daysLeft}d LEFT</span></span>
            <span class="town-row-sub">Completes on Day ${proj.completeDay}. Delve, rest, carouse, or travel to pass days.</span>
            <div class="build-progress-wrap">
              <div class="build-progress-track"><div class="build-progress-fill" style="width:${pct}%"></div></div>
              <span class="town-row-sub" style="color:#ffd37a">Day ${currDay} / ${proj.completeDay}</span>
            </div>
          </div>
        </div>
      `;
    }

    if (nextCost === undefined) {
      return `
        <div class="section-title">Building Status</div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">${esc(b.name)} <span class="pill-badge">MAX LEVEL</span></span>
            <span class="town-row-sub">Fully improved to its highest tier in this settlement.</span>
          </div>
        </div>
      `;
    }

    const town = getCurrentTown(state);
    const reqArtisan = this.controller.getRequiredArtisanForUpgrade(b.id, b.level);
    const artisanLabel =
      reqArtisan === 'carpenter' ? 'Carpenter’s Workshop' : 'Stone Mason’s Yard';
    const tierBadge =
      reqArtisan === 'mason'
        ? '<span class="pill-badge magic">STONE MASON</span>'
        : '<span class="pill-badge">CARPENTER (WOOD)</span>';
    const workshopBuilt = Boolean(town && reqArtisan && (town.buildings[reqArtisan]?.level ?? 0) >= 1);

    return `
      <div class="section-title">${isUnbuilt ? 'Vacant Building Plot' : `Next Upgrade: Level ${b.level + 1}`} ${tierBadge}</div>
      <div class="town-row" style="background:#141b2a;border-style:dashed;">
        <div class="town-row-info">
          <span class="town-row-title">${isUnbuilt ? `Commission ${esc(b.name)}` : `${esc(b.name)} Lv ${b.level + 1}`} (${nextCost} GP · ${nextDays}d)</span>
          <span class="town-row-sub" style="color:var(--accent-cyan)">${esc(nextNote ?? b.description)}</span>
          <span class="town-row-sub">${
            workshopBuilt
              ? `Visit the ${artisanLabel} to commission this ${reqArtisan === 'mason' ? 'stone masonry' : 'timber'} project.`
              : `No ${artisanLabel} here yet — commission one via the ${reqArtisan === 'mason' ? 'Carpenter’s Workshop' : 'Stone Mason’s Yard'} first!`
          }</span>
        </div>
        ${
          workshopBuilt && reqArtisan
            ? `<button type="button" class="btn btn-sm btn-gold" data-action="open-building" data-building-id="${reqArtisan}">Go to ${reqArtisan === 'carpenter' ? 'Carpenter' : 'Mason'}</button>`
            : ''
        }
      </div>
    `;
  }

  private renderTownOverviewPanel(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const heroCount = this.controller.getLivingHeroes().length;
    const hireCount = this.controller.getLivingHirelings().length;

    const s = state.lastReturnSummary;
    const summaryParts: string[] = [];
    if (s) {
      if (s.goldBanked > 0) summaryParts.push(`+${s.goldBanked} GP`);
      if ((s.monsterXpBanked ?? 0) > 0) summaryParts.push(`+${s.monsterXpBanked} KILL XP`);
    }
    const streakBanner = s?.momentumLabel ? ` (${s.momentumLabel} STREAK!)` : '';
    const returnBanner =
      s && summaryParts.length > 0
        ? `<div class="town-banner">DELVE TALLY${streakBanner}: ${summaryParts.join(' &amp; ')} &rarr; +${s.xpPerHero} XP EACH!</div>`
        : '';

    const worldEvents = (state.world.events ?? []).filter(
      (ev) => !ev.townId || ev.townId === town.id
    );
    const eventsBanner =
      worldEvents.length > 0
        ? worldEvents
            .map((ev) => {
              const style =
                ev.severity === 'boom'
                  ? 'background:#1e3024;border-color:var(--accent-green);color:var(--accent-green)'
                  : ev.severity === 'crisis'
                    ? 'background:#33181d;border-color:var(--accent-red);color:#ff9c9c'
                    : 'background:#332615;border-color:var(--accent-orange);color:var(--accent-orange)';
              return `<div class="town-banner" style="${style}">EVENT: ${esc(ev.title)} — ${esc(ev.description)}</div>`;
            })
            .join('')
        : '';

    const currDay = state.world.day;
    const activeBuilds = Object.values(town.buildings).filter((b) => Boolean(b.construction));
    const constructionHtml =
      activeBuilds.length > 0
        ? `
          <div class="section-title">Active Construction (${activeBuilds.length})</div>
          ${activeBuilds
            .map((b) => {
              const proj = b.construction!;
              const daysLeft = Math.max(1, proj.completeDay - currDay);
              const elapsed = Math.max(0, Math.min(proj.totalDays, currDay - proj.startedDay));
              const pct = Math.max(12, Math.round((elapsed / Math.max(1, proj.totalDays)) * 100));
              return `
                <div class="town-row" style="border-color:#d99a2b;background:#262014">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(b.name)} <span class="pill-badge build">LV ${proj.targetLevel} · ${daysLeft}d LEFT</span></span>
                    <div class="build-progress-wrap">
                      <div class="build-progress-track"><div class="build-progress-fill" style="width:${pct}%"></div></div>
                      <span class="town-row-sub" style="color:#ffd37a">Done Day ${proj.completeDay}</span>
                    </div>
                  </div>
                  <button type="button" class="btn btn-sm" data-action="open-building" data-building-id="${b.id}">Inspect</button>
                </div>
              `;
            })
            .join('')}
        `
        : '';

    const partyCards = state.party
      .map((m, idx) => this.renderMemberCard(m, idx, true, true))
      .join('');

    const fastWalkOrder: Array<{ id: BuildingId; label: string }> = [
      { id: 'tavern', label: 'Tavern' },
      { id: 'outfitter', label: 'Outfitter' },
      { id: 'blacksmith', label: 'Blacksmith' },
      { id: 'bakery', label: 'Bakery' },
      { id: 'stables', label: 'Stables' },
      { id: 'market_hall', label: 'Market Hall' },
      { id: 'mage_tower', label: 'Mage Tower' },
      { id: 'walls', label: 'Walls' },
      { id: 'temple', label: 'Temple' },
      { id: 'bank', label: 'Bank' },
      { id: 'apothecary', label: 'Apothecary' },
      { id: 'emporium', label: 'Emporium' },
      { id: 'watch', label: 'Watch' },
      { id: 'house', label: 'Estate' },
      { id: 'carpenter', label: 'Carpenter' },
      { id: 'mason', label: 'Stone Mason' },
      { id: 'graveyard', label: 'Fallen' },
    ];
    const layout = getTownMapLayout(town.id);
    const plottedIds = new Set(layout.buildings.map((p) => p.buildingId));
    const builtFastWalkButtons = fastWalkOrder
      .map(({ id, label }) => {
        const b = town.buildings[id];
        if (!b || b.level === 0) return '';
        if (town.noConstruction && !plottedIds.has(id)) return '';
        const badge = b.maxLevel > 1 ? ` L${b.level}` : '';
        return `<button type="button" class="btn btn-sm btn-gold" data-action="open-building" data-building-id="${id}">${label}${badge}</button>`;
      })
      .filter(Boolean)
      .join('');
    const landmarkButtons = (layout.landmarks ?? [])
      .map(
        (lm) =>
          `<button type="button" class="btn btn-sm" data-action="town-walk-landmark" data-x="${lm.x}" data-y="${lm.y}" data-label="${esc(lm.label)}">${lm.icon} ${esc(lm.label)}</button>`
      )
      .join('');
    const unbuiltFastWalkButtons = fastWalkOrder
      .map(({ id, label }) => {
        const b = town.buildings[id];
        if (!b || b.level > 0 || !plottedIds.has(id)) return '';
        return `<button type="button" class="btn btn-sm" style="opacity:0.75;" data-action="open-building" data-building-id="${id}">${label} (Plot)</button>`;
      })
      .filter(Boolean)
      .join('');

    const residentialButtons = RESIDENTIAL_BUILDING_IDS
      .map((id, idx) => {
        const b = town.buildings[id];
        if (!b) return '';
        if (b.level === 0 && !plottedIds.has(id)) return '';
        const unbuilt = b.level === 0;
        const plot = layout.buildings.find((p) => p.buildingId === id);
        const shortPlotName = plot?.shortLabel ?? b.name;
        const tierName =
          b.level >= 3
            ? `${shortPlotName} (Manor L3)`
            : b.level === 2
              ? `${shortPlotName} (L2)`
              : b.level === 1
                ? `${shortPlotName} (L1)`
                : `Plot ${idx + 1}`;
        return `<button type="button" class="btn btn-sm ${unbuilt ? '' : 'btn-gold'}" style="${unbuilt ? 'opacity:0.72;' : ''}" data-action="open-building" data-building-id="${id}">${esc(tierName)}</button>`;
      })
      .filter(Boolean)
      .join('');

    const tierInfo = getSettlementTierInfo(town);
    const townEco = getTownEconomy(town.id);
    const fameInfo = this.controller.getPartyFameTitle();
    const owTown = state.world.overworld;
    const sloopSquareCost = this.controller.getEffectivePrice(450);
    const tierPct = tierInfo.nextPopNeeded
      ? Math.min(100, Math.max(8, Math.round((tierInfo.population / tierInfo.nextPopNeeded) * 100)))
      : 100;
    const showStrongholdBtn =
      Boolean(state.world.stronghold?.claimed) ||
      this.controller.getPartyMaxLevel() >= 4 ||
      this.controller.isStrongholdEligible();
    const shTown = state.world.stronghold;
    const settlementCard = `
      <div class="town-row" style="background:#141d2e;border-color:#3a567a;margin-bottom:8px;padding:8px 10px;">
        <div class="town-row-info" style="width:100%;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="town-row-title" style="color:var(--accent-gold);">${esc(town.name)} — ${esc(tierInfo.label)} <span class="pill-badge">POP ${tierInfo.population}</span>${tierInfo.weeklyIncomeGp > 0 ? ` <span class="pill-badge">+${tierInfo.weeklyIncomeGp} GP/wk</span>` : ''}</span>
            <div style="display:flex;gap:4px;">
              ${
                shTown?.claimed
                  ? `${!shTown.hex ? `<button type="button" class="btn btn-sm btn-gold" data-action="sh-enter" title="Walk around inside ${esc(shTown.name)}">🏰 Enter Keep</button>` : ''}<button type="button" class="btn btn-sm" data-action="open-stronghold" title="Open BECMI Stronghold Ledger, Wings &amp; Forge">📜 Domain</button>`
                  : ''
              }
              <button type="button" class="btn btn-sm" data-action="open-chronicle" title="${esc(fameInfo.title)}">📰 Herald</button>
            </div>
          </div>
          <span class="town-row-sub" style="color:#d4b362;">★ Company Renown: <strong>${esc(fameInfo.title)}</strong></span>
          <span class="town-row-sub" style="color:#8cf2cc;">🏷️ <strong>${esc(townEco.specialty)}</strong> (${esc(townEco.badge)}) — ${esc(townEco.desc)}</span>
          <span class="town-row-sub">${
            tierInfo.nextTierLabel && tierInfo.nextPopNeeded
              ? `Next Tier: <strong style="color:var(--accent-cyan)">${esc(tierInfo.nextTierLabel)}</strong> at Pop ${tierInfo.nextPopNeeded} — build Cottages, Forge &amp; Bakery via the Carpenter!`
              : 'A towering metropolis of the Borderlands!'
          }</span>
          <div class="build-progress-wrap" style="margin-top:4px;">
            <div class="build-progress-track"><div class="build-progress-fill" style="width:${tierPct}%;background:var(--accent-cyan);"></div></div>
            <span class="town-row-sub" style="color:var(--accent-cyan)">${tierInfo.nextPopNeeded ? `${tierInfo.population} / ${tierInfo.nextPopNeeded}` : 'MAX TIER'}</span>
          </div>
          ${
            town.id === 'specularum' && !owTown?.hasSloop
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:6px;padding-top:5px;border-top:1px dashed #355072;">
                   <span class="town-row-sub" style="color:#ffd859;">⛵ <strong>Commission Coastal Sloop</strong> — unlock the Sea of Dread &amp; 4 uncharted islands!</span>
                   <button type="button" class="btn btn-sm btn-gold" data-action="ow-buy-sloop" ${this.controller.getAvailableTownGp() < sloopSquareCost ? 'disabled' : ''}>${sloopSquareCost} GP</button>
                 </div>`
              : ''
          }
        </div>
      </div>
    `;

    const cal = getCalendarDate(state.world.day);
    const festivalBanner = cal.activeFestival
      ? `<div class="town-banner" style="background:linear-gradient(90deg,#2e2310,#3b2b12);border-color:#ffd859;color:#ffe699;">${cal.activeFestival.icon} <strong>${esc(cal.activeFestival.name)}</strong> (${esc(cal.formattedDate)}) — ${esc(cal.activeFestival.shortDesc)}!</div>`
      : '';

    const festActive = this.controller.isTownFestivalActive();
    const festDay = state.world.day;
    const tourneyDone = !!state.world.flags?.[`fest_tourney_${town.id}_${festDay}`];
    const curioDone = !!state.world.flags?.[`fest_curio_${town.id}_${festDay}`];
    const blessDone = !!state.world.flags?.[`fest_bless_${town.id}_${festDay}`];
    const availGp = this.controller.getAvailableTownGp();
    const festPavilionHtml = festActive
      ? `
      <div class="section-title" style="color:#ffd859;">🎪 Festival Grounds Pavilion (Open Today!)</div>
      <div class="town-row" style="border-color:#9e7d26;background:#1e1910;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:#ffe28a;">Borderland Tourney (25 GP Wager)</span>
          <span class="town-row-sub">Champion rolls 1d20 + ATK/DEX vs DC 15: Win <strong>150 GP, 120 XP &amp; +1 Morale</strong> (runner-up gets 35 GP &amp; 45 XP).</span>
        </div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn btn-sm btn-gold" data-action="fest-tourney" data-mode="melee" ${tourneyDone || availGp < 25 || heroCount === 0 ? 'disabled' : ''}>${tourneyDone ? 'Done' : '⚔ Melee'}</button>
          <button type="button" class="btn btn-sm btn-gold" data-action="fest-tourney" data-mode="archery" ${tourneyDone || availGp < 25 || heroCount === 0 ? 'disabled' : ''}>${tourneyDone ? 'Done' : '🏹 Archery'}</button>
        </div>
      </div>
      <div class="town-row" style="border-color:#8456c4;background:#181424;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:#d6b8ff;">Traveling Bazaar Curio Booth (90 GP)</span>
          <span class="town-row-sub">Acquire a rare Arcane Scroll (cast or scribe into Spellbook!) + 2 Honeyed Festival Rations.</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="fest-curio" ${curioDone || availGp < 90 ? 'disabled' : ''}>${curioDone ? 'Claimed' : '90 GP'}</button>
      </div>
      <div class="town-row" style="border-color:#44997a;background:#111f1d;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:#8cf2cc;">Sacred Festival Blessing (Free)</span>
          <span class="town-row-sub">Full HP heal, cure Poison/Disease &amp; grant <strong>+1 ATK / +1 Saves</strong> for your next delve.</span>
        </div>
        <button type="button" class="btn btn-sm btn-green" data-action="fest-bless" ${blessDone ? 'disabled' : ''}>${blessDone ? 'Blessed' : 'Bless Band'}</button>
      </div>`
      : '';

    // Guided First-Delve Tracker (appears cleanly for new players in Oakhaven until finished or dismissed!)
    const cellarQ = state.world.quests.quest_oakhaven_cellar;
    const cellarDungeon = state.world.dungeons.rusty_torch_cellar;
    const obStep1 = cellarQ ? cellarQ.status !== 'available' : true;
    const obStep2 = Boolean(state.world.flags?.onboarding_opened_sheet);
    const obStep3 = Object.keys(cellarDungeon?.floors ?? {}).length > 0;
    const obStep4 = Boolean(cellarDungeon?.bossDefeated);
    const obAllDone = obStep1 && obStep2 && obStep3 && obStep4;
    const showOnboarding =
      town.id === 'oakhaven' &&
      !state.world.flags?.onboarding_dismissed &&
      !obAllDone &&
      this.controller.getPartyMaxLevel() <= 2;

    const onboardingCardHtml = showOnboarding
      ? `
      <div class="town-row" style="background:linear-gradient(135deg,#172536,#1b2234);border-color:#62e5ff;margin-bottom:8px;padding:8px 10px;">
        <div class="town-row-info" style="width:100%;gap:4px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="town-row-title" style="color:#7ce2ff;">🧭 First Delve Guide (Starter Steps)</span>
            <button type="button" class="btn btn-sm" data-action="dismiss-onboarding" title="Hide starter guide">Hide</button>
          </div>
          <div class="town-row-sub" style="display:flex;justify-content:space-between;align-items:center;gap:6px;${obStep1 ? 'opacity:0.6;text-decoration:line-through;' : ''}">
            <span>${obStep1 ? '✅' : '1.'} Talk to <strong>Bramwell [!]</strong> in the Tavern for the Cellar quest</span>
            ${!obStep1 ? `<button type="button" class="btn btn-sm btn-gold" data-action="quest-walk-npc" data-quest-id="quest_oakhaven_cellar">Walk to Bramwell</button>` : ''}
          </div>
          <div class="town-row-sub" style="display:flex;justify-content:space-between;align-items:center;gap:6px;${obStep2 ? 'opacity:0.6;text-decoration:line-through;' : ''}">
            <span>${obStep2 ? '✅' : '2.'} Inspect your band’s weapons &amp; spells <strong>[I]</strong></span>
            ${!obStep2 ? `<button type="button" class="btn btn-sm" data-action="open-sheet">Open Party &amp; Pack [I]</button>` : ''}
          </div>
          <div class="town-row-sub" style="display:flex;justify-content:space-between;align-items:center;gap:6px;${obStep3 ? 'opacity:0.6;text-decoration:line-through;' : ''}">
            <span>${obStep3 ? '✅' : '3.'} Drop into the <strong>Wine Cellar Trapdoor</strong> inside the Tavern</span>
            ${!obStep3 ? `<button type="button" class="btn btn-sm btn-gold" data-action="enter-starter-cellar">Enter Cellar</button>` : ''}
          </div>
          <div class="town-row-sub" style="${obStep4 ? 'opacity:0.6;text-decoration:line-through;' : ''}">
            <span>${obStep4 ? '✅' : '4.'} Slay <strong>Griswold the Rat-King</strong> &amp; carry loot back for XP!</span>
          </div>
        </div>
      </div>`
      : '';

    const knownFactionsCount = getActiveFactionOrder().filter((fid) => this.controller.getReputation(fid) >= 25).length;

    const overviewTabStrip = `
      <div class="sheet-subtabs" role="tablist" style="margin-bottom:8px;align-items:center;">
        <button type="button" class="sheet-subtab ${this.townOverviewTab === 'square' ? 'active' : ''}" data-action="town-overview-tab" data-tab="square">🏘️ Town Square</button>
        <button type="button" class="sheet-subtab ${this.townOverviewTab === 'civic' ? 'active' : ''}" data-action="town-overview-tab" data-tab="civic">🏛️ Civic &amp; Factions (${knownFactionsCount}/6)</button>
        <button type="button" class="btn btn-sm" data-action="open-chronicle" title="${esc(fameInfo.title)}" style="margin-left:auto;">📰 Herald</button>
      </div>
    `;

    const strongholdSummaryCard = showStrongholdBtn
      ? (() => {
          const sh = state.world.stronghold;
          if (sh?.claimed) {
            const tMeta = STRONGHOLD_TIERS[sh.tier as StrongholdTier] ?? STRONGHOLD_TIERS[1];
            const proj = this.controller.getWeeklyDomainProjection();
            const hexSub = sh.hex
              ? `World Map Hex (${sh.hex.q}, ${sh.hex.r})`
              : 'Not yet placed — visit World Map to anchor on a hex';
            return `
              <div class="town-row" style="border-color:#ffd859;background:linear-gradient(90deg,#231c10,#151c2b);margin-bottom:8px;">
                <div class="town-row-info">
                  <span class="town-row-title" style="color:#ffd859;">🏰 ${esc(sh.name)} <span class="pill-badge">TIER ${sh.tier}/4</span></span>
                  <span class="town-row-sub">${esc(tMeta.shortName)} · ${proj.families} families · ${sh.garrisonCount} troops · ${proj.netGp >= 0 ? `+${proj.netGp.toLocaleString()}` : proj.netGp.toLocaleString()} GP/wk</span>
                  <span class="town-row-sub" style="color:#8cf2cc;">📍 ${esc(hexSub)}</span>
                </div>
                <div style="display:flex;gap:5px;flex-wrap:wrap;">
                  ${!sh.hex ? `<button type="button" class="btn btn-sm btn-gold" data-action="sh-enter">🚶 Enter Keep</button>` : ''}
                  <button type="button" class="btn btn-sm btn-gold" data-action="open-stronghold">📜 Domain</button>
                </div>
              </div>
            `;
          }
          const claimCost = this.controller.getStrongholdClaimCost();
          const eligible = this.controller.isStrongholdEligible();
          return `
            <div class="town-row" style="border-color:${eligible ? '#ffd859' : '#4a6080'};background:#161d2e;margin-bottom:8px;">
              <div class="town-row-info">
                <span class="town-row-title" style="color:#ffd859;">🏰 BECMI Domain Stronghold</span>
                <span class="town-row-sub">${eligible ? `Eligible (${claimCost.toLocaleString()} GP)! Leave Town and march to any unclaimed overland hex on the World Map to found your Stronghold there.` : 'Fighters unlock at Lv 4+, Halflings Lv 6+, other classes Lv 7+.'}</span>
              </div>
              ${eligible ? `<button type="button" class="btn btn-sm btn-gold" data-action="town-view" data-view="map">🗺 World Map</button>` : ''}
            </div>
          `;
        })()
      : '';

    if (this.townOverviewTab === 'civic') {
      const factionsHtml = getActiveFactionOrder()
        .map((fid) => {
          const def = getActiveFactions()[fid];
          const score = this.controller.getReputation(fid);
          const st = getFactionStanding(score);
          const pct = Math.max(0, Math.min(100, score));
          const perkText = getActiveFactionPerkText(fid, score);
          return `
            <div class="town-row" style="padding:5px 8px;margin-bottom:4px;background:#111826;">
              <div class="town-row-info" style="width:100%;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span class="town-row-title" style="font-size:11.5px;">${def.icon} ${esc(def.name)}</span>
                  <span class="pill-badge" style="color:${st.color};border-color:${st.color};">${esc(st.tier)} (${score})</span>
                </div>
                <div class="build-progress-track" style="height:4px;margin:3px 0;"><div class="build-progress-fill" style="width:${pct}%;background:${st.color};"></div></div>
                <span class="town-row-sub" style="font-size:10px;">${esc(perkText)}</span>
              </div>
            </div>`;
        })
        .join('');

      return `
        ${overviewTabStrip}
        ${settlementCard}
        ${strongholdSummaryCard}
        ${
          !town.noConstruction && (unbuiltFastWalkButtons || residentialButtons)
            ? `<div class="section-title" style="margin-top:6px;">Expansion Plots &amp; Residential Quarter</div>
               ${unbuiltFastWalkButtons ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin:4px 0 6px;">${unbuiltFastWalkButtons}</div>` : ''}
               ${residentialButtons ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin:4px 0 6px;">${residentialButtons}</div>` : ''}`
            : ''
        }
        <div class="section-title" style="margin-top:6px;">Regional Factions &amp; Renown</div>
        ${factionsHtml}
      `;
    }

    return `
      ${overviewTabStrip}
      ${onboardingCardHtml}
      ${this.renderPinnedQuestStrip('town')}
      ${returnBanner}
      ${eventsBanner}
      ${festivalBanner}
      ${festPavilionHtml}
      ${constructionHtml}
      <div class="section-title">Active Party (${heroCount}/4 Heroes, ${hireCount}/2 Hirelings)</div>
      ${
        heroCount === 0
          ? `<div class="town-row" style="border-color:var(--accent-gold);background:#251d10;margin-bottom:8px;">
               <div class="town-row-info" style="width:100%;gap:6px;">
                 <span class="town-row-title" style="color:#ffd859;">⚔️ No Living Heroes — Assemble a New Band!</span>
                 <span class="town-row-sub">Your world, quests, bank vault &amp; explored dungeons remain intact. Recruit individually at the Tavern or rally a fresh 4-hero expedition right now:</span>
                 <div style="display:flex;gap:6px;flex-wrap:wrap;">
                   <button type="button" class="btn btn-sm btn-gold" data-action="quick-rally-band">⚔️ Quick-Rally 4-Hero Band</button>
                   <button type="button" class="btn btn-sm" data-action="open-building" data-building-id="tavern">🍺 Open Tavern Recruits</button>
                 </div>
               </div>
             </div>`
          : partyCards
      }
      ${
        state.cart
          ? (() => {
              const c = state.cart;
              const cargo = computeCartCargoCn(c);
              const meta = CART_TIER_META[c.tier];
              const parkedHere = !c.attached && c.parkedTownId === town.id;
              const canOpenHere = c.attached || parkedHere;
              const summonCost = this.controller.getEffectivePrice(25);
              const availTownGp = this.controller.getAvailableTownGp();
              const parkedWhere = c.parkedTownId
                ? (state.world.towns[c.parkedTownId]?.name ?? c.parkedTownId)
                : c.parkedHex
                  ? `(${c.parkedHex.q},${c.parkedHex.r})`
                  : 'elsewhere';
              return `
                <div class="town-row" style="border-color:${c.attached ? '#ffd859' : '#ff8e3c'};background:#1a1912;margin-bottom:8px;">
                  <div class="town-row-info">
                    <span class="town-row-title" style="color:#ffd859;">🛒 ${esc(meta.shortName)} ${c.attached ? '<span class="pill-badge">HITCHED</span>' : `<span class="pill-badge danger">PARKED · ${esc(parkedWhere)}</span>`}</span>
                    <span class="town-row-sub">${cargo.loadCn.toLocaleString()}/${meta.capacityCn.toLocaleString()} cn · ${c.items.length} items · ${(c.haulGp + c.goldGp).toLocaleString()} GP · Travels with your band across all towns!</span>
                  </div>
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    ${canOpenHere ? `<button type="button" class="btn btn-sm btn-gold" data-action="open-cart">Cargo</button>` : ''}
                    ${
                      c.attached
                        ? `<button type="button" class="btn btn-sm" data-action="cart-toggle-park">Stable Here</button>`
                        : parkedHere
                          ? `<button type="button" class="btn btn-sm btn-gold" data-action="cart-toggle-park">Hitch</button>`
                          : `<button type="button" class="btn btn-sm btn-gold" data-action="stables-summon-cart" ${availTownGp < summonCost ? 'disabled' : ''}>Summon (${summonCost} GP)</button>`
                    }
                  </div>
                </div>
              `;
            })()
          : ''
      }
      ${
        landmarkButtons
          ? `<div class="section-title">City Districts &amp; Landmarks</div>
             <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
               ${landmarkButtons}
             </div>`
          : ''
      }
      ${state.world.stronghold?.claimed ? strongholdSummaryCard : ''}
      <div class="section-title">Open Buildings (Fast-Walk)</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
        ${builtFastWalkButtons}
      </div>
    `;
  }

  private renderInteriorLobbyGuide(buildingId: BuildingId): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const bState = town.buildings[buildingId];
    const layout = getBuildingInterior(buildingId, town.id);
    const placedNpcs = this.controller.getPlacedInteriorNpcs(buildingId);

    const serviceChoices = this.controller.getBuildingServiceChoices(buildingId);
    const tavernLv = town.buildings.tavern?.level ?? 1;
    const restFest = getCalendarDate(state.world.day).activeFestival;
    const rawRestFee = tavernLv >= 2 ? 0 : this.controller.getAvailableTownGp() >= 5 ? 5 : 0;
    const restFee = restFest?.tavernDiscount ? Math.floor(rawRestFee * restFest.tavernDiscount) : rawRestFee;

    const npcRows = placedNpcs
      .map((pn) => {
        const npc = pn.npc;
        const ind = this.controller.getNpcQuestIndicator(npc);
        const isProp = isProprietorNpc(npc);
        const badges: string[] = [];
        if (ind.hasClaimable) badges.push('<span class="pill-badge quest">? TURN IN</span>');
        if (ind.hasAvailable) badges.push('<span class="pill-badge quest">! QUEST</span>');
        if (isProp) badges.push('<span class="pill-badge">PROPRIETOR</span>');

        const quickBtns: string[] = [];
        if (isProp) {
          if (buildingId === 'tavern') {
            quickBtns.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="rest-town" title="Rest overnight at ${esc(bState.name)} — full HP, cure poison &amp; memorize spells">${restFee > 0 ? `Rest (${restFee}g)` : 'Rest (Free)'}</button>`
            );
          } else if (buildingId === 'bank' && state.treasuryGp > 0) {
            quickBtns.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="bank-deposit-gp" data-amount="all" title="Deposit all ${state.treasuryGp} GP from your Purse into the weightless Bank Vault">Deposit All (${state.treasuryGp}g)</button>`
            );
          }
          for (const sc of serviceChoices) {
            quickBtns.push(
              `<button type="button" class="btn btn-sm ${quickBtns.length === 0 ? 'btn-gold' : ''}" data-action="open-building-service" data-building-id="${buildingId}" data-station-id="${sc.stationId ?? ''}" data-npc-id="${npc.id}" title="${esc(sc.label)}">${esc(sc.tag)}</button>`
            );
          }
        }
        const talkCls = ind.hasClaimable || ind.hasAvailable ? 'btn-quest' : isProp ? '' : 'btn-gold';
        const talkLabel = ind.hasClaimable ? 'Turn In' : ind.hasAvailable ? 'Quest' : 'Talk';
        quickBtns.push(
          `<button type="button" class="btn btn-sm ${talkCls}" data-action="talk-npc" data-npc-id="${npc.id}">${talkLabel}</button>`
        );

        return `
          <div class="town-row" style="flex-wrap:wrap;gap:6px;">
            <div class="town-row-info">
              <span class="town-row-title">${esc(npc.name)} ${badges.join(' ')}</span>
              <span class="town-row-sub">${esc(npc.title)}</span>
            </div>
            <div class="order-btns">${quickBtns.join('')}</div>
          </div>
        `;
      })
      .join('');

    // Show direct station buttons for Dungeon Portals (e.g., Cellar Trapdoor) AND self-service buildings with no proprietor!
    const hasProprietor = placedNpcs.some((pn) => isProprietorNpc(pn.npc));
    const directStations = layout.stations.filter((st) => Boolean(st.dungeonPortal) || !hasProprietor);
    const stationRows = directStations
      .map(
        (st) => `
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title" style="color:${st.dungeonPortal ? '#ff9f68' : 'var(--accent-gold)'}">${esc(st.shortLabel)}</span>
              <span class="town-row-sub">${esc(st.label)}</span>
            </div>
            <button type="button" class="btn btn-sm ${st.dungeonPortal ? 'btn-danger' : 'btn-gold'}" data-action="select-station" data-station-id="${st.id}">${st.dungeonPortal ? 'Descend' : 'Open'}</button>
          </div>
        `
      )
      .join('');

    const partyCards = state.party
      .map((m, idx) => this.renderMemberCard(m, idx, true, true))
      .join('');
    const heroCount = this.controller.getLivingHeroes().length;
    const hireCount = this.controller.getLivingHirelings().length;

    return `
      ${this.renderBuildingHeader(bState)}
      ${
        npcRows
          ? `<div class="section-title">People Inside (Click or Walk Up to Talk)</div>${npcRows}`
          : ''
      }
      ${
        stationRows
          ? `<div class="section-title">${hasProprietor ? 'Passages &amp; Entrances' : 'Facilities Inside'}</div>${stationRows}`
          : ''
      }
      <div class="section-title">Active Party (${heroCount}/4 Heroes, ${hireCount}/2 Hirelings)</div>
      ${partyCards}
    `;
  }

  private renderBuildingPanel(buildingId: BuildingId, stationId: InteriorStationId | null = null): string {
    const town = getCurrentTown(this.controller.state);
    const bState = town?.buildings[buildingId];
    const insideHere = this.controller.getCurrentBuildingId() === buildingId && (bState?.level ?? 0) > 0;

    // Inside a built building: keep the right-hand sidebar clean (People Inside, Passages & Live Party Roster);
    // actual shops, inns, banks, chapels & workshops open in the spacious Service Modal via Dialogue!
    if (insideHere) {
      return this.renderInteriorLobbyGuide(buildingId);
    }

    // Outside or unbuilt fallback (e.g. if sidebar building view is ever opened directly)
    return this.renderBuildingServiceBody(buildingId, stationId);
  }

  private renderBuildingServiceBody(buildingId: BuildingId, stationId: InteriorStationId | null = null): string {
    let content = '';
    switch (buildingId) {
      case 'tavern':
        content = this.renderTavernBuilding(stationId);
        break;
      case 'outfitter':
        content = this.renderOutfitterBuilding(stationId);
        break;
      case 'temple':
        content = this.renderTempleBuilding(stationId);
        break;
      case 'graveyard':
        content = this.renderGraveyardBuilding();
        break;
      case 'watch':
        content = this.renderWatchBuilding();
        break;
      case 'apothecary':
        content = this.renderApothecaryBuilding();
        break;
      case 'emporium':
        content = this.renderEmporiumBuilding(stationId);
        break;
      case 'bank':
        content = this.renderBankBuilding();
        break;
      case 'house':
        content = this.renderHouseBuilding(stationId);
        break;
      case 'carpenter':
        content = this.renderArtisanWorkshopBuilding('carpenter');
        break;
      case 'mason':
        content = this.renderArtisanWorkshopBuilding('mason');
        break;
      case 'blacksmith':
        content = this.renderBlacksmithBuilding();
        break;
      case 'bakery':
        content = this.renderBakeryBuilding();
        break;
      case 'cottage_1':
      case 'cottage_2':
      case 'cottage_3':
      case 'cottage_4':
        content = this.renderCottageBuilding(buildingId);
        break;
      case 'stables':
        content = this.renderStablesBuilding();
        break;
      case 'mage_tower':
        content = this.renderMageTowerBuilding();
        break;
      case 'market_hall':
        content = this.renderMarketHallBuilding();
        break;
      case 'walls':
        content = this.renderWallsBuilding();
        break;
    }
    return content;
  }

  private renderQuestJournalContent(isModal: boolean): string {
    const state = this.controller.state;
    const loc = state.world.currentLocation;
    const currentTown = loc.kind === 'town' ? state.world.towns[loc.townId] ?? null : null;
    const currentDungeon = loc.kind === 'dungeon' ? getCurrentDungeon(state) : null;
    const partyLv = this.controller.getPartyMaxLevel();
    const pinnedId = state.world.pinnedQuestId ?? null;

    const allQuests = Object.values(state.world.quests);
    const readyAll = allQuests.filter((q) => q.status === 'completed');
    const activeAll = allQuests.filter((q) => q.status === 'active');
    const doneAll = allQuests.filter((q) => q.status === 'claimed');
    // Leads only reveal quests in visited towns + current town (no spoilers for undiscovered settlements!)
    const visitedLeads = allQuests.filter(
      (q) => q.status === 'available' && this.controller.isTownVisited(q.townId)
    );
    const unlockedLeadsAll = visitedLeads.filter((q) => this.controller.isQuestUnlockedForParty(q));
    const lockedLeadsAll = visitedLeads.filter((q) => !this.controller.isQuestLevelUnlocked(q));

    // Smart cohesive default: 'overview' shows Ready Turn-Ins + In-Progress Next Steps + Local Leads all in one glance!
    const activeStatus: 'overview' | 'ready' | 'active' | 'leads' | 'done' =
      this.questStatusFilter ?? 'overview';

    const bucketForStatus = (st: 'overview' | 'ready' | 'active' | 'leads' | 'done') =>
      st === 'overview'
        ? [...readyAll, ...activeAll]
        : st === 'ready'
          ? readyAll
          : st === 'active'
            ? activeAll
            : st === 'leads'
              ? unlockedLeadsAll
              : doneAll;

    const currentBucket = bucketForStatus(activeStatus);

    const matchesHere = (q: (typeof allQuests)[number]): boolean => {
      if (currentTown) return q.townId === currentTown.id;
      if (currentDungeon) {
        return q.dungeonId === currentDungeon.id || q.townId === currentDungeon.connectedTownId;
      }
      return true;
    };

    const filterByLocation = (list: typeof allQuests) => {
      if (this.questLocationFilter === 'all') return list;
      if (this.questLocationFilter === 'here') return list.filter(matchesHere);
      return list.filter((q) => q.townId === this.questLocationFilter);
    };

    const relevantTownIds = new Set<string>();
    for (const tid of Object.keys(state.world.towns)) {
      if (this.controller.isTownVisited(tid) || currentBucket.some((q) => q.townId === tid)) {
        relevantTownIds.add(tid);
      }
    }
    const hereLabel = currentTown
      ? `Here (${currentTown.name})`
      : currentDungeon
        ? `Here (${currentDungeon.name})`
        : null;
    const hereCount = hereLabel ? currentBucket.filter(matchesHere).length : 0;

    if (
      this.questLocationFilter !== 'all' &&
      this.questLocationFilter !== 'here' &&
      !relevantTownIds.has(this.questLocationFilter)
    ) {
      this.questLocationFilter = 'all';
    }
    if (this.questLocationFilter === 'here' && !hereLabel) {
      this.questLocationFilter = 'all';
    }

    const locChipsHtml = [
      `<button type="button" class="quest-chip ${this.questLocationFilter === 'all' ? 'active' : ''}" data-action="quest-filter-loc" data-loc="all">All (${currentBucket.length})</button>`,
      ...(hereLabel
        ? [
            `<button type="button" class="quest-chip ${this.questLocationFilter === 'here' ? 'active' : ''}" data-action="quest-filter-loc" data-loc="here">${esc(hereLabel)} (${hereCount})</button>`,
          ]
        : []),
      ...[...relevantTownIds]
        .filter((tid) => !currentTown || tid !== currentTown.id)
        .map((tid) => {
          const tName = state.world.towns[tid]?.name ?? tid;
          const cnt = currentBucket.filter((q) => q.townId === tid).length;
          return `<button type="button" class="quest-chip ${this.questLocationFilter === tid ? 'active' : ''}" data-action="quest-filter-loc" data-loc="${esc(tid)}">${esc(tName)}${cnt > 0 ? ` (${cnt})` : ''}</button>`;
        }),
    ].join('');

    const statusTabsHtml = `
      <div class="quest-status-tabs">
        <button type="button" class="btn btn-sm ${activeStatus === 'overview' ? 'active btn-gold' : ''}" data-action="quest-filter-status" data-status="overview">📋 Overview (${readyAll.length + activeAll.length})</button>
        <button type="button" class="btn btn-sm ${activeStatus === 'ready' ? 'active btn-gold' : readyAll.length > 0 ? 'btn-quest' : ''}" data-action="quest-filter-status" data-status="ready">✅ Turn-In (${readyAll.length})</button>
        <button type="button" class="btn btn-sm ${activeStatus === 'active' ? 'active btn-gold' : ''}" data-action="quest-filter-status" data-status="active">⚔ In Progress (${activeAll.length})</button>
        <button type="button" class="btn btn-sm ${activeStatus === 'leads' ? 'active btn-gold' : ''}" data-action="quest-filter-status" data-status="leads">📣 Leads (${unlockedLeadsAll.length})</button>
        <button type="button" class="btn btn-sm ${activeStatus === 'done' ? 'active btn-gold' : ''}" data-action="quest-filter-status" data-status="done">🏆 Archive (${doneAll.length})</button>
      </div>
    `;

    const visibleList = filterByLocation(currentBucket).sort(
      (a, b) => getQuestRecommendedLevel(a) - getQuestRecommendedLevel(b)
    );
    const visibleLocked =
      activeStatus === 'leads'
        ? filterByLocation(lockedLeadsAll).sort(
            (a, b) => getQuestRecommendedLevel(a) - getQuestRecommendedLevel(b)
          )
        : [];
    const ow = loc.kind === 'overworld' ? this.controller.getOverworldState() : null;

    const renderCard = (q: (typeof allQuests)[number], isLocked = false) => {
      const reqLv = getQuestRecommendedLevel(q);
      const rewardItem = q.rewardItemId ? getActiveNamedItems()[q.rewardItemId]?.name : null;
      const supRewards: string[] = [];
      if (q.rewardSupplies?.holyWaterVials) supRewards.push(`+${q.rewardSupplies.holyWaterVials} Holy Water`);
      if (q.rewardSupplies?.healPotions) supRewards.push(`+${q.rewardSupplies.healPotions} Healing Potion${q.rewardSupplies.healPotions === 1 ? '' : 's'}`);
      if (q.rewardSupplies?.rations) supRewards.push(`+${q.rewardSupplies.rations} Rations`);
      const extraRewardText = [rewardItem, ...supRewards].filter(Boolean).join(' · ');
      const giverLoc = this.controller.getQuestGiverLocation(q.id);
      const targetDungeonName = q.dungeonId ? state.world.dungeons[q.dungeonId]?.name : null;
      const targetDungeonHex = q.dungeonId ? getDungeonHexes()[q.dungeonId] : null;
      const townHex = getTownHexes()[q.townId];
      const isPinned = pinnedId === q.id;

      const lvTag = `<span class="pill-badge" style="${isLocked ? 'color:#ff9b7a;border-color:#ff9b7a;' : 'color:#8cf2cc;border-color:#8cf2cc;'}">Lv ${reqLv}${isLocked ? '+' : ''}</span>`;
      const statusBadge =
        q.status === 'completed'
          ? '<span class="quest-badge-claim">✅ READY TO TURN IN</span>'
          : q.status === 'active'
            ? `<span class="pill-badge magic">⚔ IN PROGRESS (${q.progress}/${q.targetCount})</span>`
            : q.status === 'claimed'
              ? '<span class="pill-badge">🏆 TURNED IN</span>'
              : isLocked
                ? '<span class="pill-badge" style="color:#ff9b7a;border-color:#ff9b7a;">🔒 LOCKED</span>'
                : '<span class="quest-badge-avail">📣 AVAILABLE LEAD</span>';

      const spotText = giverLoc
        ? `${giverLoc.npcName} — ${giverLoc.isStreetNpc ? 'Town Street' : (giverLoc.buildingLabel ?? 'Town Square')}, ${giverLoc.townName}`
        : `${q.giverName} (${q.giverTitle})`;

      const floorHint = q.status === 'active' ? this.controller.getQuestTargetFloorHint(q.id) : null;
      const floorHintSuffix = floorHint
        ? ` → <strong>${esc(floorHint.label)}</strong>${floorHint.isCurrentFloor ? ' (Here!)' : ''}`
        : '';
      const nextStepHtml =
        q.status === 'completed'
          ? `<span style="color:#8cf2a7;"><strong>NEXT:</strong> Return to <strong>${esc(spotText)}</strong> to claim your reward!</span>`
          : q.status === 'available'
            ? `<span style="color:#ffd859;"><strong>NEXT:</strong> Speak with <strong>${esc(spotText)}</strong> to accept this contract.</span>`
            : q.status === 'active'
              ? `<span style="color:#9ee8ff;"><strong>NEXT:</strong> ${targetDungeonName ? `Delve <strong>${esc(targetDungeonName)}</strong>${targetDungeonHex ? ` (${targetDungeonHex.q},${targetDungeonHex.r})` : ''}${floorHintSuffix}` : `Explore near ${esc(giverLoc?.townName ?? 'Town')}`} · Progress ${q.progress}/${q.targetCount} · Patron: ${esc(giverLoc?.npcName ?? q.giverName)} (${esc(giverLoc?.townName ?? 'Town')})</span>`
              : `<span style="color:#9db2d1;">Completed for ${esc(spotText)}</span>`;

      const progPct =
        q.status === 'completed' || q.status === 'claimed'
          ? 100
          : Math.min(100, Math.round((q.progress / Math.max(1, q.targetCount)) * 100));
      const progBarHtml =
        q.status === 'active' || q.status === 'completed'
          ? `<div class="quest-prog-bar"><div class="quest-prog-fill ${q.status === 'completed' ? 'ready' : ''}" style="inline-size:${progPct}%;"></div></div>`
          : '';

      const actions: string[] = [];
      if (
        !isLocked &&
        (q.status === 'completed' || q.status === 'available') &&
        giverLoc?.isInCurrentTown &&
        giverLoc.npcId
      ) {
        actions.push(
          `<button type="button" class="btn btn-sm btn-gold" data-action="quest-walk-npc" data-quest-id="${esc(q.id)}" title="Walk straight to ${esc(giverLoc.npcName)}">🚶 Walk to ${esc(giverLoc.npcName)}</button>`
        );
      } else if (!isLocked && ow && (q.status === 'completed' || q.status === 'available') && townHex) {
        const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, townHex.q, townHex.r);
        actions.push(
          dist === 0
            ? `<button type="button" class="btn btn-sm btn-gold" data-action="ow-enter-town">Enter ${esc(giverLoc?.townName ?? 'Town')}</button>`
            : `<button type="button" class="btn btn-sm btn-gold" data-action="ow-march-to" data-q="${townHex.q}" data-r="${townHex.r}">🧭 March (${dist}h)</button>`
        );
      } else if (!isLocked && ow && q.status === 'active' && (targetDungeonHex || townHex)) {
        const dest = targetDungeonHex ?? townHex!;
        const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, dest.q, dest.r);
        actions.push(
          dist === 0
            ? `<button type="button" class="btn btn-sm btn-gold" data-action="${targetDungeonHex ? 'ow-descend' : 'ow-enter-town'}">${targetDungeonHex ? 'Delve Now' : 'Enter Town'}</button>`
            : `<button type="button" class="btn btn-sm" data-action="ow-march-to" data-q="${dest.q}" data-r="${dest.r}">🧭 March (${dist}h)</button>`
        );
      } else if (
        !isLocked &&
        (q.status === 'completed' || q.status === 'available') &&
        giverLoc &&
        !giverLoc.isInCurrentTown
      ) {
        actions.push(
          `<span class="town-row-sub" style="white-space:nowrap;color:#a8bdd9;">In ${esc(giverLoc.townName)}</span>`
        );
      }
      if (q.status === 'active' || q.status === 'completed') {
        actions.push(
          `<button type="button" class="btn btn-sm ${isPinned ? 'active btn-gold' : ''}" data-action="quest-pin" data-quest-id="${esc(q.id)}" title="${isPinned ? 'Unpin quest tracker' : 'Pin this quest to your HUD sidebar'}">${isPinned ? '📌 Tracked' : '📌 Track'}</button>`
        );
      }
      if (isLocked) {
        actions.push(
          `<span class="town-row-sub" style="color:#ff9b7a;white-space:nowrap;">Reach Lv ${reqLv}</span>`
        );
      }

      return `
        <div class="town-row" style="${isLocked ? 'opacity:0.62;background:#111520;' : q.status === 'completed' ? 'border-color:#69e38a;background:#11221a;' : isPinned ? 'border-color:#ffd859;background:#1b1a12;' : ''}">
          <div class="town-row-info" style="min-inline-size:0;">
            <span class="town-row-title">${esc(q.title)} ${lvTag} ${statusBadge}</span>
            <span class="town-row-sub">${nextStepHtml}</span>
            <span class="town-row-sub">${esc(q.description)}</span>
            ${progBarHtml}
            <span class="town-row-sub" style="color:var(--accent-gold)">Reward: ${q.rewardGp} GP · +${q.rewardXpEach} XP each${extraRewardText ? ` · ${esc(extraRewardText)}` : ''}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;flex-shrink:0;">
            ${actions.join('')}
          </div>
        </div>
      `;
    };

    const emptyCopy: Record<'overview' | 'ready' | 'active' | 'leads' | 'done', string> = {
      overview: 'No active or ready quests yet — check the Leads tab or speak to [!] NPCs in town!',
      ready: 'No completed quests waiting to be handed in for this location.',
      active: 'No in-progress quests matching this filter. Check Leads or talk to [!] Quest Givers in town!',
      leads: 'No unlocked quest leads in this location — visit new settlements or level up!',
      done: 'No turned-in quests archived for this location yet.',
    };

    const lockedToggleHtml =
      activeStatus === 'leads' && visibleLocked.length > 0
        ? `
          <div style="margin-top:6px;">
            <button type="button" class="btn btn-sm" data-action="quest-toggle-locked" style="width:100%;">
              ${this.questShowLocked ? '▾ Hide' : '▸ Show'} Higher-Level Locked Leads (${visibleLocked.length} — Highest Hero: Lv ${partyLv})
            </button>
            ${this.questShowLocked ? `<div style="margin-top:6px;display:flex;flex-direction:column;gap:5px;">${visibleLocked.map((q) => renderCard(q, true)).join('')}</div>` : ''}
          </div>
        `
        : '';

    let listHtml = '';
    if (activeStatus === 'overview') {
      const ovReady = filterByLocation(readyAll).sort((a, b) => Number(matchesHere(b)) - Number(matchesHere(a)));
      const ovActive = filterByLocation(activeAll).sort(
        (a, b) =>
          (b.id === pinnedId ? 10 : 0) - (a.id === pinnedId ? 10 : 0) ||
          Number(matchesHere(b)) - Number(matchesHere(a)) ||
          getQuestRecommendedLevel(a) - getQuestRecommendedLevel(b)
      );
      const ovLocalLeads = currentTown
        ? unlockedLeadsAll.filter((q) => q.townId === currentTown.id)
        : [];
      const sections: string[] = [];
      if (ovReady.length > 0) {
        sections.push(
          `<div class="section-title" style="color:#8cf2a7;">✅ Ready to Turn In (${ovReady.length})</div>` +
            ovReady.map((q) => renderCard(q, false)).join('')
        );
      }
      if (ovActive.length > 0) {
        sections.push(
          `<div class="section-title" style="color:#ffd859;">⚔ In Progress (${ovActive.length})</div>` +
            ovActive.map((q) => renderCard(q, false)).join('')
        );
      }
      if (ovLocalLeads.length > 0) {
        sections.push(
          `<div class="section-title" style="color:#f5c542;">📣 Available Leads in ${esc(currentTown!.name)} (${ovLocalLeads.length})</div>` +
            ovLocalLeads.map((q) => renderCard(q, false)).join('')
        );
      }
      listHtml =
        sections.length > 0
          ? sections.join('')
          : `<div class="town-row-sub" style="padding:8px 4px;">${emptyCopy.overview}</div>`;
    } else {
      listHtml =
        visibleList.length > 0
          ? visibleList.map((q) => renderCard(q, false)).join('')
          : `<div class="town-row-sub" style="padding:8px 4px;">${emptyCopy[activeStatus]}</div>`;
    }

    return `
      <div class="town-row-sub" style="margin-bottom:6px;color:#a8c1de;">
        ${isModal ? 'Track active objectives, see your exact next step, and walk or march straight to patrons.' : 'Accept quests from [!] patrons and hand in completed quests to [?] patrons.'}
      </div>
      ${statusTabsHtml}
      <div class="quest-loc-chips">${locChipsHtml}</div>
      <div style="display:flex;flex-direction:column;gap:5px;">
        ${listHtml}
      </div>
      ${lockedToggleHtml}
    `;
  }

  private renderTavernBuilding(stationId: InteriorStationId | null = null): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const tav = town.buildings.tavern;
    const heroCount = this.controller.getLivingHeroes().length;
    const hireCount = this.controller.getLivingHirelings().length;
    const restFee = tav.level >= 2 ? 0 : this.controller.getAvailableTownGp() >= 5 ? 5 : 0;
    const empRep = this.controller.getEmployerReputation();
    const torchWage = this.controller.getEffectiveHirelingCost('torchbearer');
    const porterWage = this.controller.getEffectiveHirelingCost('porter');
    const houndWage = this.controller.getEffectiveHirelingCost('warhound');
    const humanHireDisabled = !empRep.canHire;

    const recruitsHtml = town.tavernRecruits
      .map((rec) => {
        const m = rec.member;
        const a = m.abilities;
        const isNamed = Boolean(m.epithet);
        const orig = getBackstoryDef(m.backstoryId);
        const bond = getDelveBondDef(m.bondId);
        return `
          <div class="town-row" style="${isNamed ? 'border-color:#d4b362;background:#1c1912;' : ''}">
            <div class="town-row-info">
              <span class="town-row-title">${isNamed ? '★ ' : ''}${esc(m.name)}${m.epithet ? ` <span style="color:#ffd859;">${esc(m.epithet)}</span>` : ''} — Lv${m.level} ${getRoleLabel(m)} (HP ${m.maxHp}, AC ${getMemberAc(m)})</span>
              ${
                orig
                  ? `<span class="town-row-sub" style="color:#9ec8f5;">${orig.icon} <strong>${esc(orig.title)}</strong> (${esc(orig.perkSummary)})${bond ? ` · ${bond.icon} Goal: ${esc(bond.title)}` : ''}</span>`
                  : ''
              }
              ${m.bio ? `<span class="town-row-sub" style="color:#e6d7b0;font-style:italic;">${esc(m.bio)}</span>` : ''}
              <span class="town-row-sub">STR ${a.str} INT ${a.int} WIS ${a.wis} CON ${a.con} DEX ${a.dex} CHA ${a.cha}</span>
            </div>
            <button type="button" class="btn btn-sm ${isNamed ? 'btn-gold' : ''}" data-action="recruit-hero" data-candidate-id="${rec.id}" ${heroCount >= 4 ? 'disabled' : ''}>Recruit</button>
          </div>
        `;
      })
      .join('');

    const showBar = !stationId || stationId === 'tavern_bar';
    const showRecruits = !stationId || stationId === 'tavern_recruits';

    const barHtml = showBar
      ? `
      <div class="section-title">Innkeeper’s Bar — Lodging &amp; Recovery</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Rest Overnight &amp; Memorize Spells (1d)</span>
          <span class="town-row-sub">Restores FULL HP, cures poison &amp; disease, refreshes spell slots &amp; brings fresh travelers to the bar.${tav.level >= 2 ? ' (Free lodging at Lv 2+!)' : ''}</span>
        </div>
        <button type="button" class="btn btn-gold btn-sm" data-action="rest-town">${restFee > 0 ? `Rest (${restFee} GP)` : 'Rest (Free)'}</button>
      </div>

      <div class="section-title">Tavern Rumor Mill (1/Day) ${this.controller.hasHeardRumorToday() ? '<span class="pill-badge">HEARD TODAY</span>' : ''}</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Buy a Round &amp; Listen for Dungeon Rumors</span>
          <span class="town-row-sub">Pick up real intelligence on nearby dungeons: secret doors, levers, rivals &amp; weaknesses.</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="buy-rumor" ${this.controller.hasHeardRumorToday() || this.controller.getAvailableTownGp() < 10 ? 'disabled' : ''}>${this.controller.hasHeardRumorToday() ? 'Heard Today' : '10 GP'}</button>
      </div>
      ${
        (town.rumorsHeard?.length ?? 0) > 0
          ? (town.rumorsHeard ?? [])
              .map((r) => `<div class="town-row-sub" style="padding:2px 6px;color:var(--accent-gold)">• ${esc(r)}</div>`)
              .join('')
          : `<div class="town-row-sub" style="padding:2px 6px">No local rumors collected yet.</div>`
      }

      <div class="section-title">Tavern Dice Table — Dragon’s Bones (${this.controller.getDiceHandsLeftToday()}/3 Hands Today)</div>
      <div class="town-row" style="border-color:#b88d3a;background:#1d170f;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:#ffd859;">🎲 Play Dragon’s Bones (15 / 50 / 120 GP)</span>
          <span class="town-row-sub">Classic push-your-luck 2d6 wagering vs. the House — Boxcars pay 3×, Thieves &amp; Halflings get a free Bust Reroll!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="open-dice" ${this.controller.getDiceHandsLeftToday() <= 0 ? 'disabled' : ''}>${this.controller.getDiceHandsLeftToday() <= 0 ? 'Done Today' : 'Roll Bones'}</button>
      </div>

      <div class="section-title">Carousing, Banquets &amp; Tournaments (Limit 1/Day) ${this.controller.hasCarousedToday() ? '<span class="pill-badge">FEASTED TODAY</span>' : ''}</div>
      ${(() => {
        const fest = getCalendarDate(state.world.day).activeFestival;
        const shCarouseBonus = this.controller.getStrongholdBonuses().carouseXpBonus;
        const totalBonusPct = Math.round(((1 + (fest?.carouseXpBonus ?? 0)) * (1 + shCarouseBonus) - 1) * 100);
        const xpTag = totalBonusPct > 0 ? ` (+${totalBonusPct}% Bonus XP!)` : '';
        const maxHeroLv = Math.max(0, ...this.controller.getLivingHeroes().map((h) => h.level));
        const availTownGp = this.controller.getAvailableTownGp();
        const doneToday = this.controller.hasCarousedToday();
        return (['modest', 'grand', 'baronial', 'tournament', 'jubilee'] as CarouseTier[])
          .map((tid) => {
            const cm = CAROUSE_TIERS[tid];
            const cost = fest?.tavernDiscount ? Math.round(cm.baseCostGp * fest.tavernDiscount) : cm.baseCostGp;
            const lockedLv = maxHeroLv < cm.minHeroLevel;
            const disabled = doneToday || lockedLv || availTownGp < cost || heroCount === 0;
            return `
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">${esc(cm.name)} (+${cm.minXpEach.toLocaleString()}–${cm.maxXpEach.toLocaleString()} XP each${xpTag})${cm.minHeroLevel > 1 ? ` <span class="pill-badge">LV ${cm.minHeroLevel}+</span>` : ''}</span>
          <span class="town-row-sub">${esc(cm.summary)}</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="carouse" data-tier="${tid}" ${disabled ? 'disabled' : ''}>${doneToday ? 'Done Today' : lockedLv ? `Lv ${cm.minHeroLevel}+` : `${cost.toLocaleString()} GP`}</button>
      </div>`;
          })
          .join('');
      })()}
      ${this.renderBuildingUpgradeCard(tav)}
    `
      : '';

    const recruitsSectionHtml = showRecruits
      ? `
      <div class="section-title">Adventurer’s Table — Recruit Heroes (${heroCount}/4 in Party)</div>
      ${recruitsHtml || '<div class="town-row-sub">Rest overnight to draw new travelers to town.</div>'}

      <div class="section-title">Hire Retainers (${hireCount}/2 Hirelings)</div>
      <div class="town-row" style="border-color:${empRep.color};background:#121722;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:${empRep.color};">⚖️ Employer Standing: ${esc(empRep.label)}${empRep.unpaidCount > 0 ? ` <span class="pill-badge danger">${empRep.unpaidCount} UNPAID WERGILD</span>` : empRep.tier === 'fair_captain' ? ' <span class="pill-badge">−15% WAGES · +1 MORALE</span>' : ''}</span>
          <span class="town-row-sub">${esc(empRep.summary)}</span>
        </div>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Torchbearer (HP 3, +350 cn · Morale ${Math.max(4, Math.min(12, 7 + empRep.moraleMod))})</span>
          <span class="town-row-sub">Expands dungeon torchlight radius while alive &amp; steady.${humanHireDisabled ? ' <span style="color:#ff7b7b;">Refuses to sign on until Wergild is paid!</span>' : ''}</span>
        </div>
        <button type="button" class="btn btn-sm" data-action="hire-hireling" data-role="torchbearer" ${humanHireDisabled || hireCount >= 2 || this.controller.getAvailableTownGp() < torchWage ? 'disabled' : ''}>${humanHireDisabled ? 'Refused' : `${torchWage} GP`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Porter (HP 4, +800 cn Capacity · Morale ${Math.max(4, Math.min(12, 7 + empRep.moraleMod))})</span>
          <span class="town-row-sub">Huge loot capacity so heavy gold hauls don't slow your party.${humanHireDisabled ? ' <span style="color:#ff7b7b;">Refuses to sign on until Wergild is paid!</span>' : ''}</span>
        </div>
        <button type="button" class="btn btn-sm" data-action="hire-hireling" data-role="porter" ${humanHireDisabled || hireCount >= 2 || this.controller.getAvailableTownGp() < porterWage ? 'disabled' : ''}>${humanHireDisabled ? 'Refused' : `${porterWage} GP`}</button>
      </div>
      <div class="town-row" style="border-color:#7ea8be;background:#131d29;">
        <div class="town-row-info">
          <span class="town-row-title">🐺 Trained Borderland Warhound (HP 9, MV 6, 1d6 Bite!)</span>
          <span class="town-row-sub">Loyal scent-hound — halves Camp Ambush chance &amp; fights fiercely at Morale 10!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="hire-hireling" data-role="warhound" ${hireCount >= 2 || this.controller.getAvailableTownGp() < houndWage ? 'disabled' : ''}>${houndWage} GP</button>
      </div>
      ${state.party
        .filter((m) => m.alive && m.kind === 'hireling')
        .map((ret) => {
          const isHound = ret.hirelingRole === 'warhound';
          const delves = ret.delvesSurvived ?? 0;
          const canPromote = !isHound && delves >= 3 && heroCount < 4;
          const roleName = getRoleLabel(ret);
          const subText = isHound
            ? `Trained Warhound · HP ${ret.hp}/${ret.maxHp} · Morale ${ret.morale ?? 10}`
            : canPromote
              ? 'Veteran Retainer ready! Promote into a full Level 1 Hero (keeps name, Morale & epithet):'
              : delves >= 3
                ? 'Veteran Retainer ready — free a Hero slot (max 4) to promote!'
                : `${roleName} · Survive ${3 - delves} more delve${3 - delves === 1 ? '' : 's'} for Hero Promotion.`;
          return `
            <div class="town-row" style="${canPromote ? 'border-color:#ffd859;background:#221c10;' : 'background:#121926;'}">
              <div class="town-row-info">
                <span class="town-row-title">${isHound ? '🐺' : '🛡️'} ${esc(ret.name)} ${!isHound ? `<span class="pill-badge">${delves}/3 Delves</span>` : '<span class="pill-badge">Warhound</span>'}</span>
                <span class="town-row-sub">${subText}</span>
                ${
                  canPromote
                    ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">
                         <button type="button" class="btn btn-sm btn-gold" data-action="promote-hireling" data-member-id="${ret.id}" data-hero-class="fighter">Fighter</button>
                         <button type="button" class="btn btn-sm btn-gold" data-action="promote-hireling" data-member-id="${ret.id}" data-hero-class="cleric">Cleric</button>
                         <button type="button" class="btn btn-sm btn-gold" data-action="promote-hireling" data-member-id="${ret.id}" data-hero-class="thief">Thief</button>
                         <button type="button" class="btn btn-sm btn-gold" data-action="promote-hireling" data-member-id="${ret.id}" data-hero-class="magic-user">Magic-User</button>
                       </div>`
                    : ''
                }
              </div>
              <button type="button" class="btn btn-sm btn-danger" data-action="dismiss-member" data-member-id="${ret.id}" title="Dismiss ${esc(ret.name)} from the expedition">Dismiss</button>
            </div>`;
        })
        .join('')}
    `
      : '';

    return `
      ${this.renderBuildingHeader(tav)}
      ${barHtml}
      ${recruitsSectionHtml}
    `;
  }

  private renderOutfitterBuilding(stationId: InteriorStationId | null = null): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const outf = town.buildings.outfitter;
    const heroes = this.controller.getLivingHeroes();
    if (!this.selectedOutfitterHeroId || !heroes.some((h) => h.id === this.selectedOutfitterHeroId)) {
      this.selectedOutfitterHeroId = heroes[0]?.id ?? null;
    }
    const targetHero = heroes.find((h) => h.id === this.selectedOutfitterHeroId) ?? null;

    const heroButtons = heroes
      .map(
        (h) =>
          `<button type="button" class="btn btn-sm ${h.id === targetHero?.id ? 'active' : ''}" data-action="pick-gear-hero" data-member-id="${h.id}">${esc(h.name)} (${getRoleShortLabel(h)})</button>`
      )
      .join('');

    let gearRows = '';
    if (targetHero && targetHero.heroClass) {
      const cls = targetHero.heroClass;
      const availGp = this.controller.getAvailableTownGp();
      const weaponRows = Object.values(WEAPONS)
        .filter((w) => w.allowedClasses.includes(cls) && w.costGp >= 2 && w.id !== 'club')
        .map((w) => {
          const equipped =
            targetHero.weaponId === w.id &&
            (targetHero.weaponMagicBonus ?? 0) === 0 &&
            !targetHero.weaponDisplayName;
          const cost = this.controller.getOutfitterPrice(w.costGp);
          const traitNote = w.trait ? ` · ${getItemTraitLabel(w.trait)}` : '';
          const canAfford = availGp >= cost;
          return `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">${w.name} (${w.damageDice}d${w.damageSides}${w.range > 1 ? `, Rng ${w.range}` : ''}, ${w.weightCn} cn)</span>
                <span class="town-row-sub">${equipped ? `Equipped on ${esc(targetHero.name)}` : w.twoHanded ? 'Two-handed' : 'One-handed'}${traitNote}</span>
              </div>
              <div class="outfitter-gear-actions">
                <button type="button" class="btn btn-sm" data-action="buy-gear" data-dest="pack" data-slot="weapon" data-item-id="${w.id}" data-member-id="${targetHero.id}" ${!canAfford ? 'disabled' : ''} title="Buy ${w.name} (${cost} GP) straight into Expedition Pack without changing equipped gear">To Pack</button>
                <button type="button" class="btn btn-sm ${!equipped && canAfford ? 'btn-gold' : ''}" data-action="buy-gear" data-dest="equip" data-slot="weapon" data-item-id="${w.id}" data-member-id="${targetHero.id}" ${equipped || !canAfford ? 'disabled' : ''} title="${equipped ? `${esc(targetHero.name)} already has this equipped` : `Buy & equip on ${esc(targetHero.name)} (old weapon moves safely to Backup / Pack)`}">${equipped ? 'Equipped' : `Equip ${cost}g`}</button>
              </div>
            </div>
          `;
        })
        .join('');

      const armorRows = Object.values(ARMORS)
        .filter((a) => a.allowedClasses.includes(cls) && a.costGp > 0)
        .map((a) => {
          const equipped =
            targetHero.armorId === a.id &&
            (targetHero.armorMagicBonus ?? 0) === 0 &&
            !targetHero.armorDisplayName;
          const cost = this.controller.getOutfitterPrice(a.costGp);
          const canAfford = availGp >= cost;
          return `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">${a.name} (AC ${a.baseAc}, ${a.weightCn} cn)</span>
                <span class="town-row-sub">${equipped ? `Currently worn by ${esc(targetHero.name)}` : 'Classic B/X armor'}</span>
              </div>
              <div class="outfitter-gear-actions">
                <button type="button" class="btn btn-sm" data-action="buy-gear" data-dest="pack" data-slot="armor" data-item-id="${a.id}" data-member-id="${targetHero.id}" ${!canAfford ? 'disabled' : ''} title="Buy ${a.name} (${cost} GP) straight into Expedition Pack without changing worn armor">To Pack</button>
                <button type="button" class="btn btn-sm ${!equipped && canAfford ? 'btn-gold' : ''}" data-action="buy-gear" data-dest="equip" data-slot="armor" data-item-id="${a.id}" data-member-id="${targetHero.id}" ${equipped || !canAfford ? 'disabled' : ''} title="${equipped ? `${esc(targetHero.name)} is already wearing this` : `Buy & wear on ${esc(targetHero.name)} (previous armor moves safely to Pack)`}">${equipped ? 'Worn' : `Equip ${cost}g`}</button>
              </div>
            </div>
          `;
        })
        .join('');

      const shieldCost = this.controller.getOutfitterPrice(10);
      const canAffordShield = availGp >= shieldCost;
      const shieldRow = CLASS_META[cls].canUseShield
        ? `
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Shield (+1 AC, 60 cn)</span>
              <span class="town-row-sub">${targetHero.hasShield ? `Carried by ${esc(targetHero.name)}` : 'Works with one-handed weapons'}</span>
            </div>
            <div class="outfitter-gear-actions">
              <button type="button" class="btn btn-sm" data-action="buy-gear" data-dest="pack" data-slot="shield" data-item-id="shield" data-member-id="${targetHero.id}" ${!canAffordShield ? 'disabled' : ''} title="Buy a spare Shield (${shieldCost} GP) straight into Expedition Pack">To Pack</button>
              <button type="button" class="btn btn-sm ${!targetHero.hasShield && canAffordShield ? 'btn-gold' : ''}" data-action="buy-gear" data-dest="equip" data-slot="shield" data-item-id="shield" data-member-id="${targetHero.id}" ${targetHero.hasShield || !canAffordShield ? 'disabled' : ''} title="${targetHero.hasShield ? `${esc(targetHero.name)} already carries a shield` : `Buy & equip Shield on ${esc(targetHero.name)}`}">${targetHero.hasShield ? 'Carried' : `Equip ${shieldCost}g`}</button>
            </div>
          </div>
        `
        : '';

      gearRows = weaponRows + armorRows + shieldRow;
    }

    const pTorch = this.controller.getOutfitterPrice(1);
    const pOil = this.controller.getOutfitterPrice(2);
    const pHolyWater = this.controller.getEffectivePrice(25);
    const pSpikes = this.controller.getOutfitterPrice(1);
    const pPole = this.controller.getOutfitterPrice(1);
    const pTools = this.controller.getOutfitterPrice(25);
    const pCrowbar = this.controller.getOutfitterPrice(5);
    const pSledgehammer = this.controller.getOutfitterPrice(5);
    const pShovel = this.controller.getOutfitterPrice(4);
    const pRations = this.controller.getOutfitterPrice(2);
    const pEmergencyPotion = this.controller.getEffectivePrice(50);
    const apothLv = town.buildings.apothecary?.level ?? 0;
    const outfLv = outf.level;
    const outfTag =
      outfLv >= 3
        ? ' <span class="pill-badge">LV 3 -25% · +200cn</span>'
        : outfLv === 2
          ? ' <span class="pill-badge">LV 2 -15%</span>'
          : '';
    const priceTag =
      outfTag +
      (this.controller.hasWorldEffect('price_hike')
        ? ' <span class="pill-badge danger">+25% SHORTAGE</span>'
        : this.controller.hasWorldEffect('festival_discount')
          ? ' <span class="pill-badge">-15% FESTIVAL</span>'
          : '');

    const showSupplies = !stationId || stationId === 'outfitter_supplies';
    const showArms = !stationId || stationId === 'outfitter_arms';

    const torchCap = getMaxTorchCapacity(state);
    const torchFull = state.supplies.torches >= torchCap;
    const availSupplyGp = this.controller.getAvailableTownGp();
    const renderSupplyActions = (
      kind: 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water',
      owned: number,
      buyPrice: number,
      isFull = false
    ): string => {
      const p1 = this.controller.getSupplySellPrice(kind, 1);
      const p5 = this.controller.getSupplySellPrice(kind, 5);
      const canSell5 = owned >= 5;
      const canSell1 = owned >= 1;
      const canBuy = !isFull && availSupplyGp >= buyPrice;
      return `
        <div class="supply-action-grid">
          <button type="button" class="btn btn-sm" data-action="sell-supply" data-supply="${kind}" data-qty="5" ${canSell5 ? '' : 'disabled'} title="${canSell5 ? `Sell 5 for +${p5} GP` : 'Need at least 5 to sell in bulk'}">-5 (+${p5}g)</button>
          <button type="button" class="btn btn-sm" data-action="sell-supply" data-supply="${kind}" data-qty="1" ${canSell1 ? '' : 'disabled'} title="${canSell1 ? `Sell 1 for +${p1} GP` : 'None owned to sell'}">Sell (+${p1}g)</button>
          <button type="button" class="btn btn-sm ${canBuy ? 'btn-gold' : ''}" data-action="buy-supply" data-supply="${kind}" ${canBuy ? '' : 'disabled'}>${isFull ? 'Full' : `Buy ${buyPrice}g`}</button>
        </div>
      `;
    };

    const suppliesHtml = showSupplies
      ? `
      <div class="section-title">1980s Delving Supplies${priceTag}</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Torch (Owned: ${state.supplies.torches}/${torchCap}${state.supplies.torches > torchCap ? ' · OVER CAP' : ''})</span>
          <span class="town-row-sub">60 turns of warm light (30 cn · Cap: 2/hero + 4 per Torch-Bearer/Porter).</span>
        </div>
        ${renderSupplyActions('torch', state.supplies.torches, pTorch, torchFull)}
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">4x Iron Rations (Owned: ${state.supplies.rations})</span>
          <span class="town-row-sub">Used for in-dungeon [C] Field Camp (+1d3 HP, keeps Streak!).</span>
        </div>
        ${renderSupplyActions('rations', state.supplies.rations, pRations)}
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Flask of Oil (Owned: ${state.supplies.oilFlasks})</span>
          <span class="town-row-sub">Throw for 1d8 fire + 3 rounds of burning oil flames (10 cn).</span>
        </div>
        ${renderSupplyActions('oil', state.supplies.oilFlasks, pOil)}
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">2x Iron Spikes (Owned: ${state.supplies.ironSpikes})</span>
          <span class="town-row-sub">Jam doors shut to escape monsters or secure a 0% ambush Camp (5 cn each).</span>
        </div>
        ${renderSupplyActions('spikes', state.supplies.ironSpikes, pSpikes)}
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">10-Foot Pole (${state.supplies.hasTenFootPole ? 'Carried' : 'None'})</span>
          <span class="town-row-sub">Probe flagstones ahead for hidden traps &amp; safely spring detected floor traps from 1 tile away (40 cn).</span>
        </div>
        <button type="button" class="btn btn-sm ${!state.supplies.hasTenFootPole && availSupplyGp >= pPole ? 'btn-gold' : ''}" data-action="buy-supply" data-supply="pole" ${state.supplies.hasTenFootPole || availSupplyGp < pPole ? 'disabled' : ''}>${state.supplies.hasTenFootPole ? 'Owned' : `Buy ${pPole}g`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Thieves’ Tools (${state.supplies.hasThievesTools ? 'Carried' : 'None'})</span>
          <span class="town-row-sub">Lockpick &amp; trap kit: +15% Open Locks &amp; Disarm Traps (10 cn; snaps on a 95+ lockpick fumble).</span>
        </div>
        <button type="button" class="btn btn-sm ${!state.supplies.hasThievesTools && availSupplyGp >= pTools ? 'btn-gold' : ''}" data-action="buy-supply" data-supply="thieves_tools" ${state.supplies.hasThievesTools || availSupplyGp < pTools ? 'disabled' : ''}>${state.supplies.hasThievesTools ? 'Owned' : `Buy ${pTools}g`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Iron Crowbar (${state.supplies.hasCrowbar ? 'Carried' : 'None'})</span>
          <span class="town-row-sub">Permanent tool: +4 STR to Pry Doors &amp; Chests, quieter noise &amp; lower fragile loot smash risk (20 cn).</span>
        </div>
        <button type="button" class="btn btn-sm ${!state.supplies.hasCrowbar && availSupplyGp >= pCrowbar ? 'btn-gold' : ''}" data-action="buy-supply" data-supply="crowbar" ${state.supplies.hasCrowbar || availSupplyGp < pCrowbar ? 'disabled' : ''}>${state.supplies.hasCrowbar ? 'Owned' : `Buy ${pCrowbar}g`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Mason’s Sledgehammer (${state.supplies.hasSledgehammer ? 'Carried' : 'None'})</span>
          <span class="town-row-sub">Permanent tool: rapidly breaches Bricked-Up Tomb Walls &amp; breaks Sealed Barrow coverstones (35 cn).</span>
        </div>
        <button type="button" class="btn btn-sm ${!state.supplies.hasSledgehammer && availSupplyGp >= pSledgehammer ? 'btn-gold' : ''}" data-action="buy-supply" data-supply="sledgehammer" ${state.supplies.hasSledgehammer || availSupplyGp < pSledgehammer ? 'disabled' : ''}>${state.supplies.hasSledgehammer ? 'Owned' : `Buy ${pSledgehammer}g`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Iron-Shod Shovel (${state.supplies.hasShovel ? 'Carried' : 'None'})</span>
          <span class="town-row-sub">Permanent tool: excavates earth-Covered Barrow Mounds in half the time with less wandering risk (25 cn).</span>
        </div>
        <button type="button" class="btn btn-sm ${!state.supplies.hasShovel && availSupplyGp >= pShovel ? 'btn-gold' : ''}" data-action="buy-supply" data-supply="shovel" ${state.supplies.hasShovel || availSupplyGp < pShovel ? 'disabled' : ''}>${state.supplies.hasShovel ? 'Owned' : `Buy ${pShovel}g`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Vial of Holy Water (Owned: ${state.supplies.holyWaterVials ?? 0})</span>
          <span class="town-row-sub">Throw in combat vs Undead: 1d8 radiant dmg + 1d4 splash, full dmg vs Wights (10 cn).</span>
        </div>
        ${renderSupplyActions('holy_water', state.supplies.holyWaterVials ?? 0, pHolyWater)}
      </div>
      ${
        apothLv === 0
          ? (() => {
              const healLeft = this.controller.getTownDailyPotionRemaining('potion_heal');
              return `<div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">Imported Healing Potion <span class="pill-badge">${healLeft}/1 today</span></span>
                <span class="town-row-sub">Heals 1d6+1 HP (stored in Pack · 1/day town limit). Build the Apothecary for 35/25 GP brews!</span>
              </div>
              <button type="button" class="btn btn-sm" data-action="buy-supply" data-supply="potion_heal" ${healLeft <= 0 || this.controller.getAvailableTownGp() < pEmergencyPotion ? 'disabled' : ''}>${healLeft <= 0 ? 'Sold Out' : `${pEmergencyPotion} GP`}</button>
            </div>`;
            })()
          : ''
      }
      ${this.renderBuildingUpgradeCard(outf)}
    `
      : '';

    const armsHtml = showArms
      ? `
      <div class="section-title">Mundane Arms &amp; Armor</div>
      <div class="gear-hero-picker">${heroButtons || '<span class="town-row-sub">Recruit a hero in the Tavern first.</span>'}</div>
      ${
        targetHero
          ? `<div class="outfitter-buy-hint">Outfitting <strong>${esc(targetHero.name)}</strong> — <strong>Equip</strong> moves replaced gear safely to Backup or Pack (never lost or auto-sold), or click <strong>To Pack</strong> to buy into inventory.</div>`
          : ''
      }
      ${gearRows}
    `
      : '';

    return `
      ${this.renderBuildingHeader(outf)}
      ${suppliesHtml}
      ${armsHtml}
    `;
  }

  private renderTempleBuilding(stationId: InteriorStationId | null = null): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const chap = town.buildings.temple;
    const idCost = this.controller.getIdentifyCost();
    const blessCost = this.controller.getBlessingCost();
    const allBlessed = this.controller.getLivingParty().length > 0 && this.controller.getLivingParty().every((m) => m.blessedDelve);

    const unidentified = state.pack.filter((i) => !i.identified);
    const sageRows =
      unidentified.length > 0
        ? unidentified
            .map(
              (item) => `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(item.unidentifiedName ?? 'Mysterious Relic')} <span class="pill-badge magic">UNIDENTIFIED</span></span>
                    <span class="town-row-sub">Have the Chapel Sage reveal its true enchantments &amp; appraisal value.</span>
                  </div>
                  <button type="button" class="btn btn-sm" data-action="identify-item" data-item-id="${item.id}" ${this.controller.getAvailableTownGp() < idCost ? 'disabled' : ''}>Identify (${idCost} GP)</button>
                </div>
              `
            )
            .join('')
        : `<div class="town-row-sub">No unidentified magic items in your pack.</div>`;

    const showAltar = !stationId || stationId === 'temple_altar';
    const showSage = !stationId || stationId === 'temple_sage';

    const altarHtml = showAltar
      ? `
      <div class="section-title">High Altar — Sanctuary &amp; Blessings</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Tithe: Blessing of Dawn ${allBlessed ? '<span class="pill-badge">ACTIVE</span>' : ''}</span>
          <span class="town-row-sub">Grants +1 Attack &amp; +1 to all 5 Saving Throws for your entire next delve!</span>
        </div>
        <button type="button" class="btn btn-gold btn-sm" data-action="donate-blessing" ${allBlessed || this.controller.getAvailableTownGp() < blessCost ? 'disabled' : ''}>${allBlessed ? 'Blessed' : blessCost === 0 ? 'FREE (Festival!)' : `Tithe (${blessCost} GP)`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Consecrated Holy Water (Owned: ${state.supplies.holyWaterVials ?? 0})</span>
          <span class="town-row-sub">Throw in combat vs Undead for 1d8 radiant dmg + 1d4 splash (full dmg vs Wights &amp; Malakor!).</span>
        </div>
        ${(() => {
          const hwBase = this.controller.getEffectivePrice(25);
          const hwCost = getCalendarDate(state.world.day).activeFestival?.holySupplyHalfPrice ? Math.max(1, Math.floor(hwBase * 0.5)) : hwBase;
          return `<button type="button" class="btn btn-sm" data-action="buy-supply" data-supply="holy_water" ${this.controller.getAvailableTownGp() < hwCost ? 'disabled' : ''}>${hwCost} GP</button>`;
        })()}
      </div>
      ${(() => {
        const cursedHeroes = this.controller
          .getLivingHeroes()
          .filter((h) => this.controller.isMemberCursed(h));
        const cursedPackItems = state.pack.filter((i) => this.controller.isPackItemCursed(i));
        if (cursedHeroes.length === 0 && cursedPackItems.length === 0) return '';
        const curseCost = this.controller.getRemoveCurseCost();
        return `
          <div class="section-title">Remove Curse (${curseCost} GP)</div>
          ${cursedHeroes
            .map((h) => {
              const curseLabel = h.pitCursed
                ? 'Doom of Palimdybis (-1 ATK/Saves)'
                : h.armorCursed || (h.armorDisplayName && /\bcursed\b/i.test(h.armorDisplayName))
                  ? (h.armorDisplayName ?? 'Cursed Armor')
                  : (h.weaponDisplayName ?? h.backupWeaponDisplayName ?? 'Cursed Gear');
              return `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(h.name)} — ${esc(curseLabel)} <span class="pill-badge danger">CURSED</span></span>
                    <span class="town-row-sub">Purify all dark bindings and abyssal hexes afflicting this hero.</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-gold" data-action="remove-curse" data-member-id="${h.id}" ${this.controller.getAvailableTownGp() < curseCost ? 'disabled' : ''}>Purify (${curseCost} GP)</button>
                </div>
              `;
            })
            .join('')}
          ${cursedPackItems
            .map(
              (item) => `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(item.name)} (in Pack) <span class="pill-badge danger">CURSED</span></span>
                    <span class="town-row-sub">Cleanse the curse from this item so any hero can equip and remove it safely.</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-gold" data-action="remove-pack-curse" data-item-id="${item.id}" ${this.controller.getAvailableTownGp() < curseCost ? 'disabled' : ''}>Purify (${curseCost} GP)</button>
                </div>
              `
            )
            .join('')}
        `;
      })()}
      ${this.renderWergildSection()}
      ${this.renderBuildingUpgradeCard(chap)}
    `
      : '';

    const sageHtml = showSage
      ? `
      <div class="section-title">Chapel Sage’s Lectern — Identify Relics (${idCost} GP)</div>
      ${sageRows}
    `
      : '';

    return `
      ${this.renderBuildingHeader(chap)}
      ${altarHtml}
      ${sageHtml}
    `;
  }

  private renderWatchBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const watch = town.buildings.watch;
    const lv = watch.level;
    const threatPerDay = lv >= 2 ? 4 : lv === 1 ? 6 : 12;
    const ambushPct = lv >= 2 ? 0 : lv === 1 ? 10 : 35;
    const localDungeons = town.connectedDungeonIds
      .map((id) => state.world.dungeons[id])
      .filter(Boolean);
    const patrolledToday = this.controller.hasDispatchedWatchToday();
    const { cost: patrolCost, drop: patrolDrop } = this.controller.getWatchPatrolTerms();

    const dungeonThreatRows = localDungeons
      .map((d) => {
        const tVal = Math.round((d.threat ?? 0) * 10) / 10;
        const badge = d.bossDefeated
          ? '<span class="pill-badge" style="color:var(--accent-green);border-color:var(--accent-green)">PACIFIED</span>'
          : `<span class="pill-badge ${tVal >= 60 ? 'danger' : ''}">THREAT ${tVal}%</span>`;
        const canPatrol =
          lv >= 1 &&
          !d.bossDefeated &&
          tVal > 0 &&
          !patrolledToday &&
          this.controller.getAvailableTownGp() >= patrolCost;
        const patrolBtn =
          lv >= 1 && !d.bossDefeated
            ? `<button type="button" class="btn btn-sm btn-gold" data-action="watch-patrol" data-dungeon-id="${d.id}" ${!canPatrol ? 'disabled' : ''}>${patrolledToday ? 'Patrolled Today' : tVal <= 0 ? 'Calm (0%)' : `Patrol (-${patrolDrop}% · ${patrolCost} GP)`}</button>`
            : '';
        return `
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">${esc(d.name)} ${badge}</span>
              <span class="town-row-sub">${d.bossDefeated ? 'Boss slain — Threat halted permanently.' : `Growing +${threatPerDay}%/day · Kills (-0.1%) & Floor Clears (-5%) push Threat back.`}</span>
            </div>
            ${patrolBtn}
          </div>
        `;
      })
      .join('');

    return `
      ${this.renderBuildingHeader(watch)}
      <div class="section-title">Borderland Garrison Status</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Regional Threat Growth: +${threatPerDay}% / day</span>
          <span class="town-row-sub">${lv === 0 ? 'Unprotected frontier (+12%/day). Build Town Watch to cut Threat growth in half!' : lv === 1 ? 'Palisade patrols cut daily Threat growth by 50% (+6%/day).' : 'Fortified stone watchtower cuts daily Threat growth by 65% (+4%/day)!'}</span>
        </div>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Roadside Ambush Risk: ${ambushPct}%</span>
          <span class="town-row-sub">${lv >= 2 ? 'Mounted watchmen keep the borderland roads completely safe!' : 'When Regional Threat triggers Roadside Raiders, patrols reduce ambush risk.'}</span>
        </div>
      </div>
      <div class="section-title">Watched Dungeons Near ${esc(town.name)}</div>
      ${dungeonThreatRows}
      ${this.renderBuildingUpgradeCard(watch)}
    `;
  }

  private renderApothecaryBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const apoth = town.buildings.apothecary;
    const lv = apoth.level;
    const pPotion = this.controller.getEffectivePrice(this.controller.getPotionBasePrice('potion_heal'));
    const pAntidote = this.controller.getEffectivePrice(this.controller.getPotionBasePrice('antidote'));
    const healLeft = this.controller.getTownDailyPotionRemaining('potion_heal');
    const antiLeft = this.controller.getTownDailyPotionRemaining('antidote');

    const shopHtml =
      lv > 0
        ? `
          <div class="section-title">Apothecary Brews (Lv ${lv} Discounts · 1/Day Stock)</div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Potion of Healing <span class="pill-badge">${healLeft}/1 today</span></span>
              <span class="town-row-sub">Heals 1d6+1 HP &amp; clears paralysis (stored in Pack · restocks each morning).</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-action="buy-supply" data-supply="potion_heal" ${healLeft <= 0 || this.controller.getAvailableTownGp() < pPotion ? 'disabled' : ''}>${healLeft <= 0 ? 'Sold Out' : `${pPotion} GP`}</button>
          </div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Antidote Elixir <span class="pill-badge">${antiLeft}/1 today</span></span>
              <span class="town-row-sub">Cures Crypt Spider &amp; Dart Poison + heals 1d4 HP (stored in Pack · restocks each morning).</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-action="buy-supply" data-supply="antidote" ${antiLeft <= 0 || this.controller.getAvailableTownGp() < pAntidote ? 'disabled' : ''}>${antiLeft <= 0 ? 'Sold Out' : `${pAntidote} GP`}</button>
          </div>
          <div class="section-title" style="color:#b8f0ff;">🧪 Monster-Trophy Alchemy</div>
          ${TROPHY_RECIPES.filter((r) => r.station === 'apothecary')
            .map((r) => {
              const have = this.controller.countPackTrophy(r.trophyId);
              const cost = this.controller.getEffectivePrice(r.baseGp);
              const canCraft = lv >= r.minLevel && have >= r.trophyCount && this.controller.getAvailableTownGp() >= cost;
              return `
                <div class="town-row" style="${have >= r.trophyCount ? 'border-color:#69d8b5;background:#112224;' : ''}">
                  <div class="town-row-info">
                    <span class="town-row-title">${r.icon} ${esc(r.title)} <span class="pill-badge">${have}/${r.trophyCount} ${esc(r.trophyLabel)}</span></span>
                    <span class="town-row-sub">${esc(r.desc)}</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-gold" data-action="craft-trophy" data-recipe-id="${r.id}" ${canCraft ? '' : 'disabled'}>${lv < r.minLevel ? `Lv ${r.minLevel}` : `${cost} GP`}</button>
                </div>`;
            })
            .join('')}
        `
        : `
          <div class="section-title">Unbuilt Herb Plot</div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">No Alchemist Yet</span>
              <span class="town-row-sub">Construct the Apothecary to brew discounted Healing Potions (35 &rarr; 25 GP) and Antidote Elixirs (25 &rarr; 15 GP)!</span>
            </div>
          </div>
        `;

    return `
      ${this.renderBuildingHeader(apoth)}
      ${shopHtml}
      ${this.renderBuildingUpgradeCard(apoth)}
    `;
  }

  private renderEmporiumBuilding(stationId: InteriorStationId | null = null): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const emp = town.buildings.emporium;
    const empLv = emp.level;
    const heroes = this.controller.getLivingHeroes();
    const arcaneCasters = heroes.filter((h) => isArcaneCaster(h));
    if (!arcaneCasters.some((c) => c.id === this.selectedScribeCasterId)) {
      this.selectedScribeCasterId = arcaneCasters[0]?.id ?? null;
    }
    const activeCaster = arcaneCasters.find((c) => c.id === this.selectedScribeCasterId) ?? arcaneCasters[0];

    let bodyHtml = '';
    if (empLv < 1) {
      bodyHtml = `
        <div class="section-title">Unbuilt Arcane Plot</div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">No Arcane Emporium Here Yet</span>
            <span class="town-row-sub">Construct this building to unlock 1-click Scroll Scribing for Magic-Users &amp; Elves plus 1 unique rare magic curio per Emporium level (Lv 1–3)!</span>
          </div>
        </div>
      `;
    } else {
      const stockSlots = (town.emporiumStock ?? []).filter((s) => s.tier <= empLv);
      const curioRows = stockSlots
        .map((slot) => {
          const tpl = getActiveNamedItems()[slot.itemId];
          if (!tpl) return '';
          const cost = this.controller.getEffectivePrice(tpl.valueGp);
          let allowText = 'Any Hero';
          if (tpl.category === 'weapon' && WEAPONS[tpl.baseTemplateId]) {
            allowText = WEAPONS[tpl.baseTemplateId].allowedClasses
              .map((c) => CLASS_META[c].shortLabel)
              .join('/');
          } else if (tpl.category === 'armor' && ARMORS[tpl.baseTemplateId]) {
            allowText = ARMORS[tpl.baseTemplateId].allowedClasses
              .map((c) => CLASS_META[c].shortLabel)
              .join('/');
          } else if (tpl.category === 'shield') {
            allowText = 'Shield Users';
          }
          const actionBtn = slot.sold
            ? '<span class="pill-badge">SOLD OUT</span>'
            : `<button type="button" class="btn btn-sm btn-gold" data-action="buy-emporium-curio" data-tier="${slot.tier}" ${this.controller.getAvailableTownGp() < cost ? 'disabled' : ''}>${cost.toLocaleString()} GP</button>`;
          return `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">${esc(tpl.name)} <span class="pill-badge magic">LV ${slot.tier} RELIC</span></span>
                <span class="town-row-sub">One-of-a-kind vault stock · ${tpl.category.toUpperCase()} · ${allowText}</span>
              </div>
              ${actionBtn}
            </div>
          `;
        })
        .join('');

      let scribeSectionHtml = '';
      if (!activeCaster) {
        scribeSectionHtml = `
          <div class="section-title">Scroll Scriptorium</div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">No Arcane Caster in Party</span>
              <span class="town-row-sub">Recruit a Magic-User or Elf in the Tavern to scribe spells from their spellbook.</span>
            </div>
          </div>
        `;
      } else {
        const caseCap = getScrollCaseCapacity(activeCaster);
        const caseCount = activeCaster.scrolls.length;
        const caseFull = caseCount >= caseCap;
        const casterPicker = arcaneCasters
          .map((c) => {
            const cap = getScrollCaseCapacity(c);
            return `<button type="button" class="btn btn-sm ${c.id === activeCaster.id ? 'active' : ''}" data-action="pick-scribe-caster" data-member-id="${c.id}">${esc(c.name)} (${c.scrolls.length}/${cap})</button>`;
          })
          .join('');
        const maxScribeCircle = getMaxCastableSpellLevel(activeCaster);
        const knownArcane = activeCaster.spellbook.filter((sp) => ARCANE_SPELLS.includes(sp));
        const scribeRows = knownArcane
          .map((spId) => {
            const sp = SPELLS[spId];
            const cost = this.controller.getScrollScribeCost(spId);
            const ownedCount = activeCaster.scrolls.filter((s) => s === spId).length;
            const circleLocked = sp.level > maxScribeCircle;
            const reqLv = getRequiredHeroLevelForSpell(activeCaster.heroClass, sp.level);
            return `
              <div class="town-row">
                <div class="town-row-info">
                  <span class="town-row-title">Scroll of ${esc(sp.name)} <span class="pill-badge magic">L${sp.level}</span> ${ownedCount > 0 ? `<span class="pill-badge magic">×${ownedCount} IN CASE</span>` : ''}</span>
                  <span class="town-row-sub">${esc(sp.description)} ${circleLocked ? `(Requires Hero Lv ${reqLv} to scribe Circle ${sp.level} copies)` : '(Includes vellum &amp; arcane inks)'}</span>
                </div>
                <button type="button" class="btn btn-sm ${circleLocked ? '' : 'btn-gold'}" data-action="scribe-scroll" data-member-id="${activeCaster.id}" data-spell="${spId}" ${circleLocked || caseFull || this.controller.getAvailableTownGp() < cost ? 'disabled' : ''}>${circleLocked ? `Hero Lv ${reqLv}+` : caseFull ? 'Case Full' : `Scribe (${cost} GP)`}</button>
              </div>
            `;
          })
          .join('');

        scribeSectionHtml = `
          <div class="section-title">Scroll Scriptorium <span class="pill-badge magic">CASE ${caseCount}/${caseCap}</span></div>
          <div class="gear-hero-picker">${casterPicker}</div>
          ${scribeRows}
        `;
      }

      const showCurios = !stationId || stationId === 'emporium_curios';
      const showScribe = !stationId || stationId === 'emporium_scribe';
      bodyHtml = `
        ${showCurios ? `<div class="section-title">Rare Curio Vault (1 Unique Relic per Level)</div>${curioRows}` : ''}
        ${showScribe ? scribeSectionHtml : ''}
      `;
    }

    return `
      ${this.renderBuildingHeader(emp)}
      ${bodyHtml}
      ${!stationId || stationId === 'emporium_curios' ? this.renderBuildingUpgradeCard(emp) : ''}
    `;
  }

  private renderBankBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const bank = town.buildings.bank;
    const bankedGp = state.bankedGp ?? 0;
    const enc = computePartyEncumbrance(state);

    const bankAuxParts = [
      enc.discCapacityCn > 0 ? `Floating Disc ${enc.discStoredCn.toLocaleString()}/${enc.discCapacityCn.toLocaleString()} cn` : '',
      enc.muleCapacityCn > 0 ? `Pack Mule ${enc.muleStoredCn.toLocaleString()}/${enc.muleCapacityCn.toLocaleString()} cn` : '',
      enc.bagCapacityCn > 0 ? `Bag of Holding ${enc.bagStoredCn.toLocaleString()}/${enc.bagCapacityCn.toLocaleString()} cn` : '',
    ].filter(Boolean);

    return `
      ${this.renderBuildingHeader(bank)}
      <div class="section-title">Party Weight Breakdown (${enc.loadCn}/${enc.capacityCn} cn — ${enc.tier.toUpperCase()})</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Equipped ${enc.equippedCn} cn · Pack ${enc.packCn} cn · Supplies ${enc.suppliesCn} cn · Purse Coins ${enc.goldCn} cn</span>
          ${bankAuxParts.length > 0 ? `<span class="town-row-sub" style="color:#7ef5a8;">Offloaded (${enc.auxStoredCn.toLocaleString()}/${enc.auxCapacityCn.toLocaleString()} cn): ${bankAuxParts.join(' · ')}</span>` : ''}
          <span class="town-row-sub">Unbanked coins weigh 1 cn per GP! Deposit coins below (0 cn) — town shops draw from your Bank seamlessly. Buy a House in town to store spare gear at 0 cn!</span>
        </div>
      </div>

      <div class="section-title">Gold Strongbox (Banked: ${bankedGp.toLocaleString()} GP · Purse: ${state.treasuryGp.toLocaleString()} GP)</div>
      <div class="town-row" style="flex-direction:column;align-items:stretch;">
        <div class="town-row-sub">${bank.level >= 2 ? 'Lv 2 Guild Vault active: Banked gold is safe from road raiders & earns +2% interest every 5 days!' : 'Banked gold weighs 0 cn and is safe from Roadside Raiders during travel. Upgrade to Lv 2 for +2% interest every 5 days!'}</div>
        <div class="gear-hero-picker" style="margin-top:4px;">
          <button type="button" class="btn btn-sm btn-gold" data-action="bank-deposit-gp" data-amount="100" ${state.treasuryGp < 100 ? 'disabled' : ''}>Deposit 100</button>
          <button type="button" class="btn btn-sm btn-gold" data-action="bank-deposit-gp" data-amount="500" ${state.treasuryGp < 500 ? 'disabled' : ''}>Deposit 500</button>
          <button type="button" class="btn btn-sm btn-gold" data-action="bank-deposit-gp" data-amount="all" ${state.treasuryGp <= 0 ? 'disabled' : ''}>Deposit All</button>
        </div>
        <div class="gear-hero-picker" style="margin-top:4px;">
          <button type="button" class="btn btn-sm" data-action="bank-withdraw-gp" data-amount="100" ${bankedGp < 100 ? 'disabled' : ''}>Withdraw 100</button>
          <button type="button" class="btn btn-sm" data-action="bank-withdraw-gp" data-amount="500" ${bankedGp < 500 ? 'disabled' : ''}>Withdraw 500</button>
          <button type="button" class="btn btn-sm" data-action="bank-withdraw-gp" data-amount="all" ${bankedGp <= 0 ? 'disabled' : ''}>Withdraw All</button>
        </div>
      </div>
      ${this.renderBuildingUpgradeCard(bank)}
    `;
  }

  private renderHouseBuilding(stationId: InteriorStationId | null = null): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const house = town.buildings.house;
    const lv = house.level;
    const enc = computePartyEncumbrance(state);

    if (lv < 1) {
      return `
        ${this.renderBuildingHeader(house)}
        <div class="section-title">Estate Deed For Sale in ${esc(town.name)}</div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Lv 1 — Adventurer’s Cottage</span>
            <span class="town-row-sub">Local Armory Chest (store spare weapons, armor &amp; relics at 0 cn) + Free Rest at Home.</span>
          </div>
        </div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Lv 2 — Stone Guildhouse</span>
            <span class="town-row-sub">Adds Reserve Hero Bench (park up to 4 off-duty heroes here &amp; swap classes without dismissing!).</span>
          </div>
        </div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Lv 3 — Borderlands Manor</span>
            <span class="town-row-sub">8 Reserve Hero slots, Boss Trophy Hall &amp; Steward’s Pantry (+2 Torches &amp; +2 Rations on rest).</span>
          </div>
        </div>
        ${this.renderBuildingUpgradeCard(house)}
      `;
    }

    const stash = town.houseStash ?? [];
    const roster = town.houseRoster ?? [];
    const rosterCap = this.controller.getHouseRosterCapacity(lv);
    const activeHeroes = this.controller.getLivingHeroes();

    const groupedHousePack = groupIdenticalConsumables(state.pack);
    const packRows =
      groupedHousePack.length > 0
        ? groupedHousePack
            .map((grp) => {
              const item = grp.rep;
              const name = item.identified ? item.name : `${item.unidentifiedName ?? 'Mysterious Relic'} (?)`;
              const qtyBadge = grp.count > 1 ? ` <span class="pill-badge">×${grp.count}</span>` : '';
              const wtStr = grp.count > 1 ? `${grp.totalWeightCn} cn (${item.weightCn} ea)` : `${item.weightCn} cn`;
              return `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(name)}${qtyBadge}</span>
                    <span class="town-row-sub">${item.category.toUpperCase()} · ${wtStr}</span>
                  </div>
                  <div class="order-btns">
                    <button type="button" class="btn btn-sm btn-gold" data-action="house-stash-item" data-item-id="${item.id}">Stash (-${item.weightCn} cn)</button>
                    ${grp.count > 1 ? `<button type="button" class="btn btn-sm" data-action="house-stash-batch" data-item-ids="${esc(grp.idsAttr)}">All (${grp.count})</button>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="town-row-sub">Your Pack is empty — traveling light!</div>';

    const groupedHouseStash = groupIdenticalConsumables(stash);
    const stashRows =
      groupedHouseStash.length > 0
        ? groupedHouseStash
            .map((grp) => {
              const item = grp.rep;
              const name = item.identified ? item.name : `${item.unidentifiedName ?? 'Mysterious Relic'} (?)`;
              const qtyBadge = grp.count > 1 ? ` <span class="pill-badge">×${grp.count}</span>` : '';
              return `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(name)}${qtyBadge} <span class="pill-badge">0 cn</span></span>
                    <span class="town-row-sub">${item.category.toUpperCase()} · Stored in ${esc(town.name)} (${item.weightCn} cn ea when carried)</span>
                  </div>
                  <div class="order-btns">
                    <button type="button" class="btn btn-sm" data-action="house-withdraw-item" data-item-id="${item.id}">Take</button>
                    ${grp.count > 1 ? `<button type="button" class="btn btn-sm btn-gold" data-action="house-withdraw-batch" data-item-ids="${esc(grp.idsAttr)}">Take All (${grp.count})</button>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')
        : `<div class="town-row-sub">No items stashed in ${esc(town.name)} yet.</div>`;

    let benchHtml = '';
    if (rosterCap > 0) {
      const benchActiveRows = activeHeroes
        .map(
          (h) => `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">${esc(h.name)} — Lv${h.level} ${getRoleLabel(h)} (HP ${h.hp}/${h.maxHp})</span>
                <span class="town-row-sub">Active party member · Park off-duty to free a slot</span>
              </div>
              <button type="button" class="btn btn-sm" data-action="house-bench-hero" data-member-id="${h.id}" ${roster.length >= rosterCap ? 'disabled' : ''}>Bench</button>
            </div>
          `
        )
        .join('');

      const benchReserveRows =
        roster.length > 0
          ? roster
              .map(
                (h) => `
                  <div class="town-row">
                    <div class="town-row-info">
                      <span class="town-row-title">${esc(h.name)} — Lv${h.level} ${getRoleLabel(h)} <span class="pill-badge">RESERVE</span></span>
                      <span class="town-row-sub">HP ${h.hp}/${h.maxHp} · AC ${getMemberAc(h)} · Resting in ${esc(town.name)}</span>
                    </div>
                    <button type="button" class="btn btn-sm btn-gold" data-action="house-recall-hero" data-member-id="${h.id}" ${activeHeroes.length >= 4 ? 'disabled' : ''}>Recall</button>
                  </div>
                `
              )
              .join('')
          : '<div class="town-row-sub">No off-duty heroes parked here yet.</div>';

      benchHtml = `
        <div class="section-title">Reserve Hero Bench (${roster.length}/${rosterCap} Parked in ${esc(town.name)})</div>
        ${benchReserveRows}
        ${activeHeroes.length > 0 ? `<div class="section-title">Park Active Hero at Home</div>${benchActiveRows}` : ''}
      `;
    }

    let trophyHtml = '';
    if (lv >= 3) {
      const trophyMap: Record<string, { title: string; sub: string }> = {
        crypt_of_oakhaven: { title: 'Gruk’s Iron-Studded Greatclub', sub: 'Trophy of Crypt of Oakhaven — Ogre Chieftain Slain' },
        ravine_of_chaos: { title: 'Vex’s Scarlet War-Banner', sub: 'Trophy of Ravine of Chaos — Ravine Chieftain Slain' },
        sunken_barrow: { title: 'Krell’s Tarnished Barrow Crown', sub: 'Trophy of Sunken Barrow Ruins — Barrow Wight Banished' },
      };
      const trophies = Object.values(state.world.dungeons)
        .filter((d) => d.bossDefeated)
        .map((d) => {
          const t = trophyMap[d.id] ?? { title: `Trophy of ${d.name}`, sub: 'Dungeon Boss Vanquished' };
          return `
            <div class="town-row" style="border-color:var(--accent-gold);background:#242014">
              <div class="town-row-info">
                <span class="town-row-title" style="color:var(--accent-gold)">&#9733; ${esc(t.title)}</span>
                <span class="town-row-sub">${esc(t.sub)}</span>
              </div>
            </div>
          `;
        })
        .join('');

      trophyHtml = `
        <div class="section-title">Manor Trophy Hall</div>
        ${trophies || '<div class="town-row-sub">Defeat Borderlands dungeon bosses to mount their trophies in your Manor hall!</div>'}
      `;
    }

    const homeLabel = lv >= 3 ? 'Borderlands Manor' : lv === 2 ? 'Stone Guildhouse' : 'Adventurer’s Cottage';

    const showRest = !stationId || stationId === 'house_rest';
    const showStash = !stationId || stationId === 'house_stash';
    const showRoster = !stationId || stationId === 'house_roster';

    return `
      ${this.renderBuildingHeader(house)}
      ${
        showRest
          ? `
      <div class="section-title">${homeLabel} — Hearth &amp; Rest</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Rest Overnight at Home (Free · 1d)</span>
          <span class="town-row-sub">${lv >= 3 ? 'Restores FULL HP for party & reserve heroes, refreshes spells, and Steward’s Pantry adds +2 Torches & +2 Rations!' : 'Restores FULL HP for active & reserve heroes, cures poison & disease, restores spell slots & refreshes recruits.'}</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="rest-home">Rest Free</button>
      </div>
      ${trophyHtml}
      ${this.renderBuildingUpgradeCard(house)}
      `
          : ''
      }
      ${
        showStash
          ? `
      <div class="section-title">Stash Pack (${state.pack.length} Carried · ${enc.packCn} cn) ${state.pack.length > 0 ? `<button type="button" class="btn btn-sm" style="float:right;margin-top:-3px" data-action="house-stash-all">Stash All</button>` : ''}</div>
      ${packRows}
      <div class="section-title">${esc(town.name)} Armory Chest (${stash.length} Stored · 0 cn)</div>
      ${stashRows}
      `
          : ''
      }
      ${
        showRoster
          ? benchHtml ||
            `<div class="section-title">Reserve Hero Bench</div><div class="town-row-sub">Upgrade your Estate to Level 2 (Stone Guildhouse) at the Hearth &amp; Rest station to unlock off-duty Reserve Heroes!</div>`
          : ''
      }
    `;
  }

  private renderArtisanWorkshopBuilding(artisan: ArtisanId): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const workshop = town.buildings[artisan];
    const currDay = state.world.day;

    if (workshop.level === 0) {
      return `
        ${this.renderBuildingHeader(workshop)}
        ${this.renderBuildingUpgradeCard(workshop)}
      `;
    }

    const busyJob = this.controller.getActiveArtisanProject(artisan);
    const titleLabel =
      artisan === 'carpenter'
        ? 'Timber Commissions (New Builds Lv 0→1 & Wood Expansions Lv 1→2)'
        : 'Masonry Commissions (Stone Conversions Lv 2→3 & Stone Fortifications)';

    let busyHtml = '';
    if (busyJob && busyJob.construction) {
      const proj = busyJob.construction;
      const daysLeft = Math.max(1, proj.completeDay - currDay);
      const elapsed = Math.max(0, Math.min(proj.totalDays, currDay - proj.startedDay));
      const pct = Math.max(12, Math.round((elapsed / Math.max(1, proj.totalDays)) * 100));
      busyHtml = `
        <div class="section-title">Busy On Site (1 Project Limit)</div>
        <div class="town-row" style="border-color:#d99a2b;background:#262014">
          <div class="town-row-info">
            <span class="town-row-title">${esc(busyJob.name)} &rarr; Lv ${proj.targetLevel} <span class="pill-badge build">${daysLeft}d LEFT</span></span>
            <span class="town-row-sub">The ${artisan === 'carpenter' ? 'Master Carpenter' : 'Master Stone Mason'} cannot start another commission until this project finishes on Day ${proj.completeDay}.</span>
            <div class="build-progress-wrap">
              <div class="build-progress-track"><div class="build-progress-fill" style="width:${pct}%"></div></div>
              <span class="town-row-sub" style="color:#ffd37a">Day ${currDay} / ${proj.completeDay}</span>
            </div>
          </div>
        </div>
      `;
    }

    const commissions = this.controller.getArtisanCommissionList(artisan);
    const availableGp = this.controller.getAvailableTownGp();
    const rowsHtml =
      commissions.length > 0
        ? commissions
            .map((b) => {
              const isNew = b.level === 0;
              const cost = isNew ? (b.buildCost ?? 0) : (b.upgradeCosts?.[b.level - 1] ?? 0);
              const days = this.controller.getBuildingProjectDays(b);
              const note = isNew ? b.description : (b.upgradeNotes?.[b.level - 1] ?? b.description);
              const isThisBusy = Boolean(b.construction);
              const stoneTag =
                artisan === 'mason' && !isNew
                  ? '<span class="pill-badge magic">CONVERTS TO STONE</span>'
                  : isNew
                    ? '<span class="pill-badge">NEW BUILD</span>'
                    : '<span class="pill-badge">TIMBER LV 2</span>';
              const disabled = Boolean(busyJob) || isThisBusy || availableGp < cost;
              return `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">${esc(b.name)} &rarr; Lv ${b.level + 1} ${stoneTag}</span>
                    <span class="town-row-sub" style="color:var(--accent-cyan)">${esc(note)}</span>
                    <span class="town-row-sub">Duration: ${days} day${days === 1 ? '' : 's'} (paid upfront)</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-gold" data-action="commission-building" data-artisan="${artisan}" data-building-id="${b.id}" ${disabled ? 'disabled' : ''}>${isThisBusy ? 'In Progress' : busyJob ? 'Busy' : `${cost} GP · ${days}d`}</button>
                </div>
              `;
            })
            .join('')
        : `<div class="town-row"><div class="town-row-info"><span class="town-row-title">All ${artisan === 'carpenter' ? 'timber' : 'stone masonry'} commissions completed!</span><span class="town-row-sub">${artisan === 'carpenter' ? 'Visit the Stone Mason’s Yard for Lv 3 stone conversions and fortifications.' : `${esc(town.name)} now stands in full dressed stone!`}</span></div></div>`;

    return `
      ${this.renderBuildingHeader(workshop)}
      ${busyHtml}
      <div class="section-title">${titleLabel}</div>
      ${rowsHtml}
    `;
  }

  private renderBlacksmithBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const smith = town.buildings.blacksmith;
    if (!smith || smith.level < 1) {
      return `
        ${this.renderBuildingHeader(smith)}
        ${this.renderBuildingUpgradeCard(smith)}
      `;
    }

    const heroes = this.controller.getLivingHeroes();
    if (!this.selectedOutfitterHeroId || !heroes.some((h) => h.id === this.selectedOutfitterHeroId)) {
      this.selectedOutfitterHeroId = heroes[0]?.id ?? null;
    }
    const targetHero = heroes.find((h) => h.id === this.selectedOutfitterHeroId) ?? null;
    const heroButtons = heroes
      .map(
        (h) =>
          `<button type="button" class="btn btn-sm ${h.id === targetHero?.id ? 'active' : ''}" data-action="pick-gear-hero" data-member-id="${h.id}">${esc(h.name)} (${getRoleShortLabel(h)})</button>`
      )
      .join('');

    const prices = this.controller.getBlacksmithPrices();
    const availGp = this.controller.getAvailableTownGp();
    let servicesHtml = '<div class="town-row-sub">No living heroes to outfit.</div>';

    if (targetHero && targetHero.heroClass) {
      const canShield = CLASS_META[targetHero.heroClass].canUseShield;
      const isDischargedShield = Boolean(
        targetHero.hasShield && targetHero.shieldDisplayName?.includes('(Discharged)')
      );
      const shieldNeedsForge = canShield && !targetHero.hasShield;
      const w = getMemberWeapon(targetHero);
      const canSilver = w.range <= 1 && targetHero.weaponTrait !== 'silvered' && (targetHero.weaponMagicBonus ?? 0) <= 0;
      const canMwWeapon = (targetHero.weaponMagicBonus ?? 0) < 1;
      const canMwArmor = targetHero.armorId !== 'none' && (targetHero.armorMagicBonus ?? 0) < 1;
      const armorName = ARMORS[targetHero.armorId]?.name ?? 'Unarmored';

      const shieldRow = canShield
        ? isDischargedShield
          ? `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">Re-Temper Magic Shield &rarr; +1</span>
                <span class="town-row-sub">${smith.level >= 2 ? `Restore ${esc(targetHero.shieldDisplayName ?? 'Shield')} after splinters` : 'Requires Blacksmith Lv 2 (Master Armorer)'}</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="blacksmith-service" data-service="repair_shield" data-member-id="${targetHero.id}" ${smith.level < 2 || availGp < prices.shieldRestore ? 'disabled' : ''}>${smith.level < 2 ? 'Lv 2' : `${prices.shieldRestore} GP`}</button>
            </div>
          `
          : `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">Forge Replacement Shield (+1 AC)</span>
                <span class="town-row-sub">${shieldNeedsForge ? 'Quick smithy replacement for shattered shields' : `Current shield intact (${esc(targetHero.shieldDisplayName ?? 'Shield')})`}</span>
              </div>
              <button type="button" class="btn btn-sm" data-action="blacksmith-service" data-service="repair_shield" data-member-id="${targetHero.id}" ${!shieldNeedsForge || availGp < prices.shieldForge ? 'disabled' : ''}>${shieldNeedsForge ? `${prices.shieldForge} GP` : 'Intact'}</button>
            </div>
          `
        : '';

      servicesHtml = `
        ${shieldRow}
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Silver-Plate ${esc(targetHero.weaponDisplayName ?? w.name)}</span>
            <span class="town-row-sub">${
              canSilver
                ? 'Coats blade in pure silver — harms werewolves & silver-vulnerable foes'
                : w.range > 1
                  ? 'Melee weapons only'
                  : 'Already silvered or enchanted'
            }</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="blacksmith-service" data-service="silver_plate" data-member-id="${targetHero.id}" ${!canSilver || availGp < prices.silverPlate ? 'disabled' : ''}>${canSilver ? `${prices.silverPlate} GP` : 'Ready'}</button>
        </div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Temper Masterwork ${esc(w.name)} (+1)</span>
            <span class="town-row-sub">${
              smith.level < 2
                ? 'Requires Blacksmith Lv 2 (Master Armorer)'
                : canMwWeapon
                  ? 'Reforges mundane weapon into permanent +1 hit & damage'
                  : `Already enchanted (+${targetHero.weaponMagicBonus})`
            }</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="blacksmith-service" data-service="masterwork_weapon" data-member-id="${targetHero.id}" ${smith.level < 2 || !canMwWeapon || availGp < prices.masterworkWeapon ? 'disabled' : ''}>${smith.level < 2 ? 'Lv 2' : canMwWeapon ? `${prices.masterworkWeapon} GP` : 'Done'}</button>
        </div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">Fit Masterwork ${esc(armorName)} (+1 AC)</span>
            <span class="town-row-sub">${
              smith.level < 3
                ? 'Requires Blacksmith Lv 3 (Grand Runeforge · Stone Mason)'
                : targetHero.armorId === 'none'
                  ? 'Equip armor at the Outfitter first'
                  : canMwArmor
                    ? 'Articulated masterwork plates granting permanent +1 AC'
                    : `Already enchanted (+${targetHero.armorMagicBonus})`
            }</span>
          </div>
          <button type="button" class="btn btn-sm btn-gold" data-action="blacksmith-service" data-service="masterwork_armor" data-member-id="${targetHero.id}" ${smith.level < 3 || !canMwArmor || availGp < prices.masterworkArmor ? 'disabled' : ''}>${smith.level < 3 ? 'Lv 3' : canMwArmor ? `${prices.masterworkArmor} GP` : 'Done'}</button>
        </div>
      `;
    }

    const trophyForgeHtml =
      smith.level > 0
        ? `
      <div class="section-title" style="color:#ffd859;">🐉 Monster-Hide &amp; Trophy Forging</div>
      ${TROPHY_RECIPES.filter((r) => r.station === 'blacksmith')
        .map((r) => {
          const have = this.controller.countPackTrophy(r.trophyId);
          const cost = this.controller.getEffectivePrice(r.baseGp);
          const canCraft =
            smith.level >= r.minLevel &&
            have >= r.trophyCount &&
            this.controller.getAvailableTownGp() >= cost;
          return `
            <div class="town-row" style="${have >= r.trophyCount ? 'border-color:#d4a537;background:#221b10;' : ''}">
              <div class="town-row-info">
                <span class="town-row-title">${r.icon} ${esc(r.title)} <span class="pill-badge">${have}/${r.trophyCount} ${esc(r.trophyLabel)}</span></span>
                <span class="town-row-sub">${esc(r.desc)}${smith.level < r.minLevel ? ` · Requires Blacksmith Lv ${r.minLevel}` : ''}</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="craft-trophy" data-recipe-id="${r.id}" ${canCraft ? '' : 'disabled'}>${smith.level < r.minLevel ? `Lv ${r.minLevel}` : `${cost} GP`}</button>
            </div>`;
        })
        .join('')}`
        : '';

    return `
      ${this.renderBuildingHeader(smith)}
      <div class="section-title">Forge &amp; Anvil Services (Lv ${smith.level})</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">${heroButtons}</div>
      ${servicesHtml}
      ${trophyForgeHtml}
      ${this.renderBuildingUpgradeCard(smith)}
    `;
  }

  private renderBakeryBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const bakery = town.buildings.bakery;
    if (!bakery || bakery.level < 1) {
      return `
        ${this.renderBuildingHeader(bakery)}
        ${this.renderBuildingUpgradeCard(bakery)}
      `;
    }

    const prices = this.controller.getBakeryPrices();
    const availGp = this.controller.getAvailableTownGp();
    const hearty = state.supplies.heartyRations ?? 0;
    const pitch = state.supplies.waterproofPitchCharges ?? 0;
    const hireCount = this.controller.getLivingHirelings().length;
    const lvBadge =
      bakery.level >= 3
        ? ' <span class="pill-badge">LV 3 GRANARY (-25% · +1 FREE RATION ON REST)</span>'
        : bakery.level === 2
          ? ' <span class="pill-badge">LV 2 SMOKEHOUSE (-15%)</span>'
          : '';

    return `
      ${this.renderBuildingHeader(bakery)}
      <div class="section-title">Fresh Hearth Fare &amp; Delving Goods${lvBadge}</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Hearty Trail Rations ×4 (Have ${hearty})</span>
          <span class="town-row-sub">Warm meat pies &amp; oatcakes — heals <strong>1d6+1 HP</strong> on [C] Field Camp instead of 1d3!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="buy-bakery" data-item="hearty_rations" ${availGp < prices.heartyRations ? 'disabled' : ''}>${prices.heartyRations} GP</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Waterproof Torch Pitch ×3 (Have ${pitch})</span>
          <span class="town-row-sub">Pine-resin coating — prevents icy water &amp; pit falls from dousing your lit torch!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="buy-bakery" data-item="waterproof_pitch" ${availGp < prices.waterproofPitch ? 'disabled' : ''}>${prices.waterproofPitch} GP</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Keg of Campfire Ale (${hireCount} Hireling${hireCount === 1 ? '' : 's'})</span>
          <span class="town-row-sub">${
            bakery.level >= 2
              ? 'Immediately grants +2 Morale (up to 11) and steadies nerves for all living hirelings!'
              : 'Requires Bakery Lv 2 (Mill & Smokehouse)'
          }</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="buy-bakery" data-item="campfire_ale" ${bakery.level < 2 || availGp < prices.campfireAle ? 'disabled' : ''}>${bakery.level < 2 ? 'Lv 2' : `${prices.campfireAle} GP`}</button>
      </div>
      ${this.renderBuildingUpgradeCard(bakery)}
    `;
  }

  private renderCottageBuilding(buildingId: BuildingId): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const b = town.buildings[buildingId];
    const popGain = b.level >= 3 ? 38 : b.level === 2 ? 20 : b.level === 1 ? 10 : 0;
    const rentGain = b.level >= 3 ? 22 : b.level === 2 ? 10 : b.level === 1 ? 4 : 0;
    const tierTitle =
      b.level >= 3
        ? 'Dressed Stone Manor (Lv 3)'
        : b.level === 2
          ? 'Half-Timbered Townhouse (Lv 2)'
          : b.level === 1
            ? 'Woodcutter’s Cottage (Lv 1)'
            : 'Vacant Residential Plot';
    const nextPop = b.level === 0 ? 10 : b.level === 1 ? 20 : b.level === 2 ? 38 : null;
    const nextRent = b.level === 0 ? 4 : b.level === 1 ? 10 : b.level === 2 ? 22 : null;

    return `
      ${this.renderBuildingHeader(b)}
      <div class="section-title">Civic Housing &amp; Tenancy</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">${tierTitle}</span>
          <span class="town-row-sub">${
            b.level > 0
              ? `Houses <strong>+${popGain} citizens</strong> · Contributes <strong>+${rentGain} GP</strong> every 7 days to party treasury.`
              : 'Build a cottage via the Carpenter to attract settlers, grow town tier, and earn weekly civic rent!'
          }</span>
          ${
            nextPop && nextRent
              ? `<span class="town-row-sub" style="color:var(--accent-cyan)">Next tier: +${nextPop} citizens &amp; +${nextRent} GP / 7 days.</span>`
              : ''
          }
        </div>
      </div>
      ${this.renderBuildingUpgradeCard(b)}
    `;
  }

  private renderStablesBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const stables = town.buildings.stables;
    if (!stables || stables.level < 1) {
      const existingCart = state.cart;
      const availGpUnbuilt = this.controller.getAvailableTownGp();
      const summonCostUnbuilt = this.controller.getEffectivePrice(25);
      const ownedCartBanner = existingCart
        ? `
          <div class="section-title">Your Campaign Expedition Cart (Owned Party-Wide)</div>
          <div class="town-row" style="border-color:#ffd859;background:#1a1912;">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#ffd859;">🛒 ${esc(CART_TIER_META[existingCart.tier].name)} <span class="pill-badge">${existingCart.attached ? 'HITCHED' : 'PARKED'}</span></span>
              <span class="town-row-sub">Your cart travels with your band across all settlements (never needs rebuying). ${computeCartCargoCn(existingCart).loadCn.toLocaleString()}/${CART_TIER_META[existingCart.tier].capacityCn.toLocaleString()} cn · ${existingCart.items.length} items.</span>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${existingCart.attached || existingCart.parkedTownId === town.id ? `<button type="button" class="btn btn-sm btn-gold" data-action="open-cart">Cargo</button>` : ''}
              ${
                existingCart.attached
                  ? `<button type="button" class="btn btn-sm" data-action="cart-toggle-park">Stable Here</button>`
                  : existingCart.parkedTownId === town.id
                    ? `<button type="button" class="btn btn-sm btn-gold" data-action="cart-toggle-park">Hitch</button>`
                    : `<button type="button" class="btn btn-sm btn-gold" data-action="stables-summon-cart" ${availGpUnbuilt < summonCostUnbuilt ? 'disabled' : ''}>Summon (${summonCostUnbuilt} GP)</button>`
              }
            </div>
          </div>
        `
        : '';
      return `
        ${this.renderBuildingHeader(stables)}
        ${ownedCartBanner}
        ${this.renderBuildingUpgradeCard(stables)}
      `;
    }

    const availGp = this.controller.getAvailableTownGp();
    const muleCost = this.controller.getStablesPackMulePrice();
    const hasMule = Boolean(state.supplies.hasPackMule);
    const cart = state.cart;
    const muleCartCost = this.controller.getStablesCartPrice('mule_cart');
    const wagonCost = this.controller.getStablesCartPrice('ironbound_wagon');
    const summonCost = this.controller.getEffectivePrice(25);
    const coachCost = this.controller.getEffectivePrice(15);
    const otherTowns = Object.values(state.world.towns).filter((t) => t.id !== town.id);

    const coachRows =
      stables.level >= 3
        ? otherTowns
            .map(
              (t) => `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">Express Coach &rarr; ${esc(t.name)}</span>
                    <span class="town-row-sub">Arrives in 0 days · 0% road ambush risk</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-gold" data-action="fast-travel" data-mode="stagecoach" data-town-id="${t.id}" ${availGp < coachCost ? 'disabled' : ''}>${coachCost} GP</button>
                </div>
              `
            )
            .join('')
        : `<div class="town-row"><div class="town-row-info"><span class="town-row-title">Express Stagecoach (Lv 3)</span><span class="town-row-sub">Upgrade to Stone Grand Post via Stone Mason to ride to any settlement in 0 days!</span></div></div>`;

    return `
      ${this.renderBuildingHeader(stables)}
      <div class="section-title">Pack Beasts &amp; Highway Services (Lv ${stables.level})</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Pack Mule ${hasMule ? '<span class="pill-badge">OWNED</span>' : ''}</span>
          <span class="town-row-sub">Offloads up to <strong>2,000 cn</strong> of loot &amp; supplies (0 cn on party) &amp; <strong>+2 torch carry cap</strong> across all delves!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="stables-pack-mule" ${hasMule || availGp < muleCost ? 'disabled' : ''}>${hasMule ? 'Owned' : `${muleCost} GP`}</button>
      </div>
      <div class="section-title">Expedition Carts &amp; Wagons (Park at Dungeon Clearings!)</div>
      ${
        cart
          ? `
            <div class="town-row" style="border-color:#ffd859;background:#1a1912;">
              <div class="town-row-info">
                <span class="town-row-title" style="color:#ffd859;">🛒 ${esc(CART_TIER_META[cart.tier].name)} <span class="pill-badge">${cart.attached ? 'HITCHED' : 'PARKED'}</span></span>
                <span class="town-row-sub">${computeCartCargoCn(cart).loadCn.toLocaleString()}/${CART_TIER_META[cart.tier].capacityCn.toLocaleString()} cn · ${cart.items.length} items · ${(cart.haulGp + cart.goldGp).toLocaleString()} GP</span>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-gold" data-action="open-cart">Cargo</button>
                ${
                  !cart.attached
                    ? `<button type="button" class="btn btn-sm" data-action="stables-summon-cart" ${availGp < summonCost ? 'disabled' : ''}>Summon (${summonCost} GP)</button>`
                    : `<button type="button" class="btn btn-sm" data-action="cart-toggle-park">Stable Here</button>`
                }
              </div>
            </div>
          `
          : ''
      }
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Two-Wheeled Mule Cart ${cart?.tier === 'mule_cart' ? '<span class="pill-badge">OWNED</span>' : ''}</span>
          <span class="town-row-sub"><strong>8,000 cn</strong> treasure hold + <strong>24 reserve supplies</strong>. Parks outside every dungeon entrance clearing — assign a Guard to stop bandit raids!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="stables-buy-cart" data-tier="mule_cart" ${cart || availGp < muleCartCost ? 'disabled' : ''}>${cart ? 'Owned' : `${muleCartCost} GP`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Ironbound Expedition Wagon ${cart?.tier === 'ironbound_wagon' ? '<span class="pill-badge">OWNED</span>' : '<span class="pill-badge">LV 2</span>'}</span>
          <span class="town-row-sub"><strong>25,000 cn</strong> 4-horse wagon hold + <strong>48 reserve supplies</strong> + ironbound lockbox (resists raids!) + covered camp shelter (-50% night ambushes)!</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="stables-buy-cart" data-tier="ironbound_wagon" ${cart?.tier === 'ironbound_wagon' || stables.level < 2 || availGp < wagonCost ? 'disabled' : ''}>${cart?.tier === 'ironbound_wagon' ? 'Owned' : cart?.tier === 'mule_cart' ? `Upgrade ${wagonCost} GP` : `${wagonCost} GP`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Highway Mounted Escorts ${stables.level >= 2 ? '<span class="pill-badge">ACTIVE</span>' : '<span class="pill-badge">LV 2</span>'}</span>
          <span class="town-row-sub">${
            stables.level >= 2
              ? 'Eliminates road ambush risk &amp; night travel penalties departing or arriving at this town!'
              : 'Upgrade to Lv 2 (Timber Coach House) via Carpenter to eliminate road ambushes.'
          }</span>
        </div>
      </div>
      <div class="section-title">Express Stagecoach Dispatch</div>
      ${coachRows}
      ${this.renderBuildingUpgradeCard(stables)}
    `;
  }

  private renderMageTowerBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const tower = town.buildings.mage_tower;
    if (!tower || tower.level < 1) {
      return `
        ${this.renderBuildingHeader(tower)}
        ${this.renderBuildingUpgradeCard(tower)}
      `;
    }

    const casters = this.controller.getLivingHeroes().filter((h) => isArcaneCaster(h));
    if (!this.selectedOutfitterHeroId || !casters.some((h) => h.id === this.selectedOutfitterHeroId)) {
      this.selectedOutfitterHeroId = casters[0]?.id ?? null;
    }
    const targetCaster = casters.find((h) => h.id === this.selectedOutfitterHeroId) ?? null;
    const casterButtons = casters
      .map(
        (h) =>
          `<button type="button" class="btn btn-sm ${h.id === targetCaster?.id ? 'active' : ''}" data-action="pick-gear-hero" data-member-id="${h.id}">${esc(h.name)} (Book ${h.spellbook.length} · Scrolls ${h.scrolls.length}/${getScrollCaseCapacity(h)})</button>`
      )
      .join('');

    const availGp = this.controller.getAvailableTownGp();
    let spellRows = '<div class="town-row"><div class="town-row-info"><span class="town-row-title">No Living Arcane Casters</span><span class="town-row-sub">Recruit a Magic-User or Elf in the Tavern to transcribe spells &amp; buy arcane scrolls.</span></div></div>';

    const archive = getTownMageArchive(town.id);
    if (targetCaster) {
      const scrollFull = targetCaster.scrolls.length >= getScrollCaseCapacity(targetCaster);
      const maxArchiveCircle = tower.level >= 3 ? 9 : tower.level;
      const localSpells = archive.spells.filter((sid) => (SPELLS[sid]?.level ?? 1) <= maxArchiveCircle);
      spellRows = `
        <div class="town-banner" style="margin-bottom:6px;background:#1b162e;border-color:var(--accent-magic);color:#dfc4ff;">
          <strong>${esc(archive.title)}</strong> (${localSpells.length} local grimoire${localSpells.length === 1 ? '' : 's'} up to Circle ${maxArchiveCircle}) — Copying scrolls &amp; captured enemy spellbooks in [I] Pack is <strong>FREE</strong> here! Visit other cities, dungeon libraries &amp; NPC mages for spells not held locally.
        </div>
      ` + localSpells
        .map((sid) => {
          const def = SPELLS[sid];
          const known = targetCaster.spellbook.includes(sid);
          const circleLocked = def.level > getMaxCastableSpellLevel(targetCaster);
          const reqLv = getRequiredHeroLevelForSpell(targetCaster.heroClass, def.level);
          const learnCost = this.controller.getMageTowerSpellPrice(sid, 'learn');
          const scrollCost = this.controller.getMageTowerSpellPrice(sid, 'scroll');
          return `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">${esc(def.name)} <span class="pill-badge magic">LV ${def.level}</span>${known ? ' <span class="pill-badge">IN BOOK</span>' : ''}</span>
                <span class="town-row-sub">${esc(def.description)}</span>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
                <button type="button" class="btn btn-sm ${known || circleLocked ? '' : 'btn-gold'}" data-action="mage-learn-spell" data-member-id="${targetCaster.id}" data-spell-id="${sid}" ${known || circleLocked || availGp < learnCost ? 'disabled' : ''}>${known ? 'Known' : circleLocked ? `Hero Lv ${reqLv}+` : `Transcribe ${learnCost}g`}</button>
                <button type="button" class="btn btn-sm" data-action="mage-buy-scroll" data-member-id="${targetCaster.id}" data-spell-id="${sid}" ${scrollFull || availGp < scrollCost ? 'disabled' : ''}>${scrollFull ? 'Full' : `Scroll ${scrollCost}g`}</button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    const waygateCost = this.controller.getEffectivePrice(25);
    const otherTowns = Object.values(state.world.towns).filter((t) => t.id !== town.id);
    const waygateHtml =
      tower.level >= 3
        ? `
          <div class="section-title">Arcane Waygate (0-Day Teleport)</div>
          ${otherTowns
            .map(
              (t) => `
                <div class="town-row">
                  <div class="town-row-info">
                    <span class="town-row-title">Teleport &rarr; ${esc(t.name)}</span>
                    <span class="town-row-sub">Instant astral transit · 0 days elapsed · 0% risk</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-gold" data-action="fast-travel" data-mode="waygate" data-town-id="${t.id}" ${availGp < waygateCost ? 'disabled' : ''}>${waygateCost} GP</button>
                </div>
              `
            )
            .join('')}
        `
        : '';

    return `
      ${this.renderBuildingHeader(tower)}
      ${
        tower.level >= 2
          ? `<div class="town-row" style="border-color:#6888d4;background:#141b2e;"><div class="town-row-info"><span class="town-row-title" style="color:#9cc2ff">Arcane Lore Discount Active</span><span class="town-row-sub">Relic Identification costs 50% less in ${esc(town.name)} (${this.controller.getIdentifyCost()} GP)!</span></div></div>`
          : ''
      }
      <div class="section-title">Arcane Scriptorium (Circles 1${tower.level > 1 ? `–${tower.level}` : ''})</div>
      ${casterButtons ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">${casterButtons}</div>` : ''}
      ${spellRows}
      ${waygateHtml}
      ${this.renderBuildingUpgradeCard(tower)}
    `;
  }

  private renderMarketHallBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const market = town.buildings.market_hall;
    if (!market || market.level < 1) {
      return `
        ${this.renderBuildingHeader(market)}
        ${this.renderBuildingUpgradeCard(market)}
      `;
    }

    const availGp = this.controller.getAvailableTownGp();
    const bonusPct = Math.round((this.controller.getMarketSellBonusMult() - 1) * 100);
    const tariffGp = market.level >= 3 ? 75 : market.level === 2 ? 35 : 15;
    const p = this.controller.getMarketExoticPrices();
    const mHealLeft = this.controller.getTownDailyPotionRemaining('potion_heal');
    const mAntiLeft = this.controller.getTownDailyPotionRemaining('antidote');
    const mInvisLeft = this.controller.getTownDailyPotionRemaining('invisibility_potion');

    return `
      ${this.renderBuildingHeader(market)}
      <div class="section-title">Guild Commerce Perks (Lv ${market.level})</div>
      <div class="town-row" style="border-color:#d99a2b;background:#241e12;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:var(--accent-gold);">+${bonusPct}% Loot Appraisal · +${tariffGp} GP / 7 Days</span>
          <span class="town-row-sub">All pack items &amp; surplus supplies sold in ${esc(town.name)} fetch +${bonusPct}% more GP, and Merchant Guild tariffs pay +${tariffGp} GP every 7 days!</span>
        </div>
      </div>
      <div class="section-title">Exotic Caravan Exchange</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Potion of Healing <span class="pill-badge">${mHealLeft}/1 today</span></span>
          <span class="town-row-sub">Trade guild stock (restores 1d6+1 HP · shares 1/day town limit)</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="market-buy-exotic" data-item="potion_heal" ${mHealLeft <= 0 || availGp < p.potionHeal ? 'disabled' : ''}>${mHealLeft <= 0 ? 'Sold Out' : `${p.potionHeal} GP`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Antidote Vial <span class="pill-badge">${mAntiLeft}/1 today</span></span>
          <span class="town-row-sub">Neutralizes dungeon venoms immediately (shares 1/day town limit)</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="market-buy-exotic" data-item="antidote" ${mAntiLeft <= 0 || availGp < p.antidote ? 'disabled' : ''}>${mAntiLeft <= 0 ? 'Sold Out' : `${p.antidote} GP`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Holy Water Vial (Have ${state.supplies.holyWaterVials ?? 0})</span>
          <span class="town-row-sub">Discount trade stock · 1d8 radiant damage vs Undead</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="market-buy-exotic" data-item="holy_water" ${availGp < p.holyWater ? 'disabled' : ''}>${p.holyWater} GP</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Silvered Dagger ${market.level < 2 ? '<span class="pill-badge">LV 2</span>' : ''}</span>
          <span class="town-row-sub">${market.level >= 2 ? 'Placed in Pack · strikes werewolves & silver-vulnerable foes' : 'Requires Market Hall Lv 2 (Timber Exchange)'}</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="market-buy-exotic" data-item="silver_dagger" ${market.level < 2 || availGp < p.silverDagger ? 'disabled' : ''}>${market.level < 2 ? 'Lv 2' : `${p.silverDagger} GP`}</button>
      </div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">Potion of Invisibility ${market.level < 2 ? '<span class="pill-badge">LV 2</span>' : `<span class="pill-badge">${mInvisLeft}/1 today</span>`}</span>
          <span class="town-row-sub">${market.level >= 2 ? 'Rare alchemical draught granting full invisibility in dungeons (1/day town limit)!' : 'Requires Market Hall Lv 2 (Timber Exchange)'}</span>
        </div>
        <button type="button" class="btn btn-sm btn-gold" data-action="market-buy-exotic" data-item="invisibility_potion" ${market.level < 2 || mInvisLeft <= 0 || availGp < p.invisibilityPotion ? 'disabled' : ''}>${market.level < 2 ? 'Lv 2' : mInvisLeft <= 0 ? 'Sold Out' : `${p.invisibilityPotion} GP`}</button>
      </div>
      ${this.renderBuildingUpgradeCard(market)}
    `;
  }

  private renderWallsBuilding(): string {
    const state = this.controller.state;
    const town = getCurrentTown(state)!;
    const walls = town.buildings.walls;
    const tierName =
      walls.level >= 3
        ? 'Grand Citadel Gatehouse (Lv 3)'
        : walls.level === 2
          ? 'Stone Curtain Wall (Lv 2)'
          : walls.level === 1
            ? 'Timber Palisade & Gate (Lv 1)'
            : 'Unfortified Perimeter';
    const threatRed = walls.level >= 3 ? 70 : walls.level === 2 ? 50 : walls.level === 1 ? 35 : 0;
    const popDraw = walls.level >= 3 ? 42 : walls.level === 2 ? 24 : walls.level === 1 ? 12 : 0;

    return `
      ${this.renderBuildingHeader(walls)}
      <div class="section-title">Fortification Status</div>
      <div class="town-row">
        <div class="town-row-info">
          <span class="town-row-title">${tierName}</span>
          <span class="town-row-sub">${
            walls.level > 0
              ? `Slashes nearby dungeon Threat growth by <strong>-${threatRed}%</strong> · Draws <strong>+${popDraw} citizens</strong> · Eliminates night departure ambush penalty!`
              : 'Commission a Timber Palisade via the Carpenter, then upgrade to Stone Curtain Walls via the Stone Mason!'
          }</span>
          ${
            walls.level >= 2
              ? '<span class="town-row-sub" style="color:var(--accent-cyan)">Perimeter dressed in stone battlements on the town map!</span>'
              : ''
          }
          ${
            walls.level >= 3
              ? '<span class="town-row-sub" style="color:var(--accent-gold)">Citadel Blessing Active: Living hirelings gain +1 Morale (min 9) whenever departing on delves from this town!</span>'
              : ''
          }
        </div>
      </div>
      ${this.renderBuildingUpgradeCard(walls)}
    `;
  }

  private renderWergildSection(): string {
    const empRep = this.controller.getEmployerReputation();
    if (empRep.unpaidWergild.length === 0) return '';
    const availGp = this.controller.getAvailableTownGp();
    return `
      <div class="section-title">Funeral Stipends — Retainer Wergild (${empRep.unpaidWergild.length} Unpaid)</div>
      <div class="town-row" style="border-color:${empRep.color};background:#181316;">
        <div class="town-row-info">
          <span class="town-row-title" style="color:${empRep.color};">⚖️ Employer Standing: ${esc(empRep.label)}</span>
          <span class="town-row-sub">Paying a fallen retainer’s Wergild honors their kin, lowers Tavern hazard pay, and lifts blacklists.</span>
        </div>
      </div>
      ${empRep.unpaidWergild
        .map(
          (w) => `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">🕯️ ${esc(w.name)} (${esc(w.roleLabel)}) <span class="pill-badge danger">UNPAID</span></span>
                <span class="town-row-sub">Fell to ${esc(w.causeOfDeath)} in ${esc(w.dungeonName)} (Day ${w.day}). Pay funeral stipend to their kin.</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-action="pay-wergild" data-wergild-id="${w.id}" ${availGp < w.wergildGp ? 'disabled' : ''}>Pay ${w.wergildGp} GP</button>
            </div>
          `
        )
        .join('')}
    `;
  }

  private renderGraveyardBuilding(): string {
    const town = getCurrentTown(this.controller.state)!;
    const grave = town.buildings.graveyard;
    const fallen = this.controller.state.fallen;
    const wergildHtml = this.renderWergildSection();
    if (fallen.length === 0) {
      return `
        ${this.renderBuildingHeader(grave)}
        ${wergildHtml}
        <div class="section-title">Memorial Stones (0)</div>
        <div class="town-row">
          <div class="town-row-info">
            <span class="town-row-title">No stones carved yet.</span>
            <span class="town-row-sub">Careful play keeps your band alive. At 0 HP, death is permanent.</span>
          </div>
        </div>
      `;
    }

    const cards = fallen
      .map(
        (f) => `
          <div class="fallen-card">
            <div class="title">${esc(f.name)} — ${esc(f.roleLabel)}${f.kind === 'hero' ? ` (Lv${f.level})` : ''}</div>
            <div class="sub">Slain by ${esc(f.causeOfDeath)} on Floor ${f.floorDepth} of ${esc(f.dungeonName)} (Day ${f.day})</div>
          </div>
        `
      )
      .join('');

    return `
      ${this.renderBuildingHeader(grave)}
      ${wergildHtml}
      <div class="section-title">Memorial Stones (${fallen.length})</div>
      ${cards}
    `;
  }

  private renderTownActionHints(): void {
    const state = this.controller.state;
    const readyHeroes = state.party.filter((m) => canLevelUp(m));
    const readyLevels = readyHeroes.length;
    const near = this.controller.getNearbyTownInteraction();
    const insideBid = this.controller.getCurrentBuildingId();
    const insideSh = this.controller.isInsideStronghold();
    const interactBtn = near
      ? `<button type="button" class="btn btn-gold btn-primary-span" data-action="town-interact">[E] ${esc(near.label)}</button>`
      : '';
    const exitBtn = insideSh
      ? `<button type="button" class="btn" data-action="exit-building">&larr; ${this.controller.isStrongholdReturningToOverworld() ? 'World Map' : 'Exit Stronghold'} [Esc]</button><button type="button" class="btn btn-green" data-action="sh-rest">🛏️ Rest (Free)</button><button type="button" class="btn btn-gold" data-action="open-stronghold">🏰 Domain Menu</button>`
      : insideBid
        ? `<button type="button" class="btn" data-action="exit-building">&larr; Exit Building [Esc]</button>`
        : '';
    const rightActionBtn =
      readyLevels > 0
        ? `<button type="button" class="btn btn-gold" data-action="level-up" data-member-id="${readyHeroes[0].id}" title="Level up ${esc(readyHeroes[0].name)} now!">★ Level Up (${readyLevels})!</button>`
        : insideSh && this.controller.isStrongholdReturningToOverworld()
          ? ''
          : `<button type="button" class="btn" data-action="town-view" data-view="overview">Town Square</button>`;
    const shBarBtn =
      !insideSh && state.world.stronghold?.claimed
        ? !state.world.stronghold.hex
          ? `<button type="button" class="btn btn-gold" data-action="sh-enter" title="Walk around inside ${esc(state.world.stronghold.name)}">🏰 Enter Keep</button>`
          : `<button type="button" class="btn" data-action="open-stronghold" title="Inspect your Domain Ledger (${esc(state.world.stronghold.name)} at Hex ${state.world.stronghold.hex.q},${state.world.stronghold.hex.r})">📜 Domain</button>`
        : '';
    this.actionBarEl.classList.remove('combat-grid');
    this.actionBarEl.innerHTML = `
      ${interactBtn}
      ${exitBtn}
      ${shBarBtn}
      <button type="button" class="btn" data-action="open-sheet">[I] Party &amp; Pack (${state.pack.length})</button>
      ${rightActionBtn}
    `;
  }

  // ---------------------------------------------------------------------------
  // Native <dialog>: Character Sheet, 5 Saving Throws, Spellbook & Pack
  // ---------------------------------------------------------------------------

  private renderSheetDialog(): void {
    const state = this.controller.state;
    const isTown = state.world.currentLocation.kind === 'town';
    const living = this.controller.getLivingParty();
    const member = living.find((m) => m.id === this.sheetHeroId) ?? living[0];
    if (!member) {
      this.dialogEl.close();
      return;
    }
    this.sheetHeroId = member.id;

    const saves = getSavingThrows(member);
    const weapon = getMemberWeapon(member);
    const backup = member.backupWeaponId ? WEAPONS[member.backupWeaponId] : null;
    const armor = ARMORS[member.armorId] ?? ARMORS.unarmored;
    const maxSlots = getMaxSpellSlots(member);
    const hasSpellsTab = member.kind === 'hero' && (maxSlots > 0 || member.spellbook.length > 0);
    const hasOriginTab = member.kind === 'hero';
    if (this.sheetHeroTab === 'spells' && !hasSpellsTab) this.sheetHeroTab = 'gear';
    if (this.sheetHeroTab === 'origin' && !hasOriginTab) this.sheetHeroTab = 'gear';

    const enc = computePartyEncumbrance(state);
    const encPct = Math.min(100, Math.round((enc.loadCn / Math.max(1, enc.capacityCn)) * 100));
    const encTierCls = enc.tier === 'overloaded' ? 'overloaded' : enc.tier === 'heavy' ? 'heavy' : '';
    const carriedHaulSheet = getEffectiveCarriedHaul(state);
    const looseCoinsCn = getHaulWeightCn(carriedHaulSheet) + Math.max(0, Math.round(state.treasuryGp || 0));
    const excessCn = Math.max(0, enc.loadCn - enc.capacityCn);
    const dropExcessGpBtn =
      !isTown && enc.tier === 'overloaded' && looseCoinsCn > 0
        ? `<button type="button" class="btn btn-sm btn-danger" data-action="drop-excess-gold" title="Stash ${Math.min(looseCoinsCn, excessCn)} cn of lowest-value coins (cp → sp → ep → gp) onto the floor to clear Overload">Shed ${Math.min(looseCoinsCn, excessCn)} cn</button>`
        : '';

    const hpBarClass = (hp: number, maxHp: number): string => {
      const ratio = hp / Math.max(1, maxHp);
      if (ratio <= 0.3) return 'hp-low';
      if (ratio <= 0.6) return 'hp-warn';
      return 'hp-good';
    };

    const xpProgressFor = (m: PartyMember): { pct: number; label: string; ready: boolean; max: boolean } => {
      if (m.kind !== 'hero' || !m.heroClass) {
        return { pct: 0, label: 'Hireling', ready: false, max: false };
      }
      if (m.level >= MAX_HERO_LEVEL) {
        return { pct: 100, label: `${m.xp.toLocaleString()} XP (MAX)`, ready: false, max: true };
      }
      const ready = canLevelUp(m);
      const floorXp = CLASS_META[m.heroClass].xpTable[m.level] ?? 0;
      const span = Math.max(1, m.nextLevelXp - floorXp);
      const pct = ready ? 100 : Math.max(0, Math.min(100, Math.round(((m.xp - floorXp) / span) * 100)));
      const label = ready
        ? `${m.xp.toLocaleString()} / ${m.nextLevelXp.toLocaleString()} XP · READY!`
        : `${m.xp.toLocaleString()} / ${m.nextLevelXp.toLocaleString()} XP`;
      return { pct, label, ready, max: false };
    };

    // Live Party Roster Strip (portraits + HP bars + XP bars + Level-Up / Mastery badges)
    const rosterHtml = living
      .map((m) => {
        const hpPct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
        const hpCls = hpBarClass(m.hp, m.maxHp);
        const xpInfo = xpProgressFor(m);
        const mPts = m.kind === 'hero' ? (m.masteryPoints ?? 0) : 0;
        const tags: string[] = [];
        if (xpInfo.ready) {
          tags.push(
            `<span class="sheet-mini-tag gold" title="${isTown ? 'Ready to Level Up!' : 'Ready to Level Up (Return to Town)'}">★ LVL</span>`
          );
        }
        if (mPts > 0) {
          tags.push(`<span class="sheet-mini-tag gold" title="${mPts} Weapon Mastery point(s) available">+${mPts}M</span>`);
        }
        if (m.poisoned) tags.push('<span class="sheet-mini-tag danger">PSN</span>');
        if (m.diseased) tags.push('<span class="sheet-mini-tag danger">DIS</span>');
        return `
          <button type="button" class="sheet-roster-card ${m.id === member.id ? 'active' : ''} ${xpInfo.ready ? 'lvl-ready' : ''}" data-action="sheet-pick" data-member-id="${m.id}">
            <img class="sheet-roster-portrait" src="${this.portraitFor(m)}" alt="${esc(m.name)}" />
            <div class="sheet-roster-info">
              <div class="sheet-roster-top">
                <span class="sheet-roster-name">${esc(m.name)} <span style="color:#8da6c9;font-weight:500;font-size:10px;">${esc(getRoleShortLabel(m))}${m.kind === 'hero' ? ` ${m.level}` : ''}</span></span>
                <span class="sheet-roster-tags">${tags.join('')}</span>
              </div>
              <div class="sheet-mini-meter">
                <div class="sheet-mini-bar"><div class="sheet-mini-bar-fill ${hpCls}" style="inline-size:${hpPct}%"></div></div>
                <span style="min-inline-size:38px;text-align:right;">${m.hp}/${m.maxHp}</span>
              </div>
              ${
                m.kind === 'hero'
                  ? `<div class="sheet-mini-meter">
                      <div class="sheet-mini-bar"><div class="sheet-mini-bar-fill ${xpInfo.ready ? 'xp-ready' : 'xp'}" style="inline-size:${xpInfo.pct}%"></div></div>
                      <span style="min-inline-size:38px;text-align:right;color:${xpInfo.ready ? '#ffe27a' : '#85a6cf'};">${xpInfo.ready ? 'LVL!' : xpInfo.max ? 'MAX' : `${xpInfo.pct}%`}</span>
                    </div>`
                  : `<div class="sheet-mini-meter" style="color:#85a6cf;"><span>Loyalty ${m.morale ?? 8}</span></div>`
              }
            </div>
          </button>
        `;
      })
      .join('');

    // Spellbook tab HTML (for casters)
    let spellbookHtml = '';
    if (hasSpellsTab) {
      if (maxSlots === 0) {
        spellbookHtml = `
          <div class="section-title">Divine Prayers (Unlocks at Level 2)</div>
          <div class="town-row-sub">Classic 1981 B/X: Clerics gain Turn Undead at Lv 1 and their first divine spell slot at Lv 2!</div>
        `;
      } else {
        const slotLevels = getSpellSlotLevels(member);
        const slotRows = slotLevels
          .map((slotLv, slotIdx) => {
            const currentSp = member.spellsMemorized[slotIdx] ?? member.spellbook[0];
            const eligibleSpells = member.spellbook
              .filter((spId) => (SPELLS[spId]?.level ?? 1) <= slotLv)
              .sort((a, b) => (SPELLS[b]?.level ?? 1) - (SPELLS[a]?.level ?? 1));
            const buttons = eligibleSpells
              .map((spId) => {
                const sp = SPELLS[spId];
                const lvTag = sp.level >= 2 ? ` [L${sp.level}]` : '';
                return `<button type="button" class="btn btn-sm ${currentSp === spId ? 'active' : ''}" data-action="memorize-spell" data-member-id="${member.id}" data-slot="${slotIdx}" data-spell="${spId}" title="${esc(sp.description)}" ${!isTown ? 'disabled' : ''}>${esc(sp.name)}${lvTag}</button>`;
              })
              .join('');
            return `
              <div class="town-row" style="flex-direction:column;align-items:stretch;">
                <div class="town-row-title">Slot ${slotIdx + 1} <span class="pill-badge magic">LV ${slotLv}</span>: ${currentSp ? esc(SPELLS[currentSp].name) : 'Empty'}</div>
                <div class="gear-hero-picker">${buttons}</div>
              </div>
            `;
          })
          .join('');

        const utilityCastButtons: string[] = [];
        const hasReady = (sp: SpellId) => {
          if (!canHeroCastSpell(member, sp)) return false;
          if (member.spellsRemaining.includes(sp) || member.scrolls.includes(sp)) return true;
          return state.pack.some((i) => i.category === 'scroll' && i.spellId === sp);
        };
        if (!state.combat.active) {
          if (hasReady('cure-light-wounds')) {
            const woundedAllies = living.filter((p) => p.hp < p.maxHp);
            if (woundedAllies.length > 0) {
              for (const w of woundedAllies) {
                utilityCastButtons.push(
                  `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-cure" data-target-id="${w.id}">✨ Heal ${esc(w.name)} (${w.hp}/${w.maxHp})</button>`
                );
              }
            } else {
              utilityCastButtons.push(
                `<button type="button" class="btn btn-sm" disabled>Cure Light Wounds (All Full HP)</button>`
              );
            }
          }
          if (hasReady('floating-disc')) {
            if (state.supplies.floatingDiscActive) {
              utilityCastButtons.push(
                `<span class="pill-badge magic">✨ Floating Disc (${enc.discStoredCn.toLocaleString()}/${enc.discCapacityCn.toLocaleString()} cn) ✓</span>`
              );
            } else {
              utilityCastButtons.push(
                `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="floating-disc">✨ Cast Floating Disc (5000 cn)</button>`
              );
            }
          }
          if (hasReady('detect-magic')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="detect-magic">✨ Cast Detect Magic (ID Pack)</button>`
            );
          }
          if (!isTown && hasReady('light')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-light">✨ Cast Light (60T)</button>`
            );
          }
          if (!isTown && hasReady('knock')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="knock">✨ Cast Knock (Unlock)</button>`
            );
          }
          if (!isTown && hasReady('find-traps')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="find-traps">✨ Cast Find Traps (6T)</button>`
            );
          }
          if (!isTown && hasReady('invisibility')) {
            for (const ally of living.filter((p) => !p.invisible)) {
              utilityCastButtons.push(
                `<button type="button" class="btn btn-sm" data-action="cast-explore-utility" data-spell="invisibility" data-target-id="${ally.id}">✨ Invis: ${esc(ally.name)}</button>`
              );
            }
          }
          if (!isTown && hasReady('continual-light')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="continual-light">✨ Cast Continual Light</button>`
            );
          }
          if (hasReady('cure-disease')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="cure-disease">✨ Cast Cure Disease/Poison</button>`
            );
          }
          if (hasReady('remove-curse')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="remove-curse">✨ Cast Remove Curse</button>`
            );
          }
          if (hasReady('cure-blindness')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="cure-blindness">✨ Cast Cure Blindness</button>`
            );
          }
          if (hasReady('prayer')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="prayer">✨ Pre-Cast Prayer</button>`
            );
          }
          if (hasReady('heal')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="heal">✨ Cast Heal (Full HP)</button>`
            );
          }
          if (hasReady('resurrection')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="resurrection">✨ Cast Resurrection</button>`
            );
          }
          if (hasReady('mass-heal')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="mass-heal">✨ Cast Mass Heal</button>`
            );
          }
          if (hasReady('mind-blank')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="mind-blank">✨ Pre-Cast Mind Blank</button>`
            );
          }
          if (hasReady('miracle')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="miracle">✨ Cast Miracle</button>`
            );
          }
          if (hasReady('true-resurrection')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="true-resurrection">✨ Cast True Resurrection</button>`
            );
          }
          if (hasReady('cure-critical-wounds')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="cure-critical-wounds">✨ Cast Cure Critical</button>`
            );
          }
          if (hasReady('prot-evil-10')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="prot-evil-10">✨ Pre-Cast Prot.Evil 10’</button>`
            );
          }
          if (hasReady('resist-fire')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="resist-fire">✨ Pre-Cast Resist Fire</button>`
            );
          }
          if (hasReady('stoneskin')) {
            utilityCastButtons.push(
              `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="stoneskin">✨ Pre-Cast Stoneskin</button>`
            );
          }
          if (!isTown) {
            const openerList: Array<{ id: SpellId; label: string }> = [
              { id: 'sleep', label: 'Aim Sleep' },
              { id: 'magic-missile', label: 'Aim M.Missile' },
              { id: 'web', label: 'Aim Web' },
              { id: 'fireball', label: 'Aim Fireball' },
              { id: 'lightning-bolt', label: 'Aim Lightning' },
              { id: 'ice-storm', label: 'Aim Ice Storm' },
              { id: 'wall-of-fire', label: 'Aim Wall of Fire' },
              { id: 'confusion', label: 'Aim Confusion' },
              { id: 'cloudkill', label: 'Aim Cloudkill' },
              { id: 'cone-of-cold', label: 'Aim Cone of Cold' },
              { id: 'hold-monster', label: 'Aim Hold Monster' },
              { id: 'silence-15', label: 'Aim Silence 15’' },
              { id: 'flame-strike', label: 'Aim Flame Strike' },
              { id: 'dispel-evil', label: 'Aim Dispel Evil' },
              { id: 'insect-plague', label: 'Aim Insect Plague' },
              { id: 'chain-lightning', label: 'Aim Chain Lightning' },
              { id: 'disintegrate', label: 'Aim Disintegrate' },
              { id: 'death-spell', label: 'Aim Death Spell' },
              { id: 'blade-barrier', label: 'Aim Blade Barrier' },
              { id: 'delayed-blast-fireball', label: 'Aim Delayed Fireball' },
              { id: 'power-word-stun', label: 'Aim Power Word Stun' },
              { id: 'prismatic-spray', label: 'Aim Prismatic Spray' },
              { id: 'destruction', label: 'Aim Destruction' },
              { id: 'horrid-wilting', label: 'Aim Horrid Wilting' },
              { id: 'power-word-blind', label: 'Aim Power Word Blind' },
              { id: 'sunburst', label: 'Aim Sunburst' },
              { id: 'fire-storm', label: 'Aim Fire Storm' },
              { id: 'meteor-swarm', label: 'Aim Meteor Swarm' },
              { id: 'power-word-kill', label: 'Aim Power Word Kill' },
              { id: 'storm-of-vengeance', label: 'Aim Storm of Vengeance' },
              { id: 'charm-person', label: 'Aim Charm' },
              { id: 'hold-person', label: 'Aim Hold' },
              { id: 'shield', label: 'Pre-Cast Shield' },
              { id: 'mirror-image', label: 'Pre-Cast Mirrors' },
              { id: 'bless', label: 'Pre-Cast Bless' },
              { id: 'protection-from-evil', label: 'Pre-Cast Prot.Evil' },
              { id: 'haste', label: 'Pre-Cast Haste' },
              { id: 'striking', label: 'Pre-Cast Striking' },
            ];
            for (const op of openerList) {
              if (hasReady(op.id)) {
                utilityCastButtons.push(
                  `<button type="button" class="btn btn-sm btn-gold" data-action="sheet-cast-opener" data-spell="${op.id}">${op.label}</button>`
                );
              }
            }
          }
        }

        const tierParts: string[] = [];
        for (let circle = 1; circle <= 9; circle++) {
          const cnt = slotLevels.filter((lv) => lv === circle).length;
          if (cnt > 0) tierParts.push(`L${circle}:${cnt}`);
        }
        const tierLabel = tierParts.join(' ');
        spellbookHtml = `
          <div class="section-title">Vancian Spellbook (${member.spellsRemaining.length}/${maxSlots} Ready · ${tierLabel})${isTown ? ' — Pick Memorized Spells' : ''}</div>
          ${
            utilityCastButtons.length > 0
              ? `<div class="town-row" style="flex-direction:column;align-items:stretch;gap:5px;border-color:rgba(183,132,255,0.45);background:#171d2e;">
                   <div class="town-row-sub" style="color:#c89bff;font-weight:700;">Cast Out-of-Combat Spells</div>
                   <div style="display:flex;flex-wrap:wrap;gap:4px;">${utilityCastButtons.join('')}</div>
                 </div>`
              : ''
          }
          ${slotRows}
        `;
      }
      if (isArcaneCaster(member)) {
        const cap = getScrollCaseCapacity(member);
        const scrollUtilityIds = new Set<SpellId>([
          'floating-disc',
          'detect-magic',
          'light',
          'continual-light',
          'knock',
          'find-traps',
          'invisibility',
        ]);
        const scrollRows =
          member.scrolls.length > 0
            ? member.scrolls
                .map((spId, sIdx) => {
                  const spDef = SPELLS[spId];
                  const known = member.spellbook.includes(spId);
                  const copyCost = this.controller.getSpellCopyCost(spId);
                  const circleLocked = Boolean(spDef && spDef.level > getMaxCastableSpellLevel(member));
                  const reqLv = spDef ? getRequiredHeroLevelForSpell(member.heroClass, spDef.level) : 1;
                  const canCastThis = canHeroCastSpell(member, spId);
                  const castBlockTip = getSpellCastBlockReason(member, spId) ?? '';
                  const canDirectCast =
                    !state.combat.active &&
                    canCastThis &&
                    scrollUtilityIds.has(spId) &&
                    (!isTown || spId === 'floating-disc' || spId === 'detect-magic') &&
                    !(spId === 'floating-disc' && state.supplies.floatingDiscActive);
                  const castBtn = canDirectCast
                    ? spId === 'light'
                      ? `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-light">Cast</button>`
                      : `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="${spId}">Cast</button>`
                    : !canCastThis
                      ? `<span class="pill-badge" title="${esc(castBlockTip)}" style="opacity:0.75;">${circleLocked ? `Hero Lv ${reqLv}+` : 'Learn First'}</span>`
                      : '';
                  const copyBtn = !known && spDef?.school === 'arcane'
                    ? circleLocked
                      ? `<button type="button" class="btn btn-sm" disabled title="Requires Hero Lv ${reqLv} (Circle ${spDef.level} slots) to copy into Spellbook and cast!">Hero Lv ${reqLv}+</button>`
                      : `<button type="button" class="btn btn-sm btn-gold" data-action="copy-case-scroll" data-member-id="${member.id}" data-scroll-idx="${sIdx}" title="Consume scroll to permanently inscribe ${esc(spDef.name)} into ${esc(member.name)}'s Spellbook (100% success)">Copy to Book${copyCost > 0 ? ` (${copyCost}g)` : ' (Free)'}</button>`
                    : '';
                  return `<span style="display:inline-flex;align-items:center;gap:4px;"><span class="pill-badge magic">${esc(spDef?.name ?? spId)}${spDef && spDef.level >= 2 ? ` [L${spDef.level}]` : ''}</span>${castBtn}${copyBtn}</span>`;
                })
                .join(' ')
            : '<span class="town-row-sub">Empty — scribe scrolls at an Arcane Emporium or loot them in vaults.</span>';
        spellbookHtml += `
          <div class="section-title">Arcane Scroll Case (${member.scrolls.length}/${cap} Carried · Lv3: 4, Lv5: 5)</div>
          <div class="town-row">
            <div class="town-row-info">
              <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${scrollRows}</div>
            </div>
          </div>
        `;
      }
    }

    // Shared Pack items with category filtering & smart sorting (healing/usable items first!)
    const idCost = this.controller.getIdentifyCost();
    const availInkGp = isTown
      ? this.controller.getAvailableTownGp()
      : state.carriedGp + state.treasuryGp;

    const getPackCategory = (item: (typeof state.pack)[number]): 'gear' | 'potions' | 'scrolls' | 'relics' => {
      if (item.category === 'potion') return 'potions';
      if (item.category === 'scroll' || (item.spellbookSpells && item.spellbookSpells.length > 0)) return 'scrolls';
      if (item.category === 'relic') return 'relics';
      return 'gear';
    };

    const packCounts = {
      all: state.pack.length,
      gear: state.pack.filter((i) => getPackCategory(i) === 'gear').length,
      potions: state.pack.filter((i) => getPackCategory(i) === 'potions').length,
      scrolls: state.pack.filter((i) => getPackCategory(i) === 'scrolls').length,
      relics: state.pack.filter((i) => getPackCategory(i) === 'relics').length,
    };

    const filteredPack =
      this.sheetPackFilter === 'all'
        ? state.pack
        : this.sheetPackFilter === 'supplies'
          ? []
          : state.pack.filter((i) => getPackCategory(i) === this.sheetPackFilter);

    const groupedFilteredPack = groupIdenticalConsumables(filteredPack);
    const memberWounded = member.hp < member.maxHp;
    const packEntries = groupedFilteredPack.map((grp, idx) => {
      const item = grp.rep;
      const displayName = item.identified
        ? item.name
        : `${item.unidentifiedName ?? 'Mysterious Relic'} (?)`;
      let allowedHint = '';
      let canSelectedUse = item.category !== 'relic';
      if (item.category === 'weapon') {
        const baseId = WEAPONS[item.templateId]
          ? item.templateId
          : (getActiveNamedItems()[item.templateId]?.baseTemplateId ?? item.templateId);
        const def = WEAPONS[baseId];
        if (def) {
          allowedHint = ` · ${def.allowedClasses.map((c) => CLASS_META[c].shortLabel).join('/')}`;
          canSelectedUse = Boolean(member.heroClass && def.allowedClasses.includes(member.heroClass));
        }
      } else if (item.category === 'armor') {
        const baseId = ARMORS[item.templateId]
          ? item.templateId
          : (getActiveNamedItems()[item.templateId]?.baseTemplateId ?? item.templateId);
        const def = ARMORS[baseId];
        if (def) {
          allowedHint = ` · ${def.allowedClasses.map((c) => CLASS_META[c].shortLabel).join('/')}`;
          canSelectedUse = Boolean(member.heroClass && def.allowedClasses.includes(member.heroClass));
        }
      } else if (item.category === 'shield') {
        canSelectedUse = Boolean(member.heroClass && CLASS_META[member.heroClass].canUseShield);
        allowedHint = ' · Shield users';
      } else if (item.category === 'ring' || item.category === 'trinket') {
        const isActivatableTrinket =
          item.category === 'trinket' &&
          (typeof item.charges === 'number' ||
            item.trait === 'healing_staff' ||
            item.trait === 'paralyze_wand' ||
            item.trait === 'enemy_detect' ||
            item.trait === 'rahasia_ward' ||
            item.trait === 'fire_gland');
        if (isActivatableTrinket && item.trait === 'healing_staff') {
          canSelectedUse = true;
          allowedHint = ' · Activated from Pack (uses 1 charge)';
        } else if (isActivatableTrinket) {
          canSelectedUse = member.kind === 'hero';
          allowedHint = ' · Activated from Pack (uses 1 charge)';
        } else {
          canSelectedUse = member.kind === 'hero';
          allowedHint = ' · Heroes only';
        }
      } else if (item.category === 'potion') {
        if (member.kind === 'hireling') {
          allowedHint = ' · Hirelings can drink';
        }
      } else if (item.category === 'scroll' && item.spellId) {
        const spDef = SPELLS[item.spellId];
        if (spDef?.school === 'divine') {
          const hasCleric = this.controller.getLivingHeroes().some((h) => h.heroClass === 'cleric');
          canSelectedUse = hasCleric;
          allowedHint = ' · Cleric Only';
        } else {
          canSelectedUse = isArcaneCaster(member);
          allowedHint = ' · MU/Elf Only';
        }
      }
      const isHealPotion =
        item.category === 'potion' &&
        item.identified &&
        (item.potionEffect === 'heal' || item.potionEffect === 'troll_regen');
      const isCapturedBook = Boolean(item.spellbookSpells && item.spellbookSpells.length > 0);
      const priority =
        memberWounded && isHealPotion
          ? 0
          : isCapturedBook && isArcaneCaster(member)
            ? 1
            : canSelectedUse
              ? 2
              : 3;
      return { item, grp, idx, displayName, allowedHint, canSelectedUse, isHealPotion, isCapturedBook, priority };
    });

    packEntries.sort((a, b) => a.priority - b.priority || a.idx - b.idx);

    const packHtml =
      packEntries.length > 0
        ? packEntries
            .map(({ item, grp, displayName, allowedHint, canSelectedUse, isHealPotion, isCapturedBook }) => {
              const scrollDef = item.category === 'scroll' && item.spellId ? SPELLS[item.spellId] : undefined;
              const partyCleric = this.controller.getLivingHeroes().find((h) => h.heroClass === 'cleric');
              const isActivatableTrinket =
                item.category === 'trinket' &&
                (typeof item.charges === 'number' ||
                  item.trait === 'healing_staff' ||
                  item.trait === 'paralyze_wand' ||
                  item.trait === 'enemy_detect' ||
                  item.trait === 'rahasia_ward' ||
                  item.trait === 'fire_gland');
              const activatableLabel =
                item.trait === 'healing_staff'
                  ? `✨ Heal ${member.name}`
                  : item.trait === 'paralyze_wand'
                    ? '⚡ Zap Foes'
                    : item.trait === 'enemy_detect'
                      ? '👁 Pulse Scan'
                      : item.trait === 'rahasia_ward'
                        ? '🛡️ Invoke Ward'
                        : item.trait === 'fire_gland'
                          ? '🔥 Crack Light'
                          : '✨ Use Charge';
              const actionLabel =
                item.runicTablet
                  ? '📜 Read Tablet'
                  : item.category === 'potion'
                    ? 'Drink'
                  : item.category === 'scroll'
                    ? scrollDef?.school === 'divine'
                      ? partyCleric
                        ? item.spellId === 'cure-light-wounds'
                          ? `Cleric Heal → ${member.name}`
                          : 'Cleric Cast'
                        : 'Cleric Only'
                      : canSelectedUse
                        ? 'To Case'
                        : 'MU/Elf Only'
                    : item.category === 'relic'
                      ? item.trait === 'heavy_idol'
                        ? 'Heavy Relic'
                        : 'Quest Relic'
                      : isActivatableTrinket
                        ? canSelectedUse
                          ? activatableLabel
                          : 'Heroes Only'
                        : canSelectedUse
                          ? 'Equip'
                          : member.kind === 'hireling'
                            ? 'Hireling Fixed'
                            : 'Class Blocked';
              const traitLabel = item.identified && item.trait ? getItemTraitLabel(item.trait) : '';
              const itemStatLine = this.describeItemCombatStats(item);
              const canSell =
                isTown && !item.questId && (item.category !== 'relic' || item.trait === 'heavy_idol' || isCapturedBook);
              const sellLabel = item.trait === 'heavy_idol' ? `Sell (${item.valueGp}g + XP!)` : 'Sell';

              if (isCapturedBook) {
                const isArcane = isArcaneCaster(member);
                const bookButtons = item.spellbookSpells!
                  .map((spId) => {
                    const spDef = SPELLS[spId];
                    if (!spDef) return '';
                    const known = isArcane && member.spellbook.includes(spId);
                    const copyCost = this.controller.getSpellCopyCost(spId);
                    const canAffordInk = copyCost <= availInkGp;
                    if (!isArcane) {
                      return `<span class="pill-badge magic">${esc(spDef.name)} [L${spDef.level}]</span>`;
                    }
                    if (known) {
                      return `<span class="pill-badge">${esc(spDef.name)} ✓</span>`;
                    }
                    const circleLocked = spDef.level > getMaxCastableSpellLevel(member);
                    const reqLv = getRequiredHeroLevelForSpell(member.heroClass, spDef.level);
                    if (circleLocked) {
                      return `<button type="button" class="btn btn-sm" disabled title="${esc(member.name)} must reach Hero Lv ${reqLv} (Circle ${spDef.level} slots) to transcribe ${esc(spDef.name)}">${esc(spDef.name)} [L${spDef.level} · Hero Lv ${reqLv}+]</button>`;
                    }
                    const costTag =
                      copyCost === 0
                        ? ' (Free)'
                        : canAffordInk
                          ? ` (${copyCost}g)`
                          : ` (Need ${copyCost}g)`;
                    const copyTip = canAffordInk
                      ? `Transcribe ${esc(spDef.name)} into ${esc(member.name)}'s Spellbook (100% success)`
                      : `Need ${copyCost} GP for rare inks (have ${availInkGp} GP) — free at a Town Mage’s Tower!`;
                    return `<button type="button" class="btn btn-sm ${canAffordInk ? 'btn-gold' : ''}" data-action="copy-enemy-book" data-item-id="${item.id}" data-member-id="${member.id}" data-spell-id="${spId}" title="${copyTip}">Copy ${esc(spDef.name)} [L${spDef.level}]${costTag}</button>`;
                  })
                  .join(' ');
                return `
                  <div class="town-row" style="flex-direction:column;align-items:stretch;border-color:var(--accent-magic);background:#1c172e;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <div class="town-row-info">
                        <span class="town-row-title" style="color:var(--accent-magic);">📖 ${esc(displayName)}</span>
                        <span class="town-row-sub">CAPTURED SPELLBOOK · ${item.weightCn} cn · Val ${item.valueGp} GP${!isArcane ? ' · Select a Magic-User or Elf above to study!' : ''}</span>
                      </div>
                      ${canSell ? `<button type="button" class="btn btn-sm" data-action="sell-pack-item" data-item-id="${item.id}">${sellLabel}</button>` : ''}
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;">${bookButtons}</div>
                  </div>
                `;
              }

              const packScrollCopyBtn =
                item.category === 'scroll' &&
                item.spellId &&
                SPELLS[item.spellId]?.school === 'arcane' &&
                isArcaneCaster(member) &&
                !member.spellbook.includes(item.spellId)
                  ? (() => {
                      const spDef = SPELLS[item.spellId];
                      const circleLocked = spDef.level > getMaxCastableSpellLevel(member);
                      const reqLv = getRequiredHeroLevelForSpell(member.heroClass, spDef.level);
                      if (circleLocked) {
                        return `<button type="button" class="btn btn-sm" disabled title="${esc(member.name)} must reach Hero Lv ${reqLv} (Circle ${spDef.level} slots) to copy ${esc(spDef.name)} into their Spellbook and cast it!">Hero Lv ${reqLv}+</button>`;
                      }
                      const copyCost = this.controller.getSpellCopyCost(item.spellId);
                      const canAffordInk = copyCost <= availInkGp;
                      const costTag =
                        copyCost === 0 ? ' (Free)' : canAffordInk ? ` (${copyCost}g)` : ` (Need ${copyCost}g)`;
                      const copyTip = canAffordInk
                        ? `Consume scroll to permanently inscribe ${esc(spDef.name)} into ${esc(member.name)}'s Spellbook (100% success)`
                        : `Need ${copyCost} GP for rare inks (have ${availInkGp} GP) — free at a Town Mage’s Tower!`;
                      return `<button type="button" class="btn btn-sm ${canAffordInk ? 'btn-gold' : ''}" data-action="copy-pack-scroll" data-item-id="${item.id}" data-member-id="${member.id}" title="${copyTip}">Copy to Book${costTag}</button>`;
                    })()
                  : '';

              const utilityPackScrollIds = new Set<SpellId>([
                'floating-disc',
                'detect-magic',
                'light',
                'continual-light',
                'knock',
                'find-traps',
                'invisibility',
                'cure-disease',
                'cure-blindness',
                'remove-curse',
                'prayer',
                'cure-serious-wounds',
                'neutralize-poison',
                'raise-dead',
                'heal',
                'resurrection',
                'mass-heal',
                'mind-blank',
                'miracle',
              ]);
              const packScrollCanCast =
                Boolean(item.spellId) &&
                this.controller.getLivingHeroes().some((h) => canHeroCastSpell(h, item.spellId!));
              const packScrollDirectCastBtn =
                !state.combat.active &&
                item.category === 'scroll' &&
                item.spellId &&
                utilityPackScrollIds.has(item.spellId) &&
                (!isTown ||
                  item.spellId === 'floating-disc' ||
                  item.spellId === 'detect-magic' ||
                  item.spellId === 'cure-disease' ||
                  item.spellId === 'cure-blindness' ||
                  item.spellId === 'remove-curse' ||
                  item.spellId === 'heal' ||
                  item.spellId === 'mass-heal' ||
                  item.spellId === 'raise-dead' ||
                  item.spellId === 'resurrection' ||
                  item.spellId === 'miracle') &&
                !(item.spellId === 'floating-disc' && state.supplies.floatingDiscActive) &&
                packScrollCanCast
                  ? item.spellId === 'light'
                    ? `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-light" title="Cast ${esc(scrollDef?.name ?? 'Scroll')} directly from your Pack">✨ Cast</button>`
                    : `<button type="button" class="btn btn-sm btn-gold" data-action="cast-explore-utility" data-spell="${item.spellId}" title="Cast ${esc(scrollDef?.name ?? 'Scroll')} directly from your Pack">✨ Cast</button>`
                  : '';

              const isQuestItem =
                Boolean(item.questId) ||
                (item.category === 'relic' && item.trait !== 'heavy_idol' && !isCapturedBook);
              const rowClasses = [
                'town-row',
                isQuestItem ? 'quest-item-row' : '',
                !canSelectedUse && item.category !== 'relic' ? 'sheet-pack-row-blocked' : '',
                memberWounded && isHealPotion ? 'sheet-pack-row-heal' : '',
              ]
                .filter(Boolean)
                .join(' ');

              const cleanDisplayName =
                item.identified && typeof item.charges === 'number'
                  ? displayName.replace(/\s*\(\d+\s+Charges?\)/i, '')
                  : displayName;
              const chargeBadge =
                item.identified && typeof item.charges === 'number'
                  ? `<span class="pill-badge magic">${item.charges} CHG</span>`
                  : '';

              const qtyBadge = grp.count > 1 ? `<span class="pill-badge">×${grp.count}</span>` : '';
              const packWtStr = grp.count > 1 ? `${grp.totalWeightCn} cn (${item.weightCn} ea)` : `${item.weightCn} cn`;
              const packValStr = item.identified
                ? grp.count > 1
                  ? `Val ${item.valueGp.toLocaleString()} GP ea`
                  : `Val ${item.valueGp.toLocaleString()} GP`
                : 'Unappraised (ID at Chapel)';

              return `
                <div class="${rowClasses}">
                  <div class="town-row-info">
                    <span class="town-row-title">${memberWounded && isHealPotion ? '🧪 ' : ''}${esc(cleanDisplayName)} ${qtyBadge} ${chargeBadge} ${isQuestItem ? '<span class="pill-badge quest">QUEST ITEM</span>' : !item.identified ? '<span class="pill-badge magic">?</span>' : item.cursed ? '<span class="pill-badge danger">CURSED</span>' : ''}</span>
                    <span class="town-row-sub">${item.category.toUpperCase()}${itemStatLine ? ` · ${esc(itemStatLine)}` : ''} · ${packWtStr} · ${packValStr}${allowedHint}</span>
                    ${traitLabel ? `<div class="sheet-trait-line ${item.cursed ? 'cursed' : ''}">✦ ${esc(traitLabel)}</div>` : ''}
                  </div>
                  <div class="order-btns">
                    ${packScrollDirectCastBtn}
                    ${packScrollCopyBtn}
                    ${item.category !== 'relic' ? `<button type="button" class="btn btn-sm ${canSelectedUse && !packScrollCopyBtn ? 'btn-gold' : ''}" data-action="use-pack-item" data-item-id="${item.id}" data-member-id="${member.id}" ${!canSelectedUse ? 'disabled' : ''}>${actionLabel}</button>` : ''}
                    ${isTown && !item.identified ? `<button type="button" class="btn btn-sm" data-action="identify-item" data-item-id="${item.id}" ${this.controller.getAvailableTownGp() < idCost ? 'disabled' : ''}>ID ${idCost}g</button>` : ''}
                    ${canSell ? `<button type="button" class="btn btn-sm ${item.trait === 'heavy_idol' ? 'btn-gold' : ''}" data-action="sell-pack-item" data-item-id="${item.id}">${sellLabel}</button>` : ''}
                    ${canSell && grp.count > 1 ? `<button type="button" class="btn btn-sm btn-gold" data-action="sell-pack-batch" data-item-ids="${esc(grp.idsAttr)}">Sell All (${grp.count})</button>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')
        : `<div class="town-row-sub" style="padding:10px 4px;">${
            state.pack.length === 0
              ? 'Expedition pack is empty. Find potions, scrolls &amp; rare magic items in dungeon vaults!'
              : 'No items in this category.'
          }</div>`;

    // Weapon Mastery section (lives quietly inside Stats & Train tab, NOT on top of Pack!)
    const masteryPts = member.kind === 'hero' ? (member.masteryPoints ?? 0) : 0;
    const equippedMasteryKey = getMasteryWeaponKey(member.weaponId);
    const equippedMastery = getMasteryBonuses(member, equippedMasteryKey);
    let masteryHtml = '';
    if (member.kind === 'hero' && member.heroClass) {
      const cls = member.heroClass;
      const allowedWeapons = Object.values(WEAPONS).filter(
        (w) => w.allowedClasses.includes(cls) && w.id !== 'silver_dagger' && w.id !== 'silver_mace'
      );
      const visibleWeapons =
        this.sheetShowAllMastery || masteryPts > 0
          ? allowedWeapons
          : allowedWeapons.filter(
              (w) => w.id === equippedMasteryKey || getMasteryBonuses(member, w.id).rank > 0
            );
      const hiddenCount = Math.max(0, allowedWeapons.length - visibleWeapons.length);
      const rows = visibleWeapons
        .map((w) => {
          const mb = getMasteryBonuses(member, w.id);
          const silverNote = w.id === 'dagger' || w.id === 'mace' ? ' (incl. Silvered)' : '';
          const bonusTxt =
            mb.rank === 0
              ? `Basic (+0)${silverNote}`
              : `${mb.rankName} (+${mb.hitBonus} Hit/+${mb.dmgBonus} Dmg${mb.critMinRoll === 19 ? ', Crit 19-20' : ''}${mb.acParryBonus ? ', +1 AC' : ''})${silverNote}`;
          const rightControl =
            masteryPts > 0 && mb.rank < 3
              ? `<button type="button" class="btn btn-sm btn-gold" data-action="train-mastery" data-member-id="${member.id}" data-weapon-id="${w.id}">Train</button>`
              : `<span class="pill-badge" style="${mb.rank > 0 ? 'color:var(--accent-gold);border-color:var(--accent-gold);' : ''}">${mb.rank >= 3 ? 'MASTER' : mb.rankName.toUpperCase()}</span>`;
          return `
            <div class="town-row">
              <div class="town-row-info">
                <span class="town-row-title">${w.name} ${w.id === equippedMasteryKey ? '<span class="pill-badge">EQUIPPED</span>' : ''}</span>
                <span class="town-row-sub">${bonusTxt}</span>
              </div>
              ${rightControl}
            </div>
          `;
        })
        .join('');
      const toggleBtn =
        masteryPts === 0 && (hiddenCount > 0 || this.sheetShowAllMastery)
          ? `<button type="button" class="btn btn-sm" data-action="sheet-toggle-mastery-all">${this.sheetShowAllMastery ? 'Show Trained Only' : `Show All ${allowedWeapons.length} Weapons`}</button>`
          : '';
      masteryHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div class="section-title" style="margin:0;">Weapon Mastery ${masteryPts > 0 ? `<span class="pill-badge" style="color:var(--accent-gold);border-color:var(--accent-gold);">${masteryPts} pt${masteryPts === 1 ? '' : 's'} to spend</span>` : ''}</div>
          ${toggleBtn}
        </div>
        ${rows}
      `;
    }

    const noticeHtml = this.sheetNotice
      ? `<div class="town-banner" style="margin:6px 12px 0;flex-shrink:0;${
          this.sheetNotice.tone === 'warn'
            ? 'background:#33181d;border-color:var(--accent-red);color:#ff9c9c'
            : this.sheetNotice.tone === 'magic'
              ? 'background:#241c38;border-color:var(--accent-magic);color:var(--accent-magic)'
              : ''
        }">${esc(this.sheetNotice.text)}</div>`
      : '';

    const weaponLabel =
      member.weaponDisplayName ??
      `${weapon.name}${member.weaponMagicBonus ? ` +${member.weaponMagicBonus}` : ''}`;
    const backupLabel = backup
      ? (member.backupWeaponDisplayName ??
        `${backup.name}${member.backupWeaponMagicBonus ? ` +${member.backupWeaponMagicBonus}` : ''}`)
      : null;
    const armorLabel =
      member.armorDisplayName ??
      `${armor.name}${member.armorMagicBonus ? ` +${member.armorMagicBonus}` : ''}`;
    const shieldBonusTotal = 1 + (member.shieldMagicBonus ?? 0);
    const shieldLabel =
      member.shieldDisplayName ??
      ((member.shieldMagicBonus ?? 0) > 0 ? `Shield +${member.shieldMagicBonus}` : 'Shield');
    const hasAnyTorch = state.supplies.torchTurnsLeft > 0 || state.supplies.torches > 0;
    const holdingTorch = this.controller.isMemberHoldingOffhandTorch(member);
    const designatedTorchCarrier =
      !holdingTorch &&
      hasAnyTorch &&
      member.kind === 'hero' &&
      !this.controller.hasActiveTorchbearer() &&
      state.torchCarrierId === member.id;
    const shieldActive = member.hasShield && !weapon.twoHanded && !holdingTorch;
    const shieldStowedBy2H = member.hasShield && Boolean(weapon.twoHanded);
    const shieldStowedByTorch = member.hasShield && !weapon.twoHanded && holdingTorch;
    const ringLabel =
      member.ringDisplayName ??
      ((member.ringBonusAc ?? 0) > 0 ? `Ring of Protection +${member.ringBonusAc}` : null);
    const trinketLabel = member.trinketDisplayName ?? null;
    const mainWeaponTrait = member.weaponTrait ?? weapon.trait;
    const mainWeaponTraitLabel = mainWeaponTrait ? getItemTraitLabel(mainWeaponTrait) : '';
    const backupWeaponTrait = member.backupWeaponTrait ?? backup?.trait;
    const backupWeaponTraitLabel = backupWeaponTrait ? getItemTraitLabel(backupWeaponTrait) : '';
    const armorTraitLabel = member.armorTrait ? getItemTraitLabel(member.armorTrait) : '';
    const ringTraitLabel = member.ringTrait ? getItemTraitLabel(member.ringTrait) : '';
    const trinketTraitLabel = member.trinketTrait ? getItemTraitLabel(member.trinketTrait) : '';

    const shieldBadge = shieldActive
      ? `<span class="sheet-mini-tag" style="color:var(--accent-green);border-color:var(--accent-green)">+${shieldBonusTotal} AC</span>`
      : shieldStowedByTorch
        ? `<span class="sheet-mini-tag danger">STOWED (TORCH)</span>`
        : shieldStowedBy2H
          ? `<span class="sheet-mini-tag danger">STOWED (2H)</span>`
          : holdingTorch
            ? `<span class="sheet-mini-tag gold">TORCH</span>`
            : designatedTorchCarrier
              ? `<span class="sheet-mini-tag">CARRIER</span>`
              : '';

    const isHireling = member.kind === 'hireling';
    const hirelingPromoHint =
      isHireling && member.hirelingRole !== 'warhound'
        ? ` Survive 3 delves (${member.delvesSurvived ?? 0}/3) to promote ${esc(member.name)} into a full Lv 1 Hero who can equip gear!`
        : '';
    const hirelingBannerHtml = isHireling
      ? `<div class="sheet-hireling-banner">
          <strong>Hireling Equipment Rules:</strong> ${esc(member.name)} carries fixed role gear (<strong>${esc(weaponLabel)}</strong> / <strong>${esc(armorLabel)}</strong>) and <strong>cannot equip</strong> weapons, armor, shields, rings, relics, or scrolls. Hirelings <strong>can drink Potions</strong> from the Pack.${hirelingPromoHint}
        </div>`
      : '';

    const equipmentGridHtml = `
      ${hirelingBannerHtml}
      <div class="sheet-equip-grid">
        <div class="sheet-equip-slot">
          <div>
            <div class="sheet-equip-kicker">
              <span>Main Hand</span>
              <span class="sheet-mini-tag" title="Weapon Mastery Type">${esc(WEAPONS[equippedMasteryKey]?.name ?? weapon.name)}</span>
              ${isHireling ? '<span class="sheet-mini-tag">FIXED</span>' : ''}
              ${(member.weaponMagicBonus ?? 0) > 0 ? `<span class="sheet-mini-tag magic">+${member.weaponMagicBonus}</span>` : ''}
              ${weapon.twoHanded ? '<span class="sheet-mini-tag">2H</span>' : ''}
            </div>
            <div class="sheet-equip-name">${esc(weaponLabel)}</div>
            <div class="sheet-equip-sub">${weapon.damageDice}d${weapon.damageSides}${(member.weaponMagicBonus ?? 0) > 0 ? `+${member.weaponMagicBonus}` : ''}${weapon.range > 1 ? ` · Rng ${weapon.range}` : ' · Melee'} · ATK ${formatMod(getMemberAttackBonus(member, false, holdingTorch))}</div>
            ${mainWeaponTraitLabel ? `<div class="sheet-trait-line ${member.weaponCursed ? 'cursed' : ''}">✦ ${esc(mainWeaponTraitLabel)}</div>` : ''}
          </div>
          ${
            !isHireling
              ? `<div class="sheet-equip-actions">
                  <button type="button" class="btn btn-sm" data-action="swap-weapon" data-member-id="${member.id}" ${!backup ? 'disabled' : ''}>Swap [Q]</button>
                  <button type="button" class="btn btn-sm" data-action="unequip-slot" data-slot="weapon" data-member-id="${member.id}" ${!backup ? 'disabled' : ''} title="Move main weapon to Pack &amp; draw backup">To Pack</button>
                </div>`
              : ''
          }
        </div>

        <div class="sheet-equip-slot ${isHireling && !holdingTorch ? 'hireling-locked' : shieldStowedByTorch || shieldStowedBy2H ? 'warn' : shieldActive ? 'active-glow' : ''}">
          <div>
            <div class="sheet-equip-kicker">
              <span>Off Hand</span>
              ${shieldBadge}
              ${isHireling && !holdingTorch ? '<span class="sheet-mini-tag">LOCKED</span>' : ''}
            </div>
            <div class="sheet-equip-name ${!holdingTorch && !member.hasShield ? 'empty' : ''}">${holdingTorch && !member.hasShield ? 'Lit Torch' : member.hasShield ? esc(shieldLabel) : isHireling ? 'Unavailable' : 'Empty'}</div>
            <div class="sheet-equip-sub">${
              shieldActive
                ? `Active (+${shieldBonusTotal} AC).`
                : shieldStowedByTorch
                  ? 'Shield stowed while holding torch!'
                  : holdingTorch
                    ? `Carrying party torch${weapon.twoHanded ? ' (-2 ATK on 2H!)' : ''}.`
                    : isHireling
                      ? 'Hirelings cannot equip shields.'
                      : shieldStowedBy2H
                        ? 'Stowed while wielding 2H weapon.'
                        : member.heroClass && !CLASS_META[member.heroClass].canUseShield
                          ? `${CLASS_META[member.heroClass].label} cannot use shields.`
                          : 'Equip a shield or carry the torch.'
            }</div>
          </div>
          ${
            !isHireling
              ? `<div class="sheet-equip-actions">
                  ${
                    !this.controller.hasActiveTorchbearer() && !holdingTorch && !designatedTorchCarrier
                      ? `<button type="button" class="btn btn-sm ${hasAnyTorch ? 'btn-gold' : ''}" data-action="set-torch-carrier" data-member-id="${member.id}" ${hasAnyTorch ? '' : 'disabled'} title="${hasAnyTorch ? `Have ${esc(member.name)} carry the party torch in their off-hand` : 'No torches available'}">Hold Torch</button>`
                      : ''
                  }
                  ${member.hasShield ? `<button type="button" class="btn btn-sm" data-action="unequip-slot" data-slot="shield" data-member-id="${member.id}">Unequip</button>` : ''}
                </div>`
              : ''
          }
        </div>

        <div class="sheet-equip-slot ${isHireling ? 'hireling-locked' : ''}">
          <div>
            <div class="sheet-equip-kicker">
              <span>Backup [Q]</span>
              ${backup ? `<span class="sheet-mini-tag" title="Weapon Mastery Type">${esc(WEAPONS[getMasteryWeaponKey(backup.id)]?.name ?? backup.name)}</span>` : ''}
              ${isHireling ? '<span class="sheet-mini-tag">LOCKED</span>' : ''}
              ${backup && (member.backupWeaponMagicBonus ?? 0) > 0 ? `<span class="sheet-mini-tag magic">+${member.backupWeaponMagicBonus}</span>` : ''}
            </div>
            <div class="sheet-equip-name ${!backupLabel ? 'empty' : ''}">${backupLabel ? esc(backupLabel) : isHireling ? 'Unavailable' : 'Empty'}</div>
            <div class="sheet-equip-sub">${backup ? `${backup.damageDice}d${backup.damageSides}${(member.backupWeaponMagicBonus ?? 0) > 0 ? `+${member.backupWeaponMagicBonus}` : ''}${backup.range > 1 ? ` · Rng ${backup.range}` : ' · Melee'}${backup.twoHanded ? ' · 2H' : ''}` : isHireling ? 'Hirelings cannot equip backup weapons.' : 'Quick-swap weapon slot.'}</div>
            ${backup && backupWeaponTraitLabel ? `<div class="sheet-trait-line ${member.backupWeaponCursed ? 'cursed' : ''}">✦ ${esc(backupWeaponTraitLabel)}</div>` : ''}
          </div>
          ${!isHireling && backup ? `<div class="sheet-equip-actions"><button type="button" class="btn btn-sm" data-action="unequip-slot" data-slot="backup" data-member-id="${member.id}">To Pack</button></div>` : ''}
        </div>

        <div class="sheet-equip-slot ${member.armorId !== 'unarmored' ? 'active-glow' : ''}">
          <div>
            <div class="sheet-equip-kicker">
              <span>Armor</span>
              ${isHireling ? '<span class="sheet-mini-tag">FIXED</span>' : ''}
              ${member.armorId !== 'unarmored' ? `<span class="sheet-mini-tag" style="color:var(--accent-green);border-color:var(--accent-green)">AC ${armor.baseAc + (member.armorMagicBonus ?? 0)}</span>` : ''}
              ${member.armorCursed || (member.armorDisplayName && /\bcursed\b/i.test(member.armorDisplayName)) ? '<span class="pill-badge danger">CURSED</span>' : ''}
            </div>
            <div class="sheet-equip-name">${esc(armorLabel)}</div>
            <div class="sheet-equip-sub">${armor.weightCn} cn${member.armorId === 'plate' ? ' · Heavy (3 MV)' : ''}${isHireling ? ' · Fixed role armor' : ''}</div>
            ${armorTraitLabel ? `<div class="sheet-trait-line ${member.armorCursed ? 'cursed' : ''}">✦ ${esc(armorTraitLabel)}</div>` : ''}
          </div>
          ${!isHireling && member.armorId !== 'unarmored' ? `<div class="sheet-equip-actions"><button type="button" class="btn btn-sm" data-action="unequip-slot" data-slot="armor" data-member-id="${member.id}">Unequip</button></div>` : ''}
        </div>

        <div class="sheet-equip-slot ${isHireling ? 'hireling-locked' : ''}">
          <div>
            <div class="sheet-equip-kicker">
              <span>Ring</span>
              ${isHireling ? '<span class="sheet-mini-tag">LOCKED</span>' : ''}
              ${ringLabel && (member.ringBonusAc ?? 0) > 0 ? `<span class="sheet-mini-tag magic">+${member.ringBonusAc} AC</span>` : ''}
            </div>
            <div class="sheet-equip-name ${!ringLabel ? 'empty' : ''}">${ringLabel ? esc(ringLabel) : isHireling ? 'Unavailable' : 'Empty'}</div>
            <div class="sheet-equip-sub">${ringLabel ? ((member.ringBonusAc ?? 0) > 0 ? `Grants +${member.ringBonusAc} AC.` : 'Actively attuned.') : isHireling ? 'Hirelings cannot wear rings.' : 'Equip magical rings from Pack.'}</div>
            ${ringLabel && ringTraitLabel ? `<div class="sheet-trait-line">✦ ${esc(ringTraitLabel)}</div>` : ''}
          </div>
          ${!isHireling && ringLabel ? `<div class="sheet-equip-actions"><button type="button" class="btn btn-sm" data-action="unequip-slot" data-slot="ring" data-member-id="${member.id}">Unequip</button></div>` : ''}
        </div>

        <div class="sheet-equip-slot ${isHireling ? 'hireling-locked' : ''}">
          <div>
            <div class="sheet-equip-kicker">
              <span>Boots / Relic</span>
              ${isHireling ? '<span class="sheet-mini-tag">LOCKED</span>' : ''}
              ${trinketLabel && (member.trinketBonusAc ?? 0) > 0 ? `<span class="sheet-mini-tag magic">+${member.trinketBonusAc} AC</span>` : ''}
            </div>
            <div class="sheet-equip-name ${!trinketLabel ? 'empty' : ''}">${trinketLabel ? esc(trinketLabel) : isHireling ? 'Unavailable' : 'Empty'}</div>
            <div class="sheet-equip-sub">${trinketLabel ? ((member.trinketBonusAc ?? 0) > 0 ? `Grants +${member.trinketBonusAc} AC.` : 'Actively equipped.') : isHireling ? 'Hirelings cannot equip relics or boots.' : 'Utility relics &amp; boots.'}</div>
            ${trinketLabel && trinketTraitLabel ? `<div class="sheet-trait-line">✦ ${esc(trinketTraitLabel)}</div>` : ''}
          </div>
          ${!isHireling && trinketLabel ? `<div class="sheet-equip-actions"><button type="button" class="btn btn-sm" data-action="unequip-slot" data-slot="trinket" data-member-id="${member.id}">Unequip</button></div>` : ''}
        </div>
      </div>
      ${
        member.kind === 'hero' && member.heroClass
          ? `<div class="sheet-mastery-inline">
              <span><strong>Equipped Mastery:</strong> ${esc(WEAPONS[equippedMasteryKey]?.name ?? weapon.name)} — ${esc(equippedMastery.rankName)}${equippedMastery.rank > 0 ? ` (+${equippedMastery.hitBonus} Hit/+${equippedMastery.dmgBonus} Dmg${equippedMastery.critMinRoll === 19 ? ', Crit 19–20' : ''}${equippedMastery.acParryBonus ? ', +1 AC' : ''})` : ''}</span>
              ${masteryPts > 0 ? `<button type="button" class="btn btn-sm btn-gold" data-action="sheet-hero-tab" data-tab="stats">Spend ${masteryPts} Pt →</button>` : `<button type="button" class="btn btn-sm" data-action="sheet-hero-tab" data-tab="stats">All Stats →</button>`}
            </div>`
          : ''
      }
    `;

    // Stats & Train tab HTML
    const thiefSkillsHtml =
      member.heroClass === 'thief'
        ? (() => {
            const hasTools = Boolean(state.supplies.hasThievesTools);
            const onPoint = this.controller.getLeader()?.id === member.id;
            const sk = getThiefSkills(member, hasTools, onPoint);
            return `
              <div class="section-title">Classic B/X Thief Skills ${hasTools ? '<span class="pill-badge">TOOLS +15%</span>' : '<span class="pill-badge danger">NO TOOLS (LOCKPICK LOCKED)</span>'}${onPoint ? ' <span class="pill-badge">ON POINT</span>' : ''}</div>
              <div class="stat-grid">
                <div class="stat-box" title="${hasTools ? 'Open Locks with Thieves’ Tools' : 'Requires Thieves’ Tools (buy at any Town Outfitter for 25 GP)'}"><div class="k">OPEN LOCKS</div><div class="v" style="color:${hasTools ? 'var(--accent-cyan)' : 'var(--accent-red)'}">${hasTools ? `${sk.openLocksPct}%` : 'Needs Tools'}</div></div>
                <div class="stat-box"><div class="k">TRAPS</div><div class="v" style="color:var(--accent-gold)">${sk.findRemoveTrapsPct}%</div></div>
                <div class="stat-box"><div class="k">STEALTH [X]</div><div class="v" style="color:#c89bff">${sk.stealthPct}%</div></div>
                <div class="stat-box"><div class="k">PICK POCKET</div><div class="v" style="color:var(--accent-gold)">${sk.pickPocketsPct}%</div></div>
                <div class="stat-box"><div class="k">HEAR NOISE</div><div class="v">${sk.hearNoiseIn6}-in-6</div></div>
                <div class="stat-box"><div class="k">BACKSTAB</div><div class="v" style="color:var(--accent-orange)">×${sk.backstabMult} DMG</div></div>
              </div>
            `;
          })()
        : '';

    const statsTabHtml = `
      <div class="section-title">1981 B/X Ability Scores</div>
      <div class="stat-grid">
        ${(() => {
          const effStr = getEffectiveStr(member);
          const strBoosted = effStr > member.abilities.str;
          return `<div class="stat-box" ${strBoosted ? `title="Base STR ${member.abilities.str} boosted to ${effStr} by equipped magic gear"` : ''}><div class="k">STR${strBoosted ? ' ★' : ''}</div><div class="v"${strBoosted ? ' style="color:var(--accent-gold);"' : ''}>${effStr} (${formatMod(abilityMod(effStr))})</div></div>`;
        })()}
        <div class="stat-box"><div class="k">INT</div><div class="v">${member.abilities.int} (${formatMod(abilityMod(member.abilities.int))})</div></div>
        <div class="stat-box"><div class="k">WIS</div><div class="v">${member.abilities.wis} (${formatMod(abilityMod(member.abilities.wis))})</div></div>
        <div class="stat-box"><div class="k">CON</div><div class="v">${member.abilities.con} (${formatMod(abilityMod(member.abilities.con))})</div></div>
        <div class="stat-box"><div class="k">DEX</div><div class="v">${member.abilities.dex} (${formatMod(abilityMod(member.abilities.dex))})</div></div>
        <div class="stat-box"><div class="k">CHA</div><div class="v">${member.abilities.cha} (${formatMod(abilityMod(member.abilities.cha))})</div></div>
      </div>

      <div class="section-title">5 Classic Saving Throws (d20 &gt;= target)</div>
      <div class="save-grid">
        <div class="save-box"><div class="k">POISON</div><div class="v">${saves.deathPoison}</div></div>
        <div class="save-box"><div class="k">WANDS</div><div class="v">${saves.wands}</div></div>
        <div class="save-box"><div class="k">PARALYZE</div><div class="v">${saves.paralysisStone}</div></div>
        <div class="save-box"><div class="k">BREATH</div><div class="v">${saves.breath}</div></div>
        <div class="save-box"><div class="k">SPELLS</div><div class="v">${saves.spells}</div></div>
      </div>

      ${thiefSkillsHtml}
      ${masteryHtml}
    `;

    // Origin, Bio & Personal Chronicle tab HTML
    const originTabHtml = hasOriginTab
      ? (() => {
          const origDef = getBackstoryDef(member.backstoryId);
          const bondStatus = this.controller.getHeroBondStatus(member);
          const isEditingBio = this.editingBioMemberId === member.id;
          const bioSection = isEditingBio
            ? `
              <textarea id="hero-bio-editor" class="title-textarea" rows="3" maxlength="240" placeholder="Write this hero's backstory...">${esc(member.bio ?? '')}</textarea>
              <div style="display:flex;gap:5px;justify-content:flex-end;">
                <button type="button" class="btn btn-sm" data-action="sheet-reroll-bio" data-member-id="${member.id}" title="Roll a fresh OSR backstory for this origin">🎲 Reroll</button>
                <button type="button" class="btn btn-sm" data-action="sheet-cancel-bio">Cancel</button>
                <button type="button" class="btn btn-sm btn-gold" data-action="sheet-save-bio" data-member-id="${member.id}">Save Bio</button>
              </div>`
            : `<div style="font-size:12px;color:#e6d7b0;font-style:italic;line-height:1.45;">“${esc(member.bio ?? 'A frontier adventurer testing their luck against the dark.')}”</div>`;

          const bondHtml = bondStatus
            ? (() => {
                const pct = Math.min(100, Math.round((bondStatus.current / Math.max(1, bondStatus.target)) * 100));
                return `
                  <div class="sheet-bond-box">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;">
                      <span style="font-weight:700;color:${bondStatus.fulfilled ? '#69e38a' : '#ffd859'};">${bondStatus.def.icon} Ambition: ${esc(bondStatus.def.title)}</span>
                      <span class="pill-badge" style="${bondStatus.fulfilled ? 'border-color:#69e38a;color:#9ef2b4;' : ''}">${bondStatus.fulfilled ? '★ FULFILLED' : `${bondStatus.current} / ${bondStatus.target}`}</span>
                    </div>
                    <div class="sheet-bond-bar"><div class="sheet-bond-fill ${bondStatus.fulfilled ? 'done' : ''}" style="inline-size:${pct}%;"></div></div>
                    <div style="font-size:10.5px;color:#9fb6d4;">${esc(bondStatus.def.description)}</div>
                  </div>`;
              })()
            : '';

          const chronEntries = member.chronicle ?? [];
          const chronHtml =
            chronEntries.length > 0
              ? `
                <div style="margin-top:4px;">
                  <div class="section-title">Personal Chronicle (${chronEntries.length})</div>
                  <div class="sheet-chronicle-list" style="max-block-size:160px;">
                    ${[...chronEntries]
                      .reverse()
                      .map((c) => `<div><span style="color:#ffd859;">Day ${c.day}:</span> ${esc(c.text)}</div>`)
                      .join('')}
                  </div>
                </div>`
              : `<div class="town-row-sub">No major chronicle deeds recorded yet.</div>`;

          return `
            <div class="sheet-origin-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span style="font-weight:700;font-size:12.5px;color:#ffd859;">${origDef ? `${origDef.icon} ${esc(origDef.title)}` : '📜 Frontier Origin'}</span>
                  ${origDef ? `<span class="pill-badge" title="Active Origin Perk">${esc(origDef.perkSummary)}</span>` : ''}
                </div>
                ${
                  !isEditingBio
                    ? `<div style="display:flex;gap:4px;">
                        <button type="button" class="btn btn-sm" data-action="sheet-reroll-bio" data-member-id="${member.id}" title="Roll another backstory for this origin">🎲</button>
                        <button type="button" class="btn btn-sm" data-action="sheet-edit-bio" data-member-id="${member.id}">Edit Bio</button>
                      </div>`
                    : ''
                }
              </div>
              ${bioSection}
              ${bondHtml}
              <div class="town-row-sub" style="color:#b8d4f0;">Delves Survived: ${member.delvesSurvived ?? 0}${member.bossKills ? ` · Bosses Felled: ${member.bossKills}` : ''}${member.scars && member.scars.length > 0 ? ` · Scars: ${esc(member.scars.join(', '))}` : ''}</div>
              ${member.heroClass ? `<div class="town-row-sub">${esc(CLASS_META[member.heroClass].signatureSummary)}</div>` : ''}
            </div>
            ${chronHtml}
          `;
        })()
      : '';

    // Supplies tab grid + compact persistent summary footer
    const torchCap = getMaxTorchCapacity(state);
    const s = state.supplies;
    const holyVials = s.holyWaterVials ?? 0;
    const supplyActionBtns = (
      kind: 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water',
      count: number
    ): string => {
      if (isTown) {
        const p1 = this.controller.getSupplySellPrice(kind, 1);
        const p5 = this.controller.getSupplySellPrice(kind, 5);
        return `
          <div class="supply-sell-pair">
            <button type="button" class="btn btn-sm" data-action="sell-supply" data-supply="${kind}" data-qty="1" ${count >= 1 ? '' : 'disabled'}>Sell -1 (+${p1}g)</button>
            <button type="button" class="btn btn-sm" data-action="sell-supply" data-supply="${kind}" data-qty="5" ${count >= 5 ? '' : 'disabled'}>Sell -5 (+${p5}g)</button>
          </div>
        `;
      }
      return `
        <div class="supply-sell-pair">
          <button type="button" class="btn btn-sm btn-danger" data-action="drop-supply" data-supply="${kind}" data-qty="1" ${count >= 1 ? '' : 'disabled'}>Drop -1</button>
          <button type="button" class="btn btn-sm btn-danger" data-action="drop-supply" data-supply="${kind}" data-qty="5" ${count >= 5 ? '' : 'disabled'}>Drop -5</button>
        </div>
      `;
    };
    const tools: string[] = [];
    if (s.hasTenFootPole) tools.push('10\' Pole (40 cn)');
    if (s.hasThievesTools) tools.push("Thieves' Tools (10 cn)");
    if (s.hasCrowbar) tools.push('Crowbar (20 cn)');

    const soloScoutSheet = this.controller.getSoloScout();
    const haulSheet = getEffectiveCarriedHaul(state);
    const haulSheetGp = getHaulGpValue(haulSheet);
    const haulSheetCn = getHaulWeightCn(haulSheet);
    const droppableCoinsCn = soloScoutSheet
      ? Math.min(haulSheetCn, state.soloHaulCn ?? haulSheetCn)
      : haulSheetCn + Math.max(0, Math.round(state.treasuryGp || 0));
    const lowCoinTypes = (haulSheet.cp > 0 ? 1 : 0) + (haulSheet.sp > 0 ? 1 : 0) + (haulSheet.ep > 0 ? 1 : 0);
    const denomDropBtns = [
      haulSheet.cp > 0
        ? `<button type="button" class="btn btn-sm btn-danger" data-action="drop-denom" data-denom="cp" title="Set all ${haulSheet.cp.toLocaleString()} copper pieces (${Math.round(haulSheet.cp / 100)} GP · ${haulSheet.cp.toLocaleString()} cn) onto the floor">Drop ${haulSheet.cp.toLocaleString()} cp</button>`
        : '',
      haulSheet.sp > 0
        ? `<button type="button" class="btn btn-sm btn-danger" data-action="drop-denom" data-denom="sp" title="Set all ${haulSheet.sp.toLocaleString()} silver pieces (${Math.round(haulSheet.sp / 10)} GP · ${haulSheet.sp.toLocaleString()} cn) onto the floor">Drop ${haulSheet.sp.toLocaleString()} sp</button>`
        : '',
      haulSheet.ep > 0
        ? `<button type="button" class="btn btn-sm" data-action="drop-denom" data-denom="ep" title="Set all ${haulSheet.ep.toLocaleString()} electrum pieces (${Math.round(haulSheet.ep / 2)} GP · ${haulSheet.ep.toLocaleString()} cn) onto the floor">Drop ${haulSheet.ep.toLocaleString()} ep</button>`
        : '',
      lowCoinTypes >= 2
        ? `<button type="button" class="btn btn-sm btn-danger" data-action="drop-denom" data-denom="low_coins" title="Set all cp/sp/ep onto the floor (keeps gp, pp, gems &amp; jewelry!)">Drop CP/SP/EP</button>`
        : '',
    ].filter(Boolean);
    const haulBreakdownLine =
      haulSheetCn > 0
        ? `${esc(formatHaulSummary(haulSheet))}${!soloScoutSheet && state.treasuryGp > 0 ? ` · Purse ${state.treasuryGp.toLocaleString()} gp` : ''}`
        : state.treasuryGp > 0 && !soloScoutSheet
          ? `Town Purse ${state.treasuryGp.toLocaleString()} gp (${state.treasuryGp.toLocaleString()} cn)`
          : 'No loose coins or gems carried';
    const coinDropCardHtml = !isTown
      ? `<div class="sheet-supply-card" style="grid-column:1 / -1;">
          <div style="flex:1;min-width:0;">
            <div class="town-row-title">💰 Delve Purse: ${(haulSheetGp + (soloScoutSheet ? 0 : state.treasuryGp)).toLocaleString()} GP (${droppableCoinsCn.toLocaleString()} cn)${soloScoutSheet ? ` · ${esc(soloScoutSheet.name)}` : ''}</div>
            <div class="town-row-sub">${haulBreakdownLine}</div>
            <div class="town-row-sub">${state.world.currentLocation.kind === 'dungeon' ? 'Shedding drops lowest-value coins first (cp → sp → ep → gp) into a pickupable floor Coin Stash!' : 'Gems weigh 1 cn, Jewelry 10 cn, PP 5 GP/cn, Coins 1 cn each.'}</div>
          </div>
          <div class="sheet-equip-actions" style="flex-direction:column;align-items:flex-end;gap:4px;">
            ${denomDropBtns.length > 0 ? `<div class="supply-sell-pair">${denomDropBtns.join('')}</div>` : ''}
            <div class="supply-sell-pair">
              <button type="button" class="btn btn-sm ${state.skipLowCoins ? 'btn-gold' : ''}" data-action="toggle-skip-low-coins" title="When ON, auto-looting chests &amp; hoards leaves copper &amp; silver behind">Skip CP/SP: ${state.skipLowCoins ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm" data-action="drop-gold" data-qty="250" ${droppableCoinsCn >= 1 ? '' : 'disabled'}>Stash -250cn</button>
              <button type="button" class="btn btn-sm btn-gold" data-action="drop-gold" data-qty="all" ${droppableCoinsCn >= 1 ? '' : 'disabled'}>Stash All</button>
            </div>
          </div>
        </div>`
      : '';

    const suppliesGridHtml = `
      <div class="sheet-supplies-grid">
        ${coinDropCardHtml}
        <div class="sheet-supply-card ${s.torches > torchCap ? 'warn' : ''}">
          <div>
            <div class="town-row-title">🔥 Torches: ${s.torches}/${torchCap}${s.torches > torchCap ? ' (OVER)' : ''}</div>
            <div class="town-row-sub">${s.torches * 30} cn · Lit: ${s.torchTurnsLeft}T</div>
          </div>
          <div class="sheet-equip-actions">${supplyActionBtns('torch', s.torches)}</div>
        </div>
        <div class="sheet-supply-card">
          <div>
            <div class="town-row-title">🍖 Iron Rations: ${s.rations}</div>
            <div class="town-row-sub">For [C] Field Camps &amp; Travel (0 cn)</div>
          </div>
          <div class="sheet-equip-actions">${supplyActionBtns('rations', s.rations)}</div>
        </div>
        <div class="sheet-supply-card">
          <div>
            <div class="town-row-title">🫙 Oil Flasks: ${s.oilFlasks}</div>
            <div class="town-row-sub">${s.oilFlasks * 10} cn (10 cn each)</div>
          </div>
          <div class="sheet-equip-actions">${supplyActionBtns('oil', s.oilFlasks)}</div>
        </div>
        <div class="sheet-supply-card">
          <div>
            <div class="town-row-title">📌 Iron Spikes: ${s.ironSpikes}</div>
            <div class="town-row-sub">${s.ironSpikes * 5} cn (5 cn each)</div>
          </div>
          <div class="sheet-equip-actions">${supplyActionBtns('spikes', s.ironSpikes)}</div>
        </div>
        ${
          holyVials > 0
            ? `<div class="sheet-supply-card">
                <div>
                  <div class="town-row-title">💧 Holy Water: ${holyVials}</div>
                  <div class="town-row-sub">${holyVials * 10} cn (vs Undead)</div>
                </div>
                <div class="sheet-equip-actions">${supplyActionBtns('holy_water', holyVials)}</div>
              </div>`
            : ''
        }
        ${
          (s.heartyRations ?? 0) > 0
            ? `<div class="sheet-supply-card warn">
                <div class="town-row-title">🥧 Hearty Rations: ${s.heartyRations}</div>
                <div class="town-row-sub">Auto-used on Camp (+1d6+1 HP · 0 cn)</div>
              </div>`
            : ''
        }
        ${
          (s.waterproofPitchCharges ?? 0) > 0
            ? `<div class="sheet-supply-card warn">
                <div class="town-row-title">🕯️ Torch Pitch: ${s.waterproofPitchCharges}</div>
                <div class="town-row-sub">Protects lit torch from water/pits (0 cn)</div>
              </div>`
            : ''
        }
        ${
          s.floatingDiscActive
            ? `<div class="sheet-supply-card accent">
                <div class="town-row-title">✨ Floating Disc (Active)</div>
                <div class="town-row-sub">Carries ${enc.discStoredCn.toLocaleString()}/${enc.discCapacityCn.toLocaleString()} cn off-encumbrance (0 cn on party)</div>
              </div>`
            : ''
        }
        ${
          s.hasPackMule
            ? `<div class="sheet-supply-card accent">
                <div class="town-row-title">🐴 Pack Mule (Active)</div>
                <div class="town-row-sub">Carries ${enc.muleStoredCn.toLocaleString()}/${enc.muleCapacityCn.toLocaleString()} cn off-encumbrance (0 cn on party) &amp; +2 torch cap</div>
              </div>`
            : ''
        }
        ${
          tools.length > 0
            ? `<div class="sheet-supply-card" style="grid-column:1 / -1;">
                <div class="town-row-title">🧰 Delving Tools</div>
                <div class="town-row-sub">${esc(tools.join(' · '))}</div>
              </div>`
            : ''
        }
      </div>
    `;

    const totalRations = s.rations + (s.heartyRations ?? 0);
    const suppliesFooterHtml =
      this.sheetPackFilter !== 'supplies'
        ? `
          <div class="sheet-supplies-footer">
            <div class="sheet-supplies-chips">
              <span class="sheet-supply-chip ${s.torches === 0 && s.torchTurnsLeft === 0 ? 'danger' : s.torches > torchCap ? 'warn' : ''}">🔥 ${s.torches}/${torchCap} (${s.torchTurnsLeft}T)</span>
              <span class="sheet-supply-chip ${totalRations === 0 ? 'danger' : totalRations <= living.length ? 'warn' : ''}">🍖 ${totalRations} Rations</span>
              <span class="sheet-supply-chip">🫙 ${s.oilFlasks} Oil</span>
              <span class="sheet-supply-chip">📌 ${s.ironSpikes} Spikes</span>
              ${holyVials > 0 ? `<span class="sheet-supply-chip">💧 ${holyVials} Holy</span>` : ''}
              ${tools.length > 0 ? `<span class="sheet-supply-chip">🧰 ${tools.length} Tools</span>` : ''}
            </div>
            <button type="button" class="btn btn-sm" data-action="sheet-pack-filter" data-filter="supplies">${isTown ? 'Sell / Manage →' : 'Manage →'}</button>
          </div>
        `
        : '';

    // Active Hero Vitals Card (HP bar + XP bar + Level-Up CTA + 4 Combat Stat Pills)
    const memberHpPct = Math.max(0, Math.min(100, Math.round((member.hp / Math.max(1, member.maxHp)) * 100)));
    const memberHpCls = hpBarClass(member.hp, member.maxHp);
    const memberXp = xpProgressFor(member);
    const activeAc = getMemberAc(member, false, 0, holdingTorch);
    const activeAtk = formatMod(getMemberAttackBonus(member, false, holdingTorch));
    const dmgSummary = `${weapon.damageDice}d${weapon.damageSides}${member.weaponMagicBonus ? `+${member.weaponMagicBonus}` : ''}`;

    const levelUpBannerHtml = memberXp.ready
      ? isTown
        ? `<div class="sheet-lvl-banner">
            <span><strong>★ Ready for Level ${member.level + 1}!</strong> Train now to roll HD &amp; unlock new abilities.</span>
            <button type="button" class="btn btn-sm btn-gold" data-action="level-up" data-member-id="${member.id}">★ LEVEL UP NOW!</button>
          </div>`
        : `<div class="sheet-lvl-banner">
            <span><strong>★ Level ${member.level + 1} Ready!</strong> Return to any Town to train and level up.</span>
            <span class="pill-badge">TOWN ONLY</span>
          </div>`
      : '';

    const heroVitalsHtml = `
      <div class="sheet-vitals-card">
        <div class="sheet-vitals-top">
          <img class="sheet-vitals-portrait" src="${this.portraitFor(member)}" alt="${esc(member.name)}" />
          <div class="sheet-vitals-head">
            <div class="sheet-vitals-title">
              <span>${esc(member.name)}${member.epithet ? ` <span style="color:#ffd859;">${esc(member.epithet)}</span>` : ''}</span>
              ${member.blessedDelve ? '<span class="sheet-mini-tag gold">BLESSED</span>' : ''}
              ${member.poisoned ? '<span class="sheet-mini-tag danger">POISONED</span>' : ''}
              ${member.diseased ? '<span class="sheet-mini-tag danger">DISEASED</span>' : ''}
            </div>
            <div class="sheet-vitals-sub">${esc(getClassTitle(member))} · Level ${member.level}${holdingTorch ? ' · 🔥 Holding Torch' : ''}</div>
          </div>
          ${
            isTown && member.kind === 'hireling'
              ? `<button type="button" class="btn btn-sm btn-danger" data-action="dismiss-member" data-member-id="${member.id}" title="Dismiss this hireling in town">Dismiss</button>`
              : ''
          }
        </div>
        <div class="sheet-bars-stack">
          <div class="sheet-bar-group">
            <div class="sheet-bar-label">
              <span>HP</span>
              <strong>${member.hp} / ${member.maxHp}</strong>
            </div>
            <div class="sheet-bar-track"><div class="sheet-bar-fill ${memberHpCls}" style="inline-size:${memberHpPct}%"></div></div>
          </div>
          <div class="sheet-bar-group">
            <div class="sheet-bar-label">
              <span>${member.kind === 'hero' ? 'XP' : 'LOYALTY'}</span>
              <strong style="color:${memberXp.ready ? '#ffe370' : '#d5e4f7'};">${member.kind === 'hero' ? (memberXp.max ? 'MAX LV' : `${member.xp.toLocaleString()} / ${member.nextLevelXp.toLocaleString()}`) : `${member.morale ?? 8} / 12`}</strong>
            </div>
            <div class="sheet-bar-track"><div class="sheet-bar-fill ${memberXp.ready ? 'xp-ready' : 'xp'}" style="inline-size:${member.kind === 'hero' ? memberXp.pct : Math.min(100, Math.round(((member.morale ?? 8) / 12) * 100))}%"></div></div>
          </div>
        </div>
        ${levelUpBannerHtml}
        <div class="sheet-stat-pills">
          <div class="sheet-stat-pill"><div class="k">AC</div><div class="v">${activeAc}</div></div>
          <div class="sheet-stat-pill"><div class="k">ATK</div><div class="v">${activeAtk}</div></div>
          <div class="sheet-stat-pill"><div class="k">DMG</div><div class="v">${dmgSummary}</div></div>
          <div class="sheet-stat-pill"><div class="k">MV</div><div class="v">${member.maxMoves}</div></div>
        </div>
      </div>
    `;

    const activeLeftTabHtml =
      this.sheetHeroTab === 'gear'
        ? equipmentGridHtml
        : this.sheetHeroTab === 'stats'
          ? statsTabHtml
          : this.sheetHeroTab === 'spells'
            ? spellbookHtml
            : originTabHtml;

    const prevLeftScroll = this.dialogEl.open
      ? (this.dialogEl.querySelector<HTMLElement>('.sheet-pane-left .sheet-pane-scroll')?.scrollTop ?? 0)
      : 0;
    const prevRightScroll = this.dialogEl.open
      ? (this.dialogEl.querySelector<HTMLElement>('.sheet-pane-right .sheet-pane-scroll')?.scrollTop ?? 0)
      : 0;

    const bankedGp = state.bankedGp ?? 0;
    const goldDisplay = isTown && bankedGp > 0
      ? `${state.carriedGp.toLocaleString()}g (+${bankedGp.toLocaleString()}g bank)`
      : `${(state.carriedGp + state.treasuryGp).toLocaleString()}g`;

    const sheetAuxParts = [
      enc.discCapacityCn > 0 ? `Floating Disc ${enc.discStoredCn.toLocaleString()}/${enc.discCapacityCn.toLocaleString()} cn` : '',
      enc.muleCapacityCn > 0 ? `Pack Mule ${enc.muleStoredCn.toLocaleString()}/${enc.muleCapacityCn.toLocaleString()} cn` : '',
      enc.bagCapacityCn > 0 ? `Bag of Holding ${enc.bagStoredCn.toLocaleString()}/${enc.bagCapacityCn.toLocaleString()} cn` : '',
    ].filter(Boolean);
    const sheetLoadTip = `Party Encumbrance (${enc.tier.toUpperCase()}): 1 GP = 1 cn${sheetAuxParts.length > 0 ? ` · Offloaded: ${sheetAuxParts.join(' · ')}` : ''}`;

    this.dialogEl.innerHTML = `
      <div class="dialog-shell">
        <div class="panel-header sheet-header">
          <span>🎒 PARTY &amp; PACK</span>
          <div class="sheet-header-right">
            <div class="sheet-load-pill ${encTierCls}" title="${esc(sheetLoadTip)}">
              <span>Load ${enc.loadCn}/${enc.capacityCn} cn</span>
              <div class="sheet-load-bar"><div class="sheet-load-fill ${encTierCls}" style="inline-size:${encPct}%"></div></div>
              <span style="color:#ffd859;">${goldDisplay}</span>
            </div>
            ${dropExcessGpBtn}
            <button type="button" class="btn btn-sm" data-action="close-sheet">Close [Esc]</button>
          </div>
        </div>

        <div class="sheet-roster-strip">
          ${rosterHtml}
        </div>

        ${noticeHtml}

        <div class="mobile-pane-tabs" role="tablist" aria-label="Party and Pack View">
          <button type="button" class="btn btn-sm ${this.mobileSheetPane === 'hero' ? 'active btn-gold' : ''}" data-action="mobile-sheet-pane" data-pane="hero">🧙 ${esc(member.name)}</button>
          <button type="button" class="btn btn-sm ${this.mobileSheetPane === 'pack' ? 'active btn-gold' : ''}" data-action="mobile-sheet-pane" data-pane="pack">🎒 Pack (${state.pack.length})</button>
        </div>

        <div class="sheet-workspace">
          <div class="sheet-pane sheet-pane-left ${this.mobileSheetPane === 'pack' ? 'mobile-pane-hidden' : ''}">
            ${heroVitalsHtml}
            <div class="sheet-subtabs" role="tablist">
              <button type="button" class="sheet-subtab ${this.sheetHeroTab === 'gear' ? 'active' : ''}" data-action="sheet-hero-tab" data-tab="gear">⚔ Gear</button>
              <button type="button" class="sheet-subtab ${this.sheetHeroTab === 'stats' ? 'active' : ''}" data-action="sheet-hero-tab" data-tab="stats">📊 Stats &amp; Train${masteryPts > 0 ? ` <span class="sheet-mini-tag gold">+${masteryPts}</span>` : ''}</button>
              ${hasSpellsTab ? `<button type="button" class="sheet-subtab ${this.sheetHeroTab === 'spells' ? 'active' : ''}" data-action="sheet-hero-tab" data-tab="spells">✨ Spells (${member.spellsRemaining.length}/${maxSlots})</button>` : ''}
              ${hasOriginTab ? `<button type="button" class="sheet-subtab ${this.sheetHeroTab === 'origin' ? 'active' : ''}" data-action="sheet-hero-tab" data-tab="origin">📜 Origin &amp; Bio</button>` : ''}
            </div>
            <div class="sheet-pane-scroll">
              ${activeLeftTabHtml}
            </div>
          </div>

          <div class="sheet-pane sheet-pane-right ${this.mobileSheetPane === 'hero' ? 'mobile-pane-hidden' : ''}">
            <div class="sheet-pack-top">
              <div class="sheet-pack-title-row">
                <span class="sheet-pack-title">${this.sheetPackFilter === 'supplies' ? 'Supplies' : 'Pack'}</span>
                <span class="sheet-pack-context">${this.sheetPackFilter === 'supplies' ? (isTown ? 'Sell extra supplies or check tools' : 'Drop heavy supplies to shed load') : `Applies to ${esc(member.name)}${memberWounded ? ' · Wounded!' : ''}`}</span>
              </div>
              <div class="sheet-pack-filters">
                <button type="button" class="sheet-filter-pill ${this.sheetPackFilter === 'all' ? 'active' : ''}" data-action="sheet-pack-filter" data-filter="all">All (${packCounts.all})</button>
                <button type="button" class="sheet-filter-pill ${this.sheetPackFilter === 'gear' ? 'active' : ''}" data-action="sheet-pack-filter" data-filter="gear">Gear (${packCounts.gear})</button>
                <button type="button" class="sheet-filter-pill ${this.sheetPackFilter === 'potions' ? 'active' : ''}" data-action="sheet-pack-filter" data-filter="potions">Potions (${packCounts.potions})</button>
                <button type="button" class="sheet-filter-pill ${this.sheetPackFilter === 'scrolls' ? 'active' : ''}" data-action="sheet-pack-filter" data-filter="scrolls">Scrolls (${packCounts.scrolls})</button>
                <button type="button" class="sheet-filter-pill ${this.sheetPackFilter === 'relics' ? 'active' : ''}" data-action="sheet-pack-filter" data-filter="relics">Relics (${packCounts.relics})</button>
                <button type="button" class="sheet-filter-pill ${this.sheetPackFilter === 'supplies' ? 'active' : ''}" data-action="sheet-pack-filter" data-filter="supplies">Supplies</button>
              </div>
            </div>
            <div class="sheet-pane-scroll">
              ${
                this.sheetPackFilter === 'supplies'
                  ? suppliesGridHtml
                  : `${!isTown && droppableCoinsCn > 0 ? `<div style="margin-bottom:8px;">${coinDropCardHtml}</div>` : ''}${packHtml}`
              }
            </div>
            ${suppliesFooterHtml}
          </div>
        </div>
      </div>
    `;

    if (prevLeftScroll > 0) {
      const nextLeft = this.dialogEl.querySelector<HTMLElement>('.sheet-pane-left .sheet-pane-scroll');
      if (nextLeft) nextLeft.scrollTop = prevLeftScroll;
    }
    if (prevRightScroll > 0) {
      const nextRight = this.dialogEl.querySelector<HTMLElement>('.sheet-pane-right .sheet-pane-scroll');
      if (nextRight) nextRight.scrollTop = prevRightScroll;
    }
  }

  // ---------------------------------------------------------------------------
  // Delegated Click Events
  // ---------------------------------------------------------------------------

  private bindDelegatedEvents(): void {
    this.dialogueEl.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.controller.closeDialogue();
    });

    this.serviceEl.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.controller.closeServiceDialog(false);
    });

    document.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!target) return;
      const action = target.dataset.action;

      switch (action) {
        case 'new-campaign':
          if (window.confirm('Start a brand-new world seed & fresh campaign?')) {
            this.controller.startNewCampaign();
          }
          break;
        case 'toggle-bgm':
          music.toggleMute();
          if (!music.muted) {
            music.syncToGameState(this.controller.state);
          }
          this.render();
          if (this.mobileMenuEl.open) this.renderMobileMenuDialog();
          break;
        case 'toggle-sfx':
          sfx.toggleMute();
          this.render();
          if (this.mobileMenuEl.open) this.renderMobileMenuDialog();
          break;
        case 'test-sfx':
          if (sfx.muted || sfx.volume <= 0) {
            sfx.setVolume(0.7);
            this.render();
            if (this.mobileMenuEl.open) this.renderMobileMenuDialog();
          }
          sfx.play('chest');
          break;
        case 'toggle-crt':
          this.onToggleCrt?.();
          this.render();
          if (this.mobileMenuEl.open) this.renderMobileMenuDialog();
          break;
        case 'toggle-glsl':
          this.onToggleShaderFx?.();
          this.render();
          if (this.mobileMenuEl.open) this.renderMobileMenuDialog();
          break;
        case 'open-save-manager':
          if (this.mobileMenuEl.open) this.mobileMenuEl.close();
          void this.openSaveManagerDialog();
          break;
        case 'open-feedback':
          if (this.mobileMenuEl.open) this.mobileMenuEl.close();
          this.onOpenFeedback?.();
          break;
        case 'open-title':
          if (this.mobileMenuEl.open) this.mobileMenuEl.close();
          if (this.chronicleEl.open) this.chronicleEl.close();
          if (this.dialogEl.open) this.dialogEl.close();
          this.onOpenTitleScreen?.();
          break;
        case 'sm-load-slot': {
          const slot = Number(target.dataset.slot) as SaveSlotId;
          if (slot >= 1 && slot <= 3) {
            void this.controller.loadFromSlot(slot).then((ok) => {
              if (ok) {
                if (this.chronicleEl.open) this.chronicleEl.close();
              } else {
                void this.openSaveManagerDialog(`Could not load Save Slot ${slot}.`);
              }
            });
          }
          break;
        }
        case 'sm-save-here': {
          const slot = Number(target.dataset.slot) as SaveSlotId;
          if (slot >= 1 && slot <= 3) {
            saveStore.setActiveSlot(slot);
            void saveStore.saveToSlot(slot, this.controller.state).then(() => {
              this.controller.snapshotSafeTownBackup();
              this.render();
              void this.openSaveManagerDialog(`Saved current expedition to Slot ${slot} (now active)!`);
            });
          }
          break;
        }
        case 'sm-snapshot-backup': {
          this.controller.snapshotSafeTownBackup();
          void this.openSaveManagerDialog(
            `Created Safe-Town Rollback snapshot for Slot ${saveStore.getActiveSlot()} (Day ${this.controller.state.world.day}).`
          );
          break;
        }
        case 'sm-restore-backup': {
          const slot = Number(target.dataset.slot) as SaveSlotId;
          if (slot >= 1 && slot <= 3) {
            if (!window.confirm(`Rollback Slot ${slot} to its last Safe-Town Backup snapshot?`)) break;
            void this.controller.restoreSafeTownBackup(slot).then((ok) => {
              if (ok) {
                if (this.chronicleEl.open) this.chronicleEl.close();
              } else {
                void this.openSaveManagerDialog(`No Safe-Town Backup found for Slot ${slot}.`);
              }
            });
          }
          break;
        }
        case 'sm-open-saves-folder': {
          const bridge = getDesktopBridge();
          if (bridge) void bridge.openSavesFolder();
          break;
        }
        case 'desktop-quit': {
          const bridge = getDesktopBridge();
          if (bridge) void bridge.quit();
          break;
        }
        case 'sm-copy-code': {
          void encodeSaveCode(this.controller.state).then(async (code) => {
            saveStore.markExported(this.controller.state.world.day);
            let copied = false;
            try {
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(code);
                copied = true;
              }
            } catch {
              copied = false;
            }
            const kb = (code.length / 1024).toFixed(1);
            await this.openSaveManagerDialog(
              copied
                ? `Copied compressed Save Code (${kb} KB) to clipboard! Also shown below.`
                : `Generated compressed Save Code (${kb} KB) below — select & copy it!`,
              code
            );
            this.render();
          });
          break;
        }
        case 'sm-apply-code': {
          const ta = document.getElementById('sm-save-code-box') as HTMLTextAreaElement | null;
          const raw = ta?.value ?? '';
          const slot = saveStore.getActiveSlot();
          void decodeSaveCode(raw).then((decoded) => {
            if (decoded) {
              this.controller.applyLoadedCampaign(
                decoded,
                slot,
                `Loaded campaign from Save Code into Slot ${slot}!`
              );
              this.controller.snapshotSafeTownBackup();
              if (this.chronicleEl.open) this.chronicleEl.close();
            } else {
              void this.openSaveManagerDialog(
                'Invalid or incomplete Save Code. Make sure the full TD1:... text was pasted.'
              );
            }
          });
          break;
        }
        case 'export-save': {
          const json = this.controller.exportCampaignJson();
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = buildBackupFilename(this.controller.state, saveStore.getActiveSlot());
          a.click();
          URL.revokeObjectURL(url);
          saveStore.markExported(this.controller.state.world.day);
          if (this.chronicleEl.open) {
            void this.openSaveManagerDialog(`Downloaded backup file ${a.download}!`);
          }
          this.render();
          break;
        }
        case 'import-save': {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.json,application/json';
          input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return;
            file.text().then((txt) => {
              if (this.controller.importCampaignJson(txt, saveStore.getActiveSlot())) {
                if (this.chronicleEl.open) this.chronicleEl.close();
              } else {
                window.alert('Invalid campaign JSON file.');
              }
            });
          };
          input.click();
          break;
        }
        case 'toggle-mobile-drawer':
          this.toggleMobileDrawer();
          break;
        case 'close-mobile-drawer':
          this.toggleMobileDrawer(false);
          break;
        case 'toggle-mobile-log':
          this.toggleMobileLog();
          break;
        case 'open-mobile-menu':
          this.openMobileMenu();
          break;
        case 'close-mobile-menu':
          if (this.mobileMenuEl.open) this.mobileMenuEl.close();
          break;
        case 'toggle-minimap':
          this.onToggleMinimap?.();
          this.renderMinimapToggleButton();
          if (this.mobileMenuEl.open) this.renderMobileMenuDialog();
          break;
        case 'ow-zoom-in':
          this.onZoomOverworld?.(1.3);
          break;
        case 'ow-zoom-out':
          this.onZoomOverworld?.(1 / 1.3);
          break;
        case 'ow-center-party':
          this.onCenterOverworld?.();
          break;
        case 'ow-toggle-atlas':
          this.onToggleOverworldAtlas?.();
          break;
        case 'mobile-sheet-pane': {
          const p = target.dataset.pane as 'hero' | 'pack' | undefined;
          if (p) {
            this.mobileSheetPane = p;
            this.renderSheetDialog();
          }
          break;
        }
        case 'mobile-service-pane': {
          const p = target.dataset.pane as 'main' | 'side' | undefined;
          if (p) {
            this.mobileServicePane = p;
            this.renderServiceDialog();
          }
          break;
        }
        case 'open-sheet':
          e.stopPropagation();
          this.toggleMobileDrawer(false);
          this.openCharacterSheet(target.dataset.memberId);
          break;
        case 'close-sheet':
          this.editingBioMemberId = null;
          this.dialogEl.close();
          break;
        case 'open-building-service': {
          const bid = target.dataset.buildingId as BuildingId | undefined;
          const sid = (target.dataset.stationId || null) as InteriorStationId | null;
          const npcId = target.dataset.npcId || null;
          if (bid) {
            this.toggleMobileDrawer(false);
            this.controller.openServiceDialog(bid, sid, npcId);
          }
          break;
        }
        case 'talk-npc':
          if (target.dataset.npcId) {
            this.toggleMobileDrawer(false);
            this.controller.startNpcDialogue(target.dataset.npcId, {
              monsterId: target.dataset.monsterId,
              dungeonNpcId: target.dataset.dungeonNpcId,
            });
          }
          break;
        case 'dialogue-choice': {
          const idx = Number(target.dataset.choiceIdx);
          if (!Number.isNaN(idx)) {
            this.controller.chooseDialogueOption(idx);
          }
          break;
        }
        case 'dialogue-close':
          this.controller.closeDialogue();
          break;
        case 'service-close':
          this.controller.closeServiceDialog(false);
          break;
        case 'service-back-dialogue':
          this.controller.closeServiceDialog(true);
          break;
        case 'service-station-tab': {
          const sid = target.dataset.stationId as InteriorStationId | undefined;
          if (sid) {
            this.controller.setServiceDialogStation(sid);
          }
          break;
        }
        case 'sheet-pick':
          if (target.dataset.memberId) {
            this.sheetHeroId = target.dataset.memberId;
            this.sheetShowAllMastery = false;
            this.editingBioMemberId = null;
            this.sheetNotice = null;
            this.renderSheetDialog();
          }
          break;
        case 'sheet-hero-tab': {
          const tab = target.dataset.tab as 'gear' | 'stats' | 'spells' | 'origin' | undefined;
          if (tab) {
            this.sheetHeroTab = tab;
            this.renderSheetDialog();
          }
          break;
        }
        case 'sheet-pack-filter': {
          const filter = target.dataset.filter as
            | 'all'
            | 'gear'
            | 'potions'
            | 'scrolls'
            | 'relics'
            | 'supplies'
            | undefined;
          if (filter) {
            this.sheetPackFilter = filter;
            this.renderSheetDialog();
          }
          break;
        }
        case 'sheet-toggle-mastery-all':
          this.sheetShowAllMastery = !this.sheetShowAllMastery;
          this.renderSheetDialog();
          break;
        case 'sheet-edit-bio':
          if (target.dataset.memberId) {
            this.editingBioMemberId = target.dataset.memberId;
            this.renderSheetDialog();
          }
          break;
        case 'sheet-cancel-bio':
          this.editingBioMemberId = null;
          this.renderSheetDialog();
          break;
        case 'sheet-save-bio': {
          const mid = target.dataset.memberId;
          const ta = document.getElementById('hero-bio-editor') as HTMLTextAreaElement | null;
          if (mid && ta) {
            this.controller.updateHeroBio(mid, ta.value);
          }
          this.editingBioMemberId = null;
          this.renderSheetDialog();
          break;
        }
        case 'sheet-reroll-bio': {
          const mid = target.dataset.memberId;
          if (mid) {
            this.controller.rerollHeroBio(mid);
            this.renderSheetDialog();
          }
          break;
        }
        case 'memorize-spell': {
          const memberId = target.dataset.memberId;
          const slot = Number(target.dataset.slot);
          const spell = target.dataset.spell as SpellId;
          if (memberId && !Number.isNaN(slot) && spell) {
            this.controller.setMemorizedSpell(memberId, slot, spell);
          }
          break;
        }
        case 'swap-weapon':
          if (target.dataset.memberId) {
            this.controller.swapMemberWeapon(target.dataset.memberId);
          }
          break;
        case 'swap-active-weapon': {
          const active = this.controller.getActiveCombatMember();
          if (active) this.controller.swapMemberWeapon(active.id);
          break;
        }
        case 'unequip-slot': {
          const memberId = target.dataset.memberId;
          const slot = target.dataset.slot as 'weapon' | 'backup' | 'shield' | 'armor' | 'ring' | 'trinket' | undefined;
          if (memberId && slot) {
            const res = this.controller.unequipSlotToPack(memberId, slot);
            this.sheetNotice = { text: res.message, tone: res.tone };
            this.renderSheetDialog();
          }
          break;
        }
        case 'use-pack-item':
          if (target.dataset.itemId && target.dataset.memberId) {
            const res = this.controller.useOrEquipPackItem(
              target.dataset.itemId,
              target.dataset.memberId
            );
            this.sheetNotice = { text: res.message, tone: res.tone };
            this.renderSheetDialog();
          }
          break;
        case 'copy-pack-scroll':
          if (target.dataset.itemId && target.dataset.memberId) {
            const res = this.controller.copyPackScrollToSpellbook(
              target.dataset.memberId,
              target.dataset.itemId
            );
            this.sheetNotice = { text: res.message, tone: res.tone };
            this.renderSheetDialog();
          }
          break;
        case 'copy-case-scroll': {
          const sIdx = Number(target.dataset.scrollIdx);
          if (target.dataset.memberId && !Number.isNaN(sIdx)) {
            const res = this.controller.copyCaseScrollToSpellbook(target.dataset.memberId, sIdx);
            this.sheetNotice = { text: res.message, tone: res.tone };
            this.renderSheetDialog();
          }
          break;
        }
        case 'copy-enemy-book': {
          const spId = target.dataset.spellId as SpellId | undefined;
          if (target.dataset.memberId && target.dataset.itemId && spId) {
            const res = this.controller.copyEnemySpellbookSpell(
              target.dataset.memberId,
              target.dataset.itemId,
              spId
            );
            this.sheetNotice = { text: res.message, tone: res.tone };
            this.renderSheetDialog();
          }
          break;
        }
        case 'identify-item':
          if (target.dataset.itemId) {
            this.controller.identifyPackItem(target.dataset.itemId);
          }
          break;
        case 'sell-pack-item':
          if (target.dataset.itemId) {
            this.controller.sellPackItem(target.dataset.itemId);
          }
          break;
        case 'sell-pack-batch':
          if (target.dataset.itemIds) {
            this.controller.sellPackItems(target.dataset.itemIds.split(',').filter(Boolean));
          }
          break;
        case 'drop-excess-gold':
          this.controller.dropExcessCarriedGold();
          this.renderSheetDialog();
          break;
        case 'dismiss-member':
          e.stopPropagation();
          if (target.dataset.memberId) {
            this.controller.dismissMemberInTown(target.dataset.memberId);
            if (this.dialogEl.open) {
              this.renderSheetDialog();
            }
          }
          break;
        case 'town-view': {
          const v = target.dataset.view as 'overview' | 'quests' | 'map' | undefined;
          if (v) {
            if (v === 'map') {
              this.toggleMobileDrawer(false);
              this.controller.enterOverworld();
            } else if (v === 'quests') {
              this.toggleMobileDrawer(false);
              this.openQuestJournal();
            } else if (v === 'overview' && (this.controller.getCurrentBuildingId() || this.controller.isInsideStronghold())) {
              this.controller.exitTownBuilding();
            } else {
              this.setTownView({ kind: v });
              if (window.matchMedia('(max-width: 860px)').matches) {
                this.toggleMobileDrawer(true);
              }
            }
          }
          break;
        }
        case 'town-overview-tab': {
          const t = target.dataset.tab as 'square' | 'civic' | undefined;
          if (t === 'square' || t === 'civic') {
            this.townOverviewTab = t;
            this.renderTownSidebar();
          }
          break;
        }
        case 'ow-enter-town':
          this.toggleMobileDrawer(false);
          this.controller.enterTownFromOverworld();
          break;
        case 'ow-enter-stronghold':
          this.toggleMobileDrawer(false);
          this.controller.enterStrongholdFromOverworld();
          break;
        case 'ow-descend':
          this.toggleMobileDrawer(false);
          this.controller.descendFromOverworld();
          break;
        case 'ow-poi':
          this.controller.interactOverworldPoi();
          break;
        case 'ow-roamer':
          this.controller.interactOverworldRoamer(target.dataset.roamerId);
          break;
        case 'ow-camp':
          this.openCampDialog();
          break;
        case 'camp-pick-meal': {
          const meal = target.dataset.meal as 'standard' | 'stew' | 'ale_feast' | undefined;
          if (meal) {
            this.selectedCampMeal = meal;
            this.openCampDialog();
          }
          break;
        }
        case 'camp-pick-watch':
          if (target.dataset.memberId) {
            this.selectedCampWatchId = target.dataset.memberId;
            this.openCampDialog();
          }
          break;
        case 'camp-confirm':
          if (this.chronicleEl.open) this.chronicleEl.close();
          this.controller.overworldCamp(this.selectedCampMeal, this.selectedCampWatchId ?? undefined);
          break;
        case 'ow-forage':
          this.controller.overworldForage();
          break;
        case 'ow-survey':
          this.controller.overworldSurveyHex();
          break;
        case 'ow-open-pin':
          this.openMapPinDialog();
          break;
        case 'ow-pin-pick-icon': {
          const ik = target.dataset.icon as MapPinIcon | undefined;
          if (ik) {
            this.selectedPinIcon = ik;
            const curVal = (document.getElementById('ow-pin-input') as HTMLInputElement | null)?.value ?? '';
            this.openMapPinDialog();
            const inp = document.getElementById('ow-pin-input') as HTMLInputElement | null;
            if (inp) inp.value = curVal;
          }
          break;
        }
        case 'ow-pin-save': {
          const ow = this.controller.getOverworldState();
          const val = (document.getElementById('ow-pin-input') as HTMLInputElement | null)?.value ?? '';
          if (this.chronicleEl.open) this.chronicleEl.close();
          this.controller.setOverworldMapPin(ow.partyHex.q, ow.partyHex.r, this.selectedPinIcon, val);
          break;
        }
        case 'ow-pin-remove': {
          const pid = target.dataset.pinId;
          if (this.chronicleEl.open) this.chronicleEl.close();
          if (pid) this.controller.removeOverworldMapPin(pid);
          break;
        }
        case 'codex-claim-cartography': {
          const pct = Number(target.dataset.pct ?? 0);
          if (pct > 0 && this.controller.claimCartographyMilestone(pct) && this.codexEl.open) {
            this.renderFieldCodexModal();
          }
          break;
        }
        case 'ow-stop-march':
          this.controller.cancelOverworldAutoPath();
          this.render();
          break;
        case 'ow-march-to': {
          const mq = Number(target.dataset.q);
          const mr = Number(target.dataset.r);
          if (!Number.isNaN(mq) && !Number.isNaN(mr)) {
            if (this.questsEl.open) this.questsEl.close();
            this.toggleMobileDrawer(false);
            this.controller.setOverworldAutoPath(mq, mr);
          }
          break;
        }
        case 'ow-encounter': {
          const ch = target.dataset.choice as
            | 'fight'
            | 'evade'
            | 'bribe'
            | 'friendly_accept'
            | 'dismiss'
            | undefined;
          if (ch) this.controller.resolveOverworldEncounter(ch);
          break;
        }
        case 'ow-buy-boat':
          this.controller.buyOverworldBoat();
          break;
        case 'ow-buy-sloop':
          this.controller.buyCoastalSloop();
          break;
        case 'ow-dig-cache':
          this.controller.digTreasureCache();
          break;
        case 'ow-accept-caravan': {
          const destId = target.dataset.townId;
          if (destId) this.controller.acceptCaravanContract(destId);
          break;
        }
        case 'ow-return-from-skirmish':
          this.controller.returnToOverworldFromSkirmish();
          break;
        case 'exit-building':
          this.toggleMobileDrawer(false);
          this.controller.exitTownBuilding();
          break;
        case 'select-station': {
          const sid = target.dataset.stationId as InteriorStationId | undefined;
          if (sid) {
            this.controller.selectInteriorStation(sid);
          }
          break;
        }
        case 'open-building': {
          const bid = target.dataset.buildingId as BuildingId | undefined;
          if (bid) {
            this.toggleMobileDrawer(false);
            this.controller.fastWalkToBuilding(bid);
          }
          break;
        }
        case 'town-walk-landmark': {
          const lx = Number(target.dataset.x);
          const ly = Number(target.dataset.y);
          const lbl = target.dataset.label;
          if (Number.isFinite(lx) && Number.isFinite(ly)) {
            this.toggleMobileDrawer(false);
            this.controller.walkToTownLandmark(lx, ly, lbl);
          }
          break;
        }
        case 'town-interact':
          this.controller.interactAdjacentInTown();
          break;
        case 'pass-time':
          this.controller.passTimePhase();
          break;
        case 'set-torch-carrier':
          if (target.dataset.memberId) {
            const res = this.controller.setHeroTorchCarrier(target.dataset.memberId);
            this.sheetNotice = { text: res.message, tone: res.tone };
            this.renderSheetDialog();
          }
          break;
        case 'travel-town':
          if (target.dataset.townId) {
            this.controller.travelToTown(target.dataset.townId);
            this.setTownView({ kind: 'overview' });
          }
          break;
        case 'commission-building': {
          const artisan = target.dataset.artisan as ArtisanId | undefined;
          const bid = target.dataset.buildingId as BuildingId | undefined;
          if (artisan && bid) {
            this.controller.commissionBuildingUpgrade(artisan, bid);
          }
          break;
        }
        case 'upgrade-building': {
          const bid = target.dataset.buildingId as
            | 'tavern'
            | 'outfitter'
            | 'temple'
            | 'graveyard'
            | 'watch'
            | 'apothecary'
            | 'emporium'
            | 'bank'
            | 'house'
            | undefined;
          if (bid) this.controller.upgradeBuilding(bid);
          break;
        }
        case 'bank-deposit-gp': {
          const raw = target.dataset.amount;
          const amt = raw === 'all' ? this.controller.state.treasuryGp : Number(raw);
          if (!Number.isNaN(amt)) this.controller.depositGoldToBank(amt);
          break;
        }
        case 'bank-withdraw-gp': {
          const raw = target.dataset.amount;
          const amt = raw === 'all' ? (this.controller.state.bankedGp ?? 0) : Number(raw);
          if (!Number.isNaN(amt)) this.controller.withdrawGoldFromBank(amt);
          break;
        }
        case 'rest-home':
          this.controller.restAtHome();
          break;
        case 'house-stash-item':
          if (target.dataset.itemId) {
            this.controller.stashPackItemInHouse(target.dataset.itemId);
          }
          break;
        case 'house-stash-batch':
          if (target.dataset.itemIds) {
            this.controller.stashPackItemsInHouse(target.dataset.itemIds.split(',').filter(Boolean));
          }
          break;
        case 'house-withdraw-item':
          if (target.dataset.itemId) {
            this.controller.withdrawHouseItemToPack(target.dataset.itemId);
          }
          break;
        case 'house-withdraw-batch':
          if (target.dataset.itemIds) {
            this.controller.withdrawHouseItemsToPack(target.dataset.itemIds.split(',').filter(Boolean));
          }
          break;
        case 'house-stash-all':
          this.controller.stashAllPackItemsInHouse();
          break;
        case 'house-bench-hero':
          if (target.dataset.memberId) {
            this.controller.benchHeroAtHouse(target.dataset.memberId);
          }
          break;
        case 'house-recall-hero':
          if (target.dataset.memberId) {
            this.controller.recallHeroFromHouse(target.dataset.memberId);
          }
          break;
        case 'watch-patrol':
          if (target.dataset.dungeonId) {
            this.controller.dispatchWatchPatrol(target.dataset.dungeonId);
          }
          break;
        case 'open-quest-journal':
          this.openQuestJournal();
          break;
        case 'close-quest-journal':
          if (this.questsEl.open) this.questsEl.close();
          break;
        case 'open-codex':
          this.openFieldCodex();
          break;
        case 'close-codex':
          if (this.codexEl.open) this.codexEl.close();
          break;
        case 'codex-tab': {
          const t = target.dataset.tab as 'bestiary' | 'lore' | 'atlas' | undefined;
          if (t) {
            this.codexTab = t;
            if (this.codexEl.open) this.renderFieldCodexModal();
          }
          break;
        }
        case 'codex-bestiary-filter': {
          const f = target.dataset.filter as 'all' | 'mastered' | 'undead' | 'boss' | undefined;
          if (f) {
            this.codexBestiaryFilter = f;
            if (this.codexEl.open) this.renderFieldCodexModal();
          }
          break;
        }
        case 'codex-lore-filter': {
          const f = target.dataset.filter as 'all' | 'note' | 'vault' | 'library' | 'landmark' | 'monolith' | undefined;
          if (f) {
            this.codexLoreFilter = f;
            if (this.codexEl.open) this.renderFieldCodexModal();
          }
          break;
        }
        case 'codex-research-town':
          if (this.controller.researchBestiaryInTown() && this.codexEl.open) {
            this.renderFieldCodexModal();
          }
          break;
        case 'shortcut-descend': {
          const d = Number(target.dataset.depth ?? 2);
          if (d >= 2) this.controller.descendViaShortcut(d);
          break;
        }
        case 'quest-filter-status': {
          const st = target.dataset.status as 'overview' | 'ready' | 'active' | 'leads' | 'done' | undefined;
          if (st) {
            this.questStatusFilter = st;
            if (this.questsEl.open) this.renderQuestJournalModal();
            else this.render();
          }
          break;
        }
        case 'quest-filter-loc': {
          const lc = target.dataset.loc;
          if (lc) {
            this.questLocationFilter = lc;
            if (this.questsEl.open) this.renderQuestJournalModal();
            else this.render();
          }
          break;
        }
        case 'quest-toggle-locked':
          this.questShowLocked = !this.questShowLocked;
          if (this.questsEl.open) this.renderQuestJournalModal();
          else this.render();
          break;
        case 'quest-walk-npc':
          if (target.dataset.questId) {
            if (this.questsEl.open) this.questsEl.close();
            this.controller.walkToQuestGiver(target.dataset.questId);
          }
          break;
        case 'quest-pin':
          if (target.dataset.questId) {
            const cur = this.controller.state.world.pinnedQuestId;
            this.controller.setPinnedQuest(cur === target.dataset.questId ? null : target.dataset.questId);
            if (this.questsEl.open) this.renderQuestJournalModal();
          }
          break;
        case 'descend':
          this.setTownView({ kind: 'overview' });
          this.controller.descendToDungeon(target.dataset.dungeonId || 'crypt_of_oakhaven');
          break;
        case 'rest-town':
          this.controller.restInTown();
          break;
        case 'buy-rumor':
          this.controller.buyTavernRumor();
          break;
        case 'remove-curse':
          if (target.dataset.memberId) {
            this.controller.removeCurseInTown(target.dataset.memberId);
          }
          break;
        case 'remove-pack-curse':
          if (target.dataset.itemId) {
            this.controller.removePackItemCurseInTown(target.dataset.itemId);
          }
          break;
        case 'carouse': {
          const tier = target.dataset.tier as CarouseTier | undefined;
          if (tier) this.controller.carouseInTown(tier);
          break;
        }
        case 'fest-tourney': {
          const mode = target.dataset.mode === 'archery' ? 'archery' : 'melee';
          this.controller.enterFestivalTourney(mode);
          break;
        }
        case 'fest-curio':
          this.controller.buyFestivalCurio();
          break;
        case 'fest-bless':
          this.controller.claimFestivalBlessing();
          break;
        case 'donate-blessing':
          this.controller.donateForBlessing();
          break;
        case 'train-mastery':
          if (target.dataset.memberId && target.dataset.weaponId) {
            this.controller.trainWeaponMastery(target.dataset.memberId, target.dataset.weaponId);
          }
          break;
        case 'recruit-hero':
          if (target.dataset.candidateId) {
            this.controller.recruitFromTavern(target.dataset.candidateId);
          }
          break;
        case 'hire-hireling':
          if (
            target.dataset.role === 'torchbearer' ||
            target.dataset.role === 'porter' ||
            target.dataset.role === 'warhound'
          ) {
            this.controller.hireHireling(target.dataset.role);
          }
          break;
        case 'pay-wergild':
          if (target.dataset.wergildId) {
            this.controller.payRetainerWergild(target.dataset.wergildId);
          }
          break;
        case 'promote-hireling': {
          const mid = target.dataset.memberId;
          const cls = target.dataset.heroClass as 'fighter' | 'cleric' | 'thief' | 'magic-user' | undefined;
          if (mid && cls) this.controller.promoteHirelingToHero(mid, cls);
          break;
        }
        case 'level-up':
          e.stopPropagation();
          if (target.dataset.memberId) {
            const report = this.controller.levelUpHero(target.dataset.memberId);
            if (report) {
              this.toggleMobileDrawer(false);
              this.openLevelUpDialog(report);
            }
          }
          break;
        case 'lu-pick-spell': {
          const slotIdx = Number(target.dataset.slot);
          const spellId = target.dataset.spell as SpellId | undefined;
          if (this.pendingLevelUp && !Number.isNaN(slotIdx) && spellId) {
            this.pendingLevelUp.selectedSlotSpells[slotIdx] = spellId;
            this.renderLevelUpDialog();
          }
          break;
        }
        case 'lu-pick-weapon': {
          const weaponKey = target.dataset.weapon;
          if (this.pendingLevelUp && weaponKey) {
            this.pendingLevelUp.selectedWeaponKey = weaponKey;
            this.renderLevelUpDialog();
          }
          break;
        }
        case 'lu-toggle-weapons':
          if (this.pendingLevelUp) {
            this.pendingLevelUp.showAllWeapons = !this.pendingLevelUp.showAllWeapons;
            this.renderLevelUpDialog();
          }
          break;
        case 'lu-confirm':
          this.finalizeLevelUpDialog();
          break;
        case 'lu-confirm-next':
          this.finalizeLevelUpDialog(target.dataset.nextId);
          break;
        case 'loot-close':
          delete this.lootEl.dataset.mode;
          if (this.lootEl.open) this.lootEl.close();
          this.activeLootInfo = null;
          this.activeLockInfo = null;
          break;
        case 'lock-action-pick': {
          const method = target.dataset.lockMethod as LockActionMethod | undefined;
          const info = this.activeLockInfo;
          this.activeLockInfo = null;
          delete this.lootEl.dataset.mode;
          if (this.lootEl.open) this.lootEl.close();
          if (info && method) {
            this.controller.resolveLockAction(info, method);
          }
          break;
        }
        case 'oddity-action-pick': {
          const actId = target.dataset.oddityActionId;
          const info = this.activeOddityInfo;
          this.activeOddityInfo = null;
          delete this.lootEl.dataset.mode;
          if (this.lootEl.open) this.lootEl.close();
          if (info && actId) {
            this.controller.resolveOddityAction(info.propId, actId);
          }
          break;
        }
        case 'combat-retreat-confirm':
          delete this.lootEl.dataset.mode;
          if (this.lootEl.open) this.lootEl.close();
          this.controller.attemptRetreat();
          break;
        case 'combat-stair-retreat-confirm':
          delete this.lootEl.dataset.mode;
          if (this.lootEl.open) this.lootEl.close();
          this.controller.useStairs(false, true);
          break;
        case 'open-chronicle':
          this.openChronicleDialog();
          break;
        case 'open-stronghold':
          this.openStrongholdDialog();
          break;
        case 'open-dice':
          this.controller.activeDiceGame = null;
          this.openDiceDialog();
          break;
        case 'dice-start': {
          const w = Number(target.dataset.wager ?? 15);
          this.controller.startDragonsBones(w);
          this.openDiceDialog();
          break;
        }
        case 'dice-roll':
          this.controller.rollDragonsBones();
          this.openDiceDialog();
          break;
        case 'dice-reroll':
          this.controller.rerollDragonsBones();
          this.openDiceDialog();
          break;
        case 'dice-hold':
          this.controller.holdDragonsBones();
          this.openDiceDialog();
          break;
        case 'dice-reset':
          this.controller.activeDiceGame = null;
          this.openDiceDialog();
          break;
        case 'sh-enter':
          if (this.chronicleEl.open) this.chronicleEl.close();
          this.toggleMobileDrawer(false);
          this.controller.enterStronghold();
          break;
        case 'sh-place-here':
          this.controller.placeStrongholdAtCurrentHex();
          break;
        case 'sh-rest':
          if (this.chronicleEl.open) this.chronicleEl.close();
          this.controller.restAtStronghold();
          break;
        case 'sh-go-overworld':
          if (this.chronicleEl.open) this.chronicleEl.close();
          this.toggleMobileDrawer(false);
          this.controller.enterOverworld();
          break;
        case 'sh-open-tab': {
          const t = target.dataset.tab as 'domain' | 'wings' | 'forge' | 'research' | undefined;
          this.openStrongholdDialog(t ?? 'domain');
          break;
        }
        case 'sh-claim':
          this.controller.claimStronghold();
          this.openStrongholdDialog();
          break;
        case 'sh-upgrade':
          this.controller.upgradeStronghold();
          this.openStrongholdDialog();
          break;
        case 'sh-guard': {
          const qty = Number(target.dataset.qty ?? '1');
          this.controller.recruitStrongholdGuard(qty);
          this.openStrongholdDialog();
          break;
        }
        case 'sh-patrol':
          this.controller.dispatchStrongholdPatrol();
          this.openStrongholdDialog();
          break;
        case 'sh-tab': {
          const t = target.dataset.tab as 'domain' | 'wings' | 'forge' | 'research' | undefined;
          if (t) {
            this.strongholdTab = t;
            this.openStrongholdDialog();
          }
          break;
        }
        case 'sh-hero': {
          const mid = target.dataset.memberId;
          if (mid) {
            this.strongholdHeroId = mid;
            this.openStrongholdDialog();
          }
          break;
        }
        case 'sh-wing': {
          const cls = target.dataset.class as HeroClass | undefined;
          if (cls) {
            this.controller.buildStrongholdWing(cls);
            this.openStrongholdDialog();
          }
          break;
        }
        case 'sh-tax': {
          const rate = target.dataset.rate as DomainTaxRate | undefined;
          if (rate) {
            this.controller.setStrongholdTaxRate(rate);
            this.openStrongholdDialog();
          }
          break;
        }
        case 'sh-clear-hex':
          this.controller.clearDomainHex();
          this.openStrongholdDialog();
          break;
        case 'sh-spy':
          this.controller.dispatchSpyRecon();
          this.openStrongholdDialog();
          break;
        case 'sh-enchant': {
          const mid = target.dataset.memberId;
          const slot = target.dataset.slot as 'weapon' | 'armor' | 'shield' | undefined;
          if (mid && slot) {
            this.controller.enchantHeroGear(mid, slot);
            this.openStrongholdDialog();
          }
          break;
        }
        case 'sh-imbue': {
          const mid = target.dataset.memberId;
          const trait = target.dataset.trait as ItemTrait | undefined;
          if (mid && trait) {
            this.controller.imbueHeroTrait(mid, trait);
            this.openStrongholdDialog();
          }
          break;
        }
        case 'sh-research': {
          const mid = target.dataset.memberId;
          const sp = target.dataset.spell as SpellId | undefined;
          if (mid && sp) {
            this.controller.researchStrongholdSpell(mid, sp);
            this.openStrongholdDialog();
          }
          break;
        }
        case 'close-chronicle':
          if (this.chronicleEl.open) this.chronicleEl.close();
          break;
        case 'dismiss-onboarding':
          this.controller.setWorldFlag('onboarding_dismissed', true);
          this.render();
          break;
        case 'enter-starter-cellar':
          this.controller.descendToDungeon('rusty_torch_cellar', 1);
          break;
        case 'dismiss-tip': {
          const el = document.getElementById('onboarding-tip-toast');
          if (el) el.remove();
          break;
        }
        case 'open-manual':
          if (this.mobileMenuEl.open) this.mobileMenuEl.close();
          this.toggleMobileDrawer(false);
          this.openFieldManual('controls');
          break;
        case 'manual-tab': {
          const t = target.dataset.tab as 'controls' | 'combat' | 'survival' | 'classes' | undefined;
          if (t) this.openFieldManual(t);
          break;
        }
        case 'toggle-forgiving-mode':
          this.controller.toggleForgivingMode();
          this.openFieldManual(this.manualTab);
          break;
        case 'loot-open-pack':
          if (this.lootEl.open) this.lootEl.close();
          this.activeLootInfo = null;
          this.openCharacterSheet();
          break;
        case 'loot-detect-magic':
          this.controller.castExplorationUtilitySpell('detect-magic');
          if (this.lootEl.open) this.renderLootModal();
          break;
        case 'order-up': {
          e.stopPropagation();
          const idx = Number(target.dataset.idx);
          if (!Number.isNaN(idx)) this.controller.swapPartyOrder(idx, idx - 1);
          break;
        }
        case 'order-down': {
          e.stopPropagation();
          const idx = Number(target.dataset.idx);
          if (!Number.isNaN(idx)) this.controller.swapPartyOrder(idx, idx + 1);
          break;
        }
        case 'pick-gear-hero':
          this.selectedOutfitterHeroId = target.dataset.memberId ?? null;
          this.render();
          break;
        case 'pick-scribe-caster':
          this.selectedScribeCasterId = target.dataset.memberId ?? null;
          this.render();
          break;
        case 'scribe-scroll': {
          const memberId = target.dataset.memberId;
          const spell = target.dataset.spell as SpellId | undefined;
          if (memberId && spell) {
            this.controller.scribeScroll(memberId, spell);
          }
          break;
        }
        case 'buy-emporium-curio': {
          const tier = Number(target.dataset.tier) as 1 | 2 | 3;
          if (tier === 1 || tier === 2 || tier === 3) {
            this.controller.buyEmporiumCurio(tier);
          }
          break;
        }
        case 'buy-supply': {
          const sup = target.dataset.supply as
            | 'torch'
            | 'oil'
            | 'holy_water'
            | 'spikes'
            | 'pole'
            | 'thieves_tools'
            | 'crowbar'
            | 'sledgehammer'
            | 'shovel'
            | 'rations'
            | 'potion_heal'
            | 'antidote';
          if (sup) this.controller.buySupply(sup);
          break;
        }
        case 'blacksmith-service': {
          const svc = target.dataset.service;
          const memberId = target.dataset.memberId;
          if (svc && memberId) {
            if (svc === 'repair_shield') this.controller.blacksmithRepairShield(memberId);
            else if (svc === 'silver_plate') this.controller.blacksmithSilverPlateWeapon(memberId);
            else if (svc === 'masterwork_weapon') this.controller.blacksmithForgeMasterworkWeapon(memberId);
            else if (svc === 'masterwork_armor') this.controller.blacksmithFitMasterworkArmor(memberId);
          }
          break;
        }
        case 'craft-trophy': {
          const recipeId = target.dataset.recipeId;
          if (recipeId) this.controller.craftTrophyRecipe(recipeId);
          break;
        }
        case 'buy-bakery': {
          const item = target.dataset.item as 'hearty_rations' | 'waterproof_pitch' | 'campfire_ale' | undefined;
          if (item) this.controller.buyBakeryProvision(item);
          break;
        }
        case 'stables-pack-mule':
          this.controller.stablesBuyPackMule();
          break;
        case 'stables-buy-cart': {
          const tier = target.dataset.tier as CartTier | undefined;
          if (tier) this.controller.stablesBuyCart(tier);
          break;
        }
        case 'stables-summon-cart':
          this.controller.stablesSummonParkedCart();
          break;
        case 'open-cart':
          this.openCartDialog();
          break;
        case 'open-megadungeon-atlas':
          this.openMegadungeonAtlasDialog();
          break;
        case 'cart-toggle-park':
          this.controller.toggleParkCartHere();
          break;
        case 'cart-stash-gp':
          this.controller.stashAllHaulToCart();
          if (this.chronicleEl.open) this.openCartDialog();
          break;
        case 'cart-retrieve-gp':
          this.controller.retrieveGpFromCart();
          if (this.chronicleEl.open) this.openCartDialog();
          break;
        case 'cart-item-in': {
          const itemId = target.dataset.itemId;
          if (itemId) {
            this.controller.transferItemToCart(itemId);
            if (this.chronicleEl.open) this.openCartDialog();
          }
          break;
        }
        case 'cart-items-in-batch': {
          const ids = (target.dataset.itemIds ?? '').split(',').filter(Boolean);
          if (ids.length > 0) {
            this.controller.transferItemsToCart(ids);
            if (this.chronicleEl.open) this.openCartDialog();
          }
          break;
        }
        case 'cart-item-out': {
          const itemId = target.dataset.itemId;
          if (itemId) {
            this.controller.transferItemFromCart(itemId);
            if (this.chronicleEl.open) this.openCartDialog();
          }
          break;
        }
        case 'cart-items-out-batch': {
          const ids = (target.dataset.itemIds ?? '').split(',').filter(Boolean);
          if (ids.length > 0) {
            this.controller.transferItemsFromCart(ids);
            if (this.chronicleEl.open) this.openCartDialog();
          }
          break;
        }
        case 'cart-supply': {
          const kind = target.dataset.kind as 'torches' | 'rations' | 'oilFlasks' | 'ironSpikes' | undefined;
          const delta = Number(target.dataset.delta);
          if (kind && !Number.isNaN(delta)) {
            this.controller.transferSupplyToCart(kind, delta);
            if (this.chronicleEl.open) this.openCartDialog();
          }
          break;
        }
        case 'cart-set-guard': {
          const memberId = target.dataset.memberId || null;
          this.controller.setCartGuard(memberId);
          if (this.chronicleEl.open) this.openCartDialog();
          break;
        }
        case 'clearing-descend': {
          const d = getCurrentDungeon(this.controller.state);
          const f = getCurrentFloor(this.controller.state);
          if (d && !d.horizontalMegadungeon && f?.stairsDown) {
            this.controller.descendToDungeon(d.id, 1);
          }
          break;
        }
        case 'clearing-leave': {
          const d = getCurrentDungeon(this.controller.state);
          if (d) this.controller.exitDungeonToOverworld(d.id);
          break;
        }
        case 'clearing-camp':
          this.controller.campAtStagingClearing();
          break;
        case 'fast-travel': {
          const townId = target.dataset.townId;
          const mode = target.dataset.mode as 'stagecoach' | 'waygate' | undefined;
          if (townId && mode) {
            this.controller.fastTravelToTown(townId, mode);
            this.townView = { kind: 'overview' };
            this.render();
          }
          break;
        }
        case 'mage-learn-spell': {
          const memberId = target.dataset.memberId;
          const spellId = target.dataset.spellId as SpellId | undefined;
          if (memberId && spellId) this.controller.mageTowerLearnSpell(memberId, spellId);
          break;
        }
        case 'mage-buy-scroll': {
          const memberId = target.dataset.memberId;
          const spellId = target.dataset.spellId as SpellId | undefined;
          if (memberId && spellId) this.controller.mageTowerBuyScroll(memberId, spellId);
          break;
        }
        case 'market-buy-exotic': {
          const item = target.dataset.item as
            | 'potion_heal'
            | 'antidote'
            | 'holy_water'
            | 'invisibility_potion'
            | 'silver_dagger'
            | undefined;
          if (item) this.controller.marketBuyExotic(item);
          break;
        }
        case 'sell-supply': {
          const sup = target.dataset.supply as 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water';
          const qty = Number(target.dataset.qty ?? '1');
          if (sup) {
            this.controller.sellSupply(sup, qty);
            if (this.dialogEl.open) this.renderSheetDialog();
          }
          break;
        }
        case 'drop-supply': {
          const sup = target.dataset.supply as 'torch' | 'rations' | 'oil' | 'spikes' | 'holy_water';
          const qty = Number(target.dataset.qty ?? '1');
          if (sup) {
            this.controller.dropSupply(sup, qty);
            if (this.dialogEl.open) this.renderSheetDialog();
          }
          break;
        }
        case 'drop-gold': {
          const raw = target.dataset.qty ?? 'all';
          this.controller.dropGoldToFloor(raw === 'all' ? 'all' : Number(raw));
          if (this.dialogEl.open) this.renderSheetDialog();
          break;
        }
        case 'drop-denom': {
          const denom = target.dataset.denom as CoinDenom | 'low_coins' | undefined;
          if (denom) {
            this.controller.dropHaulDenomination(denom);
            if (this.dialogEl.open) this.renderSheetDialog();
          }
          break;
        }
        case 'toggle-skip-low-coins': {
          this.controller.toggleSkipLowCoins();
          if (this.dialogEl.open) this.renderSheetDialog();
          break;
        }
        case 'buy-gear': {
          const memberId = target.dataset.memberId ?? '';
          const slot = target.dataset.slot as 'weapon' | 'armor' | 'shield';
          const itemId = target.dataset.itemId;
          const dest = target.dataset.dest === 'pack' ? 'pack' : 'equip';
          if (slot && itemId && (dest === 'pack' || memberId)) {
            this.controller.buyEquipmentForMember(memberId, slot, itemId, dest);
          }
          break;
        }
        case 'probe-pole':
          this.controller.probeTenFootPole();
          break;
        case 'search-traps':
          this.controller.searchArea();
          break;
        case 'listen-door':
          this.controller.listenAtAdjacentDoor();
          break;
        case 'interact-prop':
          this.controller.interactWithAdjacentProp();
          break;
        case 'break-truce':
          this.controller.breakTruceAndAttack();
          break;
        case 'parley-action': {
          const act = target.dataset.parley as
            | 'bribe'
            | 'rations'
            | 'negotiate'
            | 'incite'
            | 'pickpocket'
            | 'attack'
            | undefined;
          if (act) this.controller.parleyAction(act);
          break;
        }
        case 'disarm-trap':
          this.controller.disarmAdjacentTrap();
          break;
        case 'toggle-stealth':
          this.controller.toggleThiefStealth();
          break;
        case 'scout-solo':
          this.controller.startSoloScout(target.dataset.memberId || undefined);
          break;
        case 'regroup-party':
          this.controller.regroupParty();
          break;
        case 'toss-stone':
          this.controller.startExploreDistractionAim('stone');
          break;
        case 'toss-bait':
          this.controller.startExploreDistractionAim('bait');
          break;
        case 'toggle-douse-torch':
          this.controller.toggleDouseTorch();
          break;
        case 'pick-pocket':
          this.controller.attemptPickPocket();
          break;
        case 'cast-explore-cure':
          this.controller.castExplorationUtilitySpell('cure-light-wounds', target.dataset.targetId);
          if (this.dialogEl.open) this.renderSheetDialog();
          break;
        case 'cast-explore-light':
          this.controller.castExplorationUtilitySpell('light');
          if (this.dialogEl.open) this.renderSheetDialog();
          break;
        case 'cast-explore-utility': {
          const sp = target.dataset.spell as
            | 'floating-disc'
            | 'detect-magic'
            | 'knock'
            | 'find-traps'
            | 'invisibility'
            | 'continual-light'
            | 'cure-disease'
            | 'cure-blindness'
            | 'prayer'
            | 'remove-curse'
            | 'cure-serious-wounds'
            | 'cure-critical-wounds'
            | 'neutralize-poison'
            | 'prot-evil-10'
            | 'resist-fire'
            | 'stoneskin'
            | 'raise-dead'
            | 'heal'
            | 'resurrection'
            | 'true-resurrection'
            | 'mass-heal'
            | 'mind-blank'
            | 'miracle'
            | undefined;
          if (sp) {
            this.controller.castExplorationUtilitySpell(sp, target.dataset.targetId);
            if (this.dialogEl.open) this.renderSheetDialog();
          }
          break;
        }
        case 'cast-explore-opener': {
          const sp = target.dataset.spell as SpellId | undefined;
          if (sp) this.controller.beginExploreSpellCast(sp);
          break;
        }
        case 'sheet-cast-opener': {
          const sp = target.dataset.spell as SpellId | undefined;
          if (sp) {
            if (this.dialogEl.open) this.dialogEl.close();
            this.controller.beginExploreSpellCast(sp);
          }
          break;
        }
        case 'pull-movable':
          this.controller.pullAdjacentMovable();
          break;
        case 'cancel-explore-aim':
          this.controller.cancelExploreSpellAim();
          break;
        case 'close-door':
          this.controller.closeAdjacentDoor();
          break;
        case 'reopen-room-narration': {
          const narr = this.controller.getCurrentRoomNarration();
          if (narr) this.showRoomNarration(narr, true);
          break;
        }
        case 'dismiss-dm-banner':
          this.dismissDmBanner();
          break;
        case 'spike-door':
          this.controller.spikeAdjacentDoor();
          break;
        case 'field-camp':
          this.controller.makeFieldCamp();
          break;
        case 'light-torch':
          this.controller.lightFreshTorch();
          break;
        case 'use-stairs':
          this.controller.useStairs();
          break;
        case 'use-stairs-prev':
          this.controller.useStairs(true);
          break;
        case 'return-after-wipe':
          this.controller.returnToTown(true);
          break;
        case 'return-after-wipe-rally':
          this.controller.returnToTown(true);
          this.controller.quickRecruitFreshBand();
          break;
        case 'quick-rally-band':
          this.controller.quickRecruitFreshBand();
          break;
        case 'select-combat-member':
          if (target.dataset.memberId) {
            this.controller.selectPartyMemberInCombat(target.dataset.memberId);
          }
          break;
        case 'combat-mode': {
          const mode = target.dataset.mode as CombatActionMode | undefined;
          if (mode) this.controller.setCombatActionMode(mode);
          break;
        }
        case 'combat-guard':
          this.controller.performGuard();
          break;
        case 'combat-drink-potion':
          this.controller.drinkCombatHealPotion();
          break;
        case 'combat-subdue-toggle':
          this.controller.toggleSubdueMode();
          break;
        case 'combat-end-turn':
          this.controller.endActiveMemberTurn();
          break;
        case 'combat-undo-turn':
          this.controller.undoEndedTurn();
          break;
        case 'combat-retreat':
          this.openRetreatConfirmDialog();
          break;
      }
    });
  }
}
