import { GameController } from '../engine/gameController';
import {
  getActiveCampaign,
  getAllCampaignPacks,
  setActiveCampaign,
} from '../engine/campaignPack';
import {
  decodeSaveCode,
  SAVE_SLOT_IDS,
  SaveSlotId,
  SaveSlotSummary,
  saveStore,
} from '../engine/saveStore';
import { ALL_HERO_CLASSES, CLASS_META } from '../engine/bxRules';
import {
  getActiveBackstoryRegistry,
  getAllDelveBonds,
  getBackstoryDef,
  getDelveBondDef,
  getSelectableBackstories,
  pickDefaultBackstoryForClass,
  pickDefaultBondForClass,
  rollBioForBackstory,
} from '../engine/backstoryRegistry';
import { HeroClass } from '../engine/types';
import { getSpriteAtlas } from '../render/sprites';
import { music } from '../audio/music';
import { ambience } from '../audio/ambience';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTimeAgo(ts: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}

export class TitleScreenController {
  private el: HTMLElement;
  private mode: 'main' | 'new_game' | 'slots' | 'import_code' = 'main';
  private slots: Record<SaveSlotId, SaveSlotSummary | null> = { 1: null, 2: null, 3: null };
  private setupSlot: SaveSlotId = 1;
  private setupForgiving = false;
  private setupSeedText = '';
  private setupParty: Array<{
    heroClass: HeroClass;
    name: string;
    backstoryId: string;
    bondId: string;
    bio: string;
  }> = [];

  private buildInitialSetupParty(): Array<{
    heroClass: HeroClass;
    name: string;
    backstoryId: string;
    bondId: string;
    bio: string;
  }> {
    const reg = getActiveBackstoryRegistry();
    const baseRoster: Array<{ heroClass: HeroClass; name: string; backstoryId?: string; bondId?: string }> =
      reg.starterPresets && reg.starterPresets.length > 0
        ? reg.starterPresets
        : [
            { heroClass: 'fighter', name: 'Garen' },
            { heroClass: 'cleric', name: 'Elara' },
            { heroClass: 'thief', name: 'Fen' },
            { heroClass: 'magic-user', name: 'Aldric' },
          ];
    const usedOrigins: string[] = [];
    const usedBonds: string[] = [];
    return baseRoster.slice(0, 4).map((p, idx) => {
      const orig =
        getBackstoryDef(p.backstoryId, reg) ??
        pickDefaultBackstoryForClass(p.heroClass, idx + 1, usedOrigins, reg);
      const bond =
        getDelveBondDef(p.bondId, reg) ??
        pickDefaultBondForClass(p.heroClass, idx + 1, usedBonds, reg);
      usedOrigins.push(orig.id);
      usedBonds.push(bond.id);
      return {
        heroClass: p.heroClass,
        name: p.name,
        backstoryId: orig.id,
        bondId: bond.id,
        bio: rollBioForBackstory(orig.id, 0, reg),
      };
    });
  }
  private noticeText = '';

  constructor(
    private controller: GameController,
    private onOpenManual: () => void,
    private onEnterGame: () => void,
    private onOpenFeedback?: () => void
  ) {
    this.el = document.getElementById('title-screen')!;
    this.setupParty = this.buildInitialSetupParty();
    this.bindEvents();
  }

  public isOpen(): boolean {
    return !this.el.classList.contains('hidden');
  }

  public async show(initialMode: 'main' | 'new_game' | 'slots' = 'main'): Promise<void> {
    this.mode = initialMode;
    this.noticeText = '';
    this.slots = await saveStore.listSlots();
    // Pick first empty slot by default when opening New Campaign
    const emptySlot = SAVE_SLOT_IDS.find((s) => !this.slots[s]);
    this.setupSlot = emptySlot ?? saveStore.getActiveSlot();
    this.el.classList.remove('hidden');
    music.setTitleScreenActive(true);
    this.render();
  }

  public hide(): void {
    this.el.classList.add('hidden');
    music.setTitleScreenActive(false, this.controller.state);
    ambience.syncToGameState(this.controller.state);
    this.onEnterGame();
  }

  private render(): void {
    const activeSlot = saveStore.getActiveSlot();
    const activeSummary = this.slots[activeSlot] ?? SAVE_SLOT_IDS.map((s) => this.slots[s]).find(Boolean) ?? null;
    const atlas = getSpriteAtlas();

    const persistBadge = saveStore.isFileBacked
      ? 'Local Disk Saves Active + Safe-Town Auto-Backup'
      : saveStore.persistentGranted === true
        ? 'IndexedDB Persistent Storage Active'
        : 'IndexedDB Multi-Slot Storage + Safe-Town Auto-Backup';

    let panelHtml = '';

    if (this.mode === 'main') {
      const continueHtml = activeSummary
        ? `
          <div class="title-continue-card">
            <div class="title-continue-head">
              <span class="title-slot-pill">SLOT ${activeSummary.slot} · ${activeSummary.forgivingMode ? 'LEARNING MODE' : 'CLASSIC B/X'}</span>
              <span class="title-muted">Saved ${formatTimeAgo(activeSummary.updatedAt)}</span>
            </div>
            <div class="title-portraits">
              ${activeSummary.partyClasses
                .slice(0, 4)
                .map(
                  (cls) =>
                    `<img class="portrait" src="${atlas.portraitUrls[cls] ?? atlas.portraitUrls.fighter}" alt="${cls}" />`
                )
                .join('')}
            </div>
            <div class="title-continue-meta">
              <div class="title-party-line">${esc(activeSummary.partySummary)}</div>
              <div class="title-sub-line">${esc(activeSummary.dateLabel)} · ${esc(activeSummary.locationLabel)} · <strong>${activeSummary.totalGp.toLocaleString()} GP</strong> · Dungeons Cleared: ${activeSummary.bossesCleared}/${activeSummary.totalDungeons}</div>
            </div>
            <button type="button" class="btn btn-gold title-primary-btn" data-ts-action="continue-slot" data-slot="${activeSummary.slot}">Continue Adventure (Slot ${activeSummary.slot})</button>
          </div>`
        : '';

      panelHtml = `
        ${continueHtml}
        <div class="title-menu-grid">
          <button type="button" class="btn ${activeSummary ? '' : 'btn-gold title-primary-btn'}" data-ts-action="open-new">New Campaign</button>
          <button type="button" class="btn" data-ts-action="open-slots">Save Slots &amp; Backups (${SAVE_SLOT_IDS.filter((s) => Boolean(this.slots[s])).length}/3)</button>
          <button type="button" class="btn" data-ts-action="open-import-code">Import Save / Code</button>
          <button type="button" class="btn" data-ts-action="open-manual">How to Play (1981 B/X)</button>
          <button type="button" class="btn" style="grid-column:1/-1;" data-ts-action="open-feedback">🐞 Report Bug / Playtest Feedback</button>
        </div>
      `;
    } else if (this.mode === 'new_game') {
      const slotBtns = SAVE_SLOT_IDS.map((s) => {
        const occ = Boolean(this.slots[s]);
        return `<button type="button" class="btn btn-sm ${this.setupSlot === s ? 'btn-gold active' : ''}" data-ts-action="pick-setup-slot" data-slot="${s}">Slot ${s}${occ ? ' (Overwrite)' : ' (Empty)'}</button>`;
      }).join('');

      const selectableOrigins = getSelectableBackstories();
      const allBonds = getAllDelveBonds();
      const partyRows = this.setupParty
        .map((p, idx) => {
          const opts = ALL_HERO_CLASSES.map(
            (cls) => `<option value="${cls}" ${p.heroClass === cls ? 'selected' : ''}>${esc(CLASS_META[cls].label)}</option>`
          ).join('');
          const originOpts = selectableOrigins.map(
            (b) => `<option value="${b.id}" ${p.backstoryId === b.id ? 'selected' : ''}>${esc(b.title)}</option>`
          ).join('');
          const bondOpts = allBonds.map(
            (bd) => `<option value="${bd.id}" ${p.bondId === bd.id ? 'selected' : ''}>${esc(bd.title)}</option>`
          ).join('');
          const origDef = getBackstoryDef(p.backstoryId);
          const bondDef = getDelveBondDef(p.bondId);
          return `
            <div class="title-hero-row">
              <div class="title-hero-top">
                <img class="portrait" style="inline-size:30px;block-size:30px;flex-shrink:0;" src="${atlas.portraitUrls[p.heroClass] ?? atlas.portraitUrls.fighter}" alt="${p.heroClass}" />
                <input type="text" class="title-input" data-hero-name-idx="${idx}" value="${esc(p.name)}" maxlength="18" placeholder="Hero Name" />
                <select class="title-select" data-hero-class-idx="${idx}">${opts}</select>
                <button type="button" class="btn btn-sm" data-ts-action="reroll-hero-origin" data-hero-idx="${idx}" title="Reroll Origin, Ambition &amp; Backstory">Reroll</button>
              </div>
              <div class="title-hero-meta">
                <select class="title-select" data-hero-origin-idx="${idx}" title="Past Trade / Origin">${originOpts}</select>
                <select class="title-select" data-hero-bond-idx="${idx}" title="${esc(bondDef?.description ?? 'Personal Ambition')}">${bondOpts}</select>
              </div>
              <div class="title-hero-perk">
                ${origDef ? `<strong>${esc(origDef.perkSummary)}</strong> · Keepsake: ${esc(origDef.keepsakeSummary)}` : ''}
                ${bondDef ? `<br/><span style="color:#ffd859;">Goal:</span> ${esc(bondDef.description)}` : ''}
              </div>
              <input type="text" class="title-input title-bio-input" data-hero-bio-idx="${idx}" value="${esc(p.bio)}" maxlength="240" placeholder="Custom backstory bio..." />
            </div>`;
        })
        .join('');

      panelHtml = `
        <div class="title-subpanel">
          <div class="title-subhead">
            <span>NEW BORDERLANDS CAMPAIGN</span>
            <button type="button" class="btn btn-sm" data-ts-action="back-main">&larr; Back</button>
          </div>

          <div class="section-title">1. Choose Rules Mode</div>
          <div class="title-mode-row">
            <button type="button" class="btn title-mode-btn ${!this.setupForgiving ? 'btn-gold active' : ''}" data-ts-action="set-mode" data-forgiving="0">
              <strong>Classic 1981 B/X</strong><br/><span style="font-size:10px;opacity:0.85;">0 HP is permanent death (unless Shield Splinters).</span>
            </button>
            <button type="button" class="btn title-mode-btn ${this.setupForgiving ? 'btn-gold active' : ''}" data-ts-action="set-mode" data-forgiving="1">
              <strong>Learning Mode (Death’s Door)</strong><br/><span style="font-size:10px;opacity:0.85;">0 HP heroes fall Unconscious &amp; recover in Town.</span>
            </button>
          </div>

          <div class="section-title title-section-row">
            <span>2. Starting 4-Hero Band, Origins &amp; Ambitions (+ Tom)</span>
            <button type="button" class="btn btn-sm" data-ts-action="reroll-all-origins" title="Randomize Origins, Ambitions &amp; Bios for all 4 heroes">Reroll All Origins</button>
          </div>
          <div class="title-party-editor">${partyRows}</div>

          <div class="section-title">3. Save Slot &amp; Optional Seed</div>
          <div class="title-slot-row">
            <div style="display:flex;gap:5px;flex-wrap:wrap;min-inline-size:0;">${slotBtns}</div>
            <input type="text" class="title-input title-seed-input" data-seed-input="1" value="${esc(this.setupSeedText)}" placeholder="Random Seed" />
          </div>

          <div class="title-cta-row">
            <button type="button" class="btn" data-ts-action="back-main">Cancel</button>
            <button type="button" class="btn btn-gold" data-ts-action="launch-new">Begin Expedition (Slot ${this.setupSlot})</button>
          </div>
        </div>
      `;
    } else if (this.mode === 'slots') {
      const slotCards = SAVE_SLOT_IDS.map((s) => {
        const info = this.slots[s];
        if (!info) {
          return `
            <div class="town-row" style="background:#121825;">
              <div class="town-row-info">
                <span class="town-row-title">Slot ${s} — <span style="color:#8ea2bc;">Empty</span></span>
                <span class="town-row-sub">Start a fresh Borderlands campaign or import a backup into this slot.</span>
              </div>
              <button type="button" class="btn btn-sm btn-gold" data-ts-action="new-in-slot" data-slot="${s}">New Game</button>
            </div>`;
        }
        return `
          <div class="town-row" style="background:#151f31;border-color:${s === activeSlot ? '#ffd859' : '#354966'};">
            <div class="town-row-info">
              <span class="town-row-title" style="color:#ffd859;">Slot ${s}: ${esc(info.locationLabel)} <span class="pill-badge">Day ${info.day}</span> <span class="pill-badge">${info.forgivingMode ? 'Learning' : 'Classic B/X'}</span></span>
              <span class="town-row-sub">${esc(info.partySummary)}</span>
              <span class="town-row-sub" style="color:#9ec2e6;">${info.totalGp.toLocaleString()} GP · Cleared ${info.bossesCleared}/${info.totalDungeons} · Saved ${formatTimeAgo(info.updatedAt)}</span>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" class="btn btn-sm btn-gold" data-ts-action="continue-slot" data-slot="${s}">Play</button>
              ${info.hasBackup ? `<button type="button" class="btn btn-sm" data-ts-action="restore-backup" data-slot="${s}" title="Rollback to last safe Town snapshot (Day ${info.backupDay ?? info.day})">↺ Town Backup</button>` : ''}
              <button type="button" class="btn btn-sm btn-danger" data-ts-action="delete-slot" data-slot="${s}" title="Erase Slot ${s}">✕</button>
            </div>
          </div>`;
      }).join('');

      panelHtml = `
        <div class="title-subpanel">
          <div class="title-subhead">
            <span>💾 CAMPAIGN SAVE SLOTS (INDEXEDDB + AUTO-BACKUP)</span>
            <button type="button" class="btn btn-sm" data-ts-action="back-main">&larr; Back</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">${slotCards}</div>
        </div>
      `;
    } else if (this.mode === 'import_code') {
      const slotBtns = SAVE_SLOT_IDS.map(
        (s) =>
          `<button type="button" class="btn btn-sm ${this.setupSlot === s ? 'btn-gold active' : ''}" data-ts-action="pick-setup-slot" data-slot="${s}">Into Slot ${s}</button>`
      ).join('');
      panelHtml = `
        <div class="title-subpanel">
          <div class="title-subhead">
            <span>📋 IMPORT SAVE FILE OR SAVE CODE</span>
            <button type="button" class="btn btn-sm" data-ts-action="back-main">&larr; Back</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">${slotBtns}</div>
          <div class="town-row">
            <div class="town-row-info">
              <span class="town-row-title">Load from .JSON Backup File</span>
              <span class="town-row-sub">Restore any exported Torch &amp; Dice .json campaign file into Slot ${this.setupSlot}.</span>
            </div>
            <button type="button" class="btn btn-sm btn-gold" data-ts-action="import-json-file">Choose File...</button>
          </div>
          <div class="section-title">Or Paste Compressed Save Code (TD1:...)</div>
          <textarea id="title-save-code-input" class="title-textarea" rows="4" placeholder="Paste TD1:... save code or raw campaign JSON here..."></textarea>
          <div class="title-cta-row">
            <button type="button" class="btn btn-gold" data-ts-action="apply-save-code">Import &amp; Play (Slot ${this.setupSlot})</button>
          </div>
        </div>
      `;
    }

    const activeCampaign = getActiveCampaign();
    const allCampaigns = getAllCampaignPacks().filter((pack) => !pack.hidden);
    const campaignSwitcherHtml =
      allCampaigns.length > 1
        ? `
          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:2px 0 4px;">
            ${allCampaigns
              .map(
                (pack) => `
                  <button
                    type="button"
                    class="btn btn-sm ${pack.id === activeCampaign.id ? 'btn-gold active' : ''}"
                    data-ts-action="pick-campaign"
                    data-campaign-id="${esc(pack.id)}"
                    title="${esc(pack.description)}"
                  >${pack.icon} ${esc(pack.title)}</button>
                `
              )
              .join('')}
          </div>
        `
        : '';

    this.el.innerHTML = `
      <div class="title-backdrop-glow"></div>
      <div class="title-card">
        <div class="title-logo-wrap">
          <div class="title-eyebrow">1981 BASIC / EXPERT DUNGEON CRAWLER · ${esc(activeCampaign.badge)}</div>
          <h1 class="title-logo">TORCH &amp; DICE</h1>
          <div class="title-tagline">${esc(activeCampaign.subtitle)}</div>
        </div>
        ${campaignSwitcherHtml}
        ${this.noticeText ? `<div class="title-notice">${esc(this.noticeText)}</div>` : ''}
        ${panelHtml}
        <div class="title-footer">
          <span>${persistBadge}</span>
          <span>Tip: Every Town arrival auto-snapshots a Safe-Town Rollback Backup.</span>
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    this.el.addEventListener('input', (e) => {
      const target = e.target as HTMLElement;
      if (target instanceof HTMLInputElement && target.dataset.heroNameIdx !== undefined) {
        const idx = Number(target.dataset.heroNameIdx);
        if (this.setupParty[idx]) this.setupParty[idx].name = target.value;
      } else if (target instanceof HTMLInputElement && target.dataset.heroBioIdx !== undefined) {
        const idx = Number(target.dataset.heroBioIdx);
        if (this.setupParty[idx]) this.setupParty[idx].bio = target.value;
      } else if (target instanceof HTMLInputElement && target.dataset.seedInput) {
        this.setupSeedText = target.value;
      }
    });

    this.el.addEventListener('change', (e) => {
      const target = e.target as HTMLElement;
      if (target instanceof HTMLSelectElement && target.dataset.heroClassIdx !== undefined) {
        const idx = Number(target.dataset.heroClassIdx);
        if (this.setupParty[idx]) {
          this.setupParty[idx].heroClass = target.value as HeroClass;
          this.render();
        }
      } else if (target instanceof HTMLSelectElement && target.dataset.heroOriginIdx !== undefined) {
        const idx = Number(target.dataset.heroOriginIdx);
        if (this.setupParty[idx]) {
          this.setupParty[idx].backstoryId = target.value;
          this.setupParty[idx].bio = rollBioForBackstory(target.value, Math.floor(Math.random() * 9999));
          this.render();
        }
      } else if (target instanceof HTMLSelectElement && target.dataset.heroBondIdx !== undefined) {
        const idx = Number(target.dataset.heroBondIdx);
        if (this.setupParty[idx]) {
          this.setupParty[idx].bondId = target.value;
          this.render();
        }
      }
    });

    this.el.addEventListener('click', async (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-ts-action]');
      if (!target) return;
      const act = target.dataset.tsAction;

      if (act === 'pick-campaign') {
        const cid = target.dataset.campaignId;
        if (cid && cid !== getActiveCampaign().id) {
          const pack = setActiveCampaign(cid);
          await saveStore.init();
          this.setupParty = this.buildInitialSetupParty();
          this.slots = await saveStore.listSlots();
          const emptySlot = SAVE_SLOT_IDS.find((s) => !this.slots[s]);
          this.setupSlot = emptySlot ?? saveStore.getActiveSlot();
          this.mode = 'main';
          this.noticeText = `Switched world to ${pack.icon} ${pack.title} (isolated save slots).`;
          this.render();
        }
      } else if (act === 'continue-slot') {
        const slot = Number(target.dataset.slot) as SaveSlotId;
        const ok = await this.controller.loadFromSlot(slot);
        if (ok) {
          this.hide();
        } else {
          this.noticeText = `Could not load Slot ${slot}. Try restoring its Safe-Town Backup or importing a file.`;
          this.render();
        }
      } else if (act === 'open-new') {
        this.mode = 'new_game';
        this.noticeText = '';
        this.render();
      } else if (act === 'new-in-slot') {
        this.setupSlot = Number(target.dataset.slot) as SaveSlotId;
        this.mode = 'new_game';
        this.noticeText = '';
        this.render();
      } else if (act === 'open-slots') {
        this.slots = await saveStore.listSlots();
        this.mode = 'slots';
        this.noticeText = '';
        this.render();
      } else if (act === 'open-import-code') {
        this.mode = 'import_code';
        this.noticeText = '';
        this.render();
      } else if (act === 'back-main') {
        this.slots = await saveStore.listSlots();
        this.mode = 'main';
        this.noticeText = '';
        this.render();
      } else if (act === 'pick-setup-slot') {
        this.setupSlot = Number(target.dataset.slot) as SaveSlotId;
        this.render();
      } else if (act === 'set-mode') {
        this.setupForgiving = target.dataset.forgiving === '1';
        this.render();
      } else if (act === 'reroll-hero-origin') {
        const idx = Number(target.dataset.heroIdx);
        const h = this.setupParty[idx];
        if (h) {
          const otherOrigins = this.setupParty.filter((_, i) => i !== idx).map((x) => x.backstoryId);
          const otherBonds = this.setupParty.filter((_, i) => i !== idx).map((x) => x.bondId);
          const nextOrig = pickDefaultBackstoryForClass(
            h.heroClass,
            Math.floor(Math.random() * 9999),
            [...otherOrigins, h.backstoryId]
          );
          const nextBond = pickDefaultBondForClass(
            h.heroClass,
            Math.floor(Math.random() * 9999),
            [...otherBonds, h.bondId]
          );
          h.backstoryId = nextOrig.id;
          h.bondId = nextBond.id;
          h.bio = rollBioForBackstory(nextOrig.id, Math.floor(Math.random() * 9999));
          this.render();
        }
      } else if (act === 'reroll-all-origins') {
        const usedOrigins: string[] = [];
        const usedBonds: string[] = [];
        for (const h of this.setupParty) {
          const orig = pickDefaultBackstoryForClass(h.heroClass, Math.floor(Math.random() * 9999), usedOrigins);
          const bond = pickDefaultBondForClass(h.heroClass, Math.floor(Math.random() * 9999), usedBonds);
          usedOrigins.push(orig.id);
          usedBonds.push(bond.id);
          h.backstoryId = orig.id;
          h.bondId = bond.id;
          h.bio = rollBioForBackstory(orig.id, Math.floor(Math.random() * 9999));
        }
        this.render();
      } else if (act === 'launch-new') {
        if (this.slots[this.setupSlot]) {
          if (!window.confirm(`Overwrite existing campaign in Save Slot ${this.setupSlot}?`)) return;
        }
        const trimmedSeed = this.setupSeedText.trim();
        let numericSeed: number | undefined;
        if (trimmedSeed) {
          const parsedNum = Number(trimmedSeed);
          if (!Number.isNaN(parsedNum) && Number.isFinite(parsedNum)) {
            numericSeed = Math.abs(Math.floor(parsedNum)) || 1;
          } else {
            let h = 2166136261;
            for (let i = 0; i < trimmedSeed.length; i++) {
              h ^= trimmedSeed.charCodeAt(i);
              h = Math.imul(h, 16777619);
            }
            numericSeed = (h >>> 0) || 1;
          }
        }
        this.controller.startNewCampaign(this.setupSlot, numericSeed, {
          forgivingMode: this.setupForgiving,
          partySpecs: this.setupParty.map((p) => ({
            heroClass: p.heroClass,
            name: p.name,
            backstoryId: p.backstoryId,
            bio: p.bio,
            bondId: p.bondId,
          })),
        });
        this.hide();
      } else if (act === 'restore-backup') {
        const slot = Number(target.dataset.slot) as SaveSlotId;
        if (!window.confirm(`Rollback Slot ${slot} to its last Safe-Town Backup snapshot?`)) return;
        const ok = await this.controller.restoreSafeTownBackup(slot);
        if (ok) {
          this.hide();
        } else {
          this.noticeText = `No Safe-Town Backup found for Slot ${slot}.`;
          this.render();
        }
      } else if (act === 'delete-slot') {
        const slot = Number(target.dataset.slot) as SaveSlotId;
        if (!window.confirm(`Permanently erase Save Slot ${slot} and its backup?`)) return;
        await saveStore.deleteSlot(slot);
        this.slots = await saveStore.listSlots();
        this.noticeText = `Cleared Save Slot ${slot}.`;
        this.render();
      } else if (act === 'import-json-file') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          file.text().then((txt) => {
            if (this.controller.importCampaignJson(txt, this.setupSlot)) {
              this.hide();
            } else {
              this.noticeText = 'Invalid campaign JSON file.';
              this.render();
            }
          });
        };
        input.click();
      } else if (act === 'apply-save-code') {
        const ta = document.getElementById('title-save-code-input') as HTMLTextAreaElement | null;
        const raw = ta?.value ?? '';
        const decoded = await decodeSaveCode(raw);
        if (decoded) {
          this.controller.applyLoadedCampaign(
            decoded,
            this.setupSlot,
            `Imported Save Code into Slot ${this.setupSlot}!`
          );
          this.controller.snapshotSafeTownBackup();
          this.hide();
        } else {
          this.noticeText = 'Invalid or corrupted Save Code. Check that you copied the full TD1:... string!';
          this.render();
        }
      } else if (act === 'open-manual') {
        this.onOpenManual();
      } else if (act === 'open-feedback') {
        this.onOpenFeedback?.();
      }
    });
  }
}
