import type { CampaignState, HeroClass } from './types';
import { getCalendarDate } from '../core/calendar';
import { migrateCampaignState } from './world';

export type SaveSlotId = 1 | 2 | 3;
export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3];

export interface SaveSlotSummary {
  slot: SaveSlotId;
  updatedAt: number;
  day: number;
  dateLabel: string;
  locationLabel: string;
  partySummary: string;
  partyClasses: HeroClass[];
  heroCount: number;
  maxLevel: number;
  totalGp: number;
  bossesCleared: number;
  totalDungeons: number;
  forgivingMode: boolean;
  hasBackup: boolean;
  backupUpdatedAt?: number;
  backupDay?: number;
}

interface StoredRecord {
  key: string;
  updatedAt: number;
  json: string;
  summary: Omit<SaveSlotSummary, 'hasBackup' | 'backupUpdatedAt' | 'backupDay'>;
}

export interface DesktopBridge {
  isDesktop: true;
  getSavesDir: () => Promise<string>;
  putSaveRecord: (key: string, payloadJson: string) => Promise<boolean>;
  getSaveRecord: (key: string) => Promise<string | null>;
  deleteSaveRecord: (key: string) => Promise<boolean>;
  openSavesFolder: () => Promise<void>;
  toggleFullscreen: () => Promise<boolean>;
  quit: () => Promise<void>;
}

export function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { desktopBridge?: DesktopBridge }).desktopBridge;
  return bridge && bridge.isDesktop ? bridge : null;
}

const DB_NAME = 'torch_and_dice_saves_db';
const DB_VERSION = 1;
const STORE_NAME = 'slots';
const LEGACY_LS_KEY = 'torch_and_dice_bx_campaign_v1';
const ACTIVE_SLOT_KEY = 'torch_and_dice_active_slot';
const LAST_EXPORT_KEY = 'torch_and_dice_last_export_day';

export function buildSaveSummary(
  slot: SaveSlotId,
  state: CampaignState,
  updatedAt = Date.now()
): Omit<SaveSlotSummary, 'hasBackup' | 'backupUpdatedAt' | 'backupDay'> {
  const cal = getCalendarDate(state.world.day ?? 1);
  const loc = state.world.currentLocation;
  let locationLabel = 'Oakhaven';
  if (loc.kind === 'town') {
    locationLabel = state.world.towns[loc.townId]?.name ?? loc.townId;
  } else if (loc.kind === 'overworld') {
    locationLabel = `Borderlands Atlas (${loc.q}, ${loc.r})`;
  } else if (loc.kind === 'dungeon') {
    const d = state.world.dungeons[loc.dungeonId];
    locationLabel = d ? `${d.name} · Fl ${loc.depth}` : `Wilderness Skirmish`;
  }
  const heroes = (state.party ?? []).filter((m) => m.alive && m.kind === 'hero');
  const maxLevel = heroes.length > 0 ? Math.max(...heroes.map((h) => h.level)) : 1;
  const partySummary =
    heroes.length > 0
      ? heroes.map((h) => `${h.name} (Lv${h.level})`).join(' · ')
      : 'No living heroes (Recruit in Town)';
  const partyClasses = heroes
    .map((h) => h.heroClass)
    .filter((c): c is HeroClass => Boolean(c));
  const totalGp = (state.treasuryGp ?? 0) + (state.bankedGp ?? 0);
  const allDungeons = Object.values(state.world.dungeons ?? {});
  const bossesCleared = allDungeons.filter((d) => d.bossDefeated).length;

  return {
    slot,
    updatedAt,
    day: state.world.day ?? 1,
    dateLabel: cal.formattedDate,
    locationLabel,
    partySummary,
    partyClasses,
    heroCount: heroes.length,
    maxLevel,
    totalGp,
    bossesCleared,
    totalDungeons: allDungeons.length,
    forgivingMode: Boolean(state.world.forgivingMode),
  };
}

class CampaignSaveStore {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private activeSlot: SaveSlotId = 1;
  private namespace = '';
  public persistentGranted: boolean | null = null;
  public isFileBacked = false;
  public desktopSavesDir: string | null = null;

  constructor() {
    this.reloadActiveSlotFromStorage();
  }

  private getDbName(): string {
    return this.namespace ? `torch_and_dice_saves_${this.namespace}` : DB_NAME;
  }

  private getActiveSlotStorageKey(): string {
    return this.namespace ? `${ACTIVE_SLOT_KEY}_${this.namespace}` : ACTIVE_SLOT_KEY;
  }

  private getLastExportStorageKey(): string {
    return this.namespace ? `${LAST_EXPORT_KEY}_${this.namespace}` : LAST_EXPORT_KEY;
  }

  private getDiskKey(key: string): string {
    return this.namespace ? `${this.namespace}__${key}` : key;
  }

  private reloadActiveSlotFromStorage(): void {
    try {
      const savedSlot = Number(localStorage.getItem(this.getActiveSlotStorageKey()));
      if (savedSlot === 1 || savedSlot === 2 || savedSlot === 3) {
        this.activeSlot = savedSlot;
      } else {
        this.activeSlot = 1;
      }
    } catch {
      this.activeSlot = 1;
    }
  }

  /** Switches active campaign save namespace ('' preserves legacy default Borderlands saves). */
  public setCampaignNamespace(namespace: string): void {
    const clean = namespace.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (clean === this.namespace) return;
    if (this.dbPromise) {
      void this.dbPromise.then((db) => {
        try {
          db?.close();
        } catch {
          // ignore
        }
      });
    }
    this.dbPromise = null;
    this.namespace = clean;
    this.reloadActiveSlotFromStorage();
  }

  public getCampaignNamespace(): string {
    return this.namespace;
  }

  public getActiveSlot(): SaveSlotId {
    return this.activeSlot;
  }

  public setActiveSlot(slot: SaveSlotId): void {
    this.activeSlot = slot;
    try {
      localStorage.setItem(this.getActiveSlotStorageKey(), String(slot));
    } catch {
      // ignore
    }
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;
    const dbName = this.getDbName();
    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(dbName, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  private async putRecord(rec: StoredRecord): Promise<void> {
    const bridge = getDesktopBridge();
    if (bridge) {
      try {
        await bridge.putSaveRecord(this.getDiskKey(rec.key), JSON.stringify(rec));
      } catch {
        // Fall through to IndexedDB fallback if disk write fails
      }
    }
    const db = await this.openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(rec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    // Mirror active primary slot to legacy localStorage only for default Borderlands namespace (<3.5MB)
    if (!bridge && !this.namespace && rec.key === `slot_${this.activeSlot}` && rec.json.length < 3_500_000) {
      try {
        localStorage.setItem(LEGACY_LS_KEY, rec.json);
      } catch {
        // IndexedDB holds the authoritative copy even if localStorage quota is full!
      }
    }
  }

  private async getRecord(key: string): Promise<StoredRecord | null> {
    const bridge = getDesktopBridge();
    if (bridge) {
      try {
        const raw = await bridge.getSaveRecord(this.getDiskKey(key));
        if (raw) {
          const parsed = JSON.parse(raw) as StoredRecord;
          if (parsed && typeof parsed.json === 'string') return parsed;
        }
      } catch {
        // Fall back to IndexedDB if file is absent or unreadable
      }
    }
    const db = await this.openDb();
    if (db) {
      const rec = await new Promise<StoredRecord | null>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => resolve((req.result as StoredRecord | undefined) ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (rec) {
        if (bridge) {
          try {
            await bridge.putSaveRecord(this.getDiskKey(rec.key), JSON.stringify(rec));
          } catch {
            // ignore one-time disk migration failure
          }
        }
        return rec;
      }
    }
    return null;
  }

  private async deleteRecord(key: string): Promise<void> {
    const bridge = getDesktopBridge();
    if (bridge) {
      try {
        await bridge.deleteSaveRecord(this.getDiskKey(key));
      } catch {
        // ignore
      }
    }
    const db = await this.openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }

  /** Initializes Desktop disk saves (when in Electron) or IndexedDB, and migrates any legacy save into Slot 1. */
  public async init(): Promise<void> {
    const bridge = getDesktopBridge();
    if (bridge) {
      this.isFileBacked = true;
      this.persistentGranted = true;
      try {
        this.desktopSavesDir = await bridge.getSavesDir();
      } catch {
        this.desktopSavesDir = null;
      }
    } else if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      try {
        this.persistentGranted = await navigator.storage.persist();
      } catch {
        this.persistentGranted = null;
      }
    }
    await this.openDb();

    // If running on desktop, mirror any pre-existing IndexedDB slots onto disk automatically
    if (bridge) {
      for (const slot of SAVE_SLOT_IDS) {
        await this.getRecord(`slot_${slot}`);
        await this.getRecord(`backup_${slot}`);
      }
    }

    // Seamlessly migrate legacy single-slot localStorage save into Slot 1 for default namespace only
    if (!this.namespace) {
      const existing1 = await this.getRecord('slot_1');
      if (!existing1) {
        try {
          const legacyRaw = localStorage.getItem(LEGACY_LS_KEY);
          if (legacyRaw) {
            const parsed = migrateCampaignState(JSON.parse(legacyRaw) as CampaignState);
            if (parsed) {
              await this.saveToSlot(1, parsed);
              await this.saveTownBackup(1, parsed);
            }
          }
        } catch {
          // ignore corrupt legacy data
        }
      }
    }
  }

  public async saveToSlot(slot: SaveSlotId, state: CampaignState): Promise<void> {
    const now = Date.now();
    const json = JSON.stringify(state);
    const rec: StoredRecord = {
      key: `slot_${slot}`,
      updatedAt: now,
      json,
      summary: buildSaveSummary(slot, state, now),
    };
    await this.putRecord(rec);
  }

  /** Rolling Safe-Town Backup snapshot (created automatically when entering Town or resting at an Inn!). */
  public async saveTownBackup(slot: SaveSlotId, state: CampaignState): Promise<void> {
    const now = Date.now();
    const json = JSON.stringify(state);
    const rec: StoredRecord = {
      key: `backup_${slot}`,
      updatedAt: now,
      json,
      summary: buildSaveSummary(slot, state, now),
    };
    await this.putRecord(rec);
  }

  public async loadFromSlot(slot: SaveSlotId): Promise<CampaignState | null> {
    const rec = await this.getRecord(`slot_${slot}`);
    if (rec?.json) {
      try {
        return migrateCampaignState(JSON.parse(rec.json) as CampaignState);
      } catch {
        // Fall through to backup!
      }
    }
    // Auto-recover from safe-town backup if primary record was missing/corrupted
    const bak = await this.getRecord(`backup_${slot}`);
    if (bak?.json) {
      try {
        return migrateCampaignState(JSON.parse(bak.json) as CampaignState);
      } catch {
        return null;
      }
    }
    // Final fallback: legacy localStorage for Slot 1 in default namespace
    if (!this.namespace && slot === 1) {
      try {
        const legacyRaw = localStorage.getItem(LEGACY_LS_KEY);
        if (legacyRaw) return migrateCampaignState(JSON.parse(legacyRaw) as CampaignState);
      } catch {
        return null;
      }
    }
    return null;
  }

  public async loadTownBackup(slot: SaveSlotId): Promise<CampaignState | null> {
    const bak = await this.getRecord(`backup_${slot}`);
    if (!bak?.json) return null;
    try {
      return migrateCampaignState(JSON.parse(bak.json) as CampaignState);
    } catch {
      return null;
    }
  }

  public async deleteSlot(slot: SaveSlotId): Promise<void> {
    await this.deleteRecord(`slot_${slot}`);
    await this.deleteRecord(`backup_${slot}`);
    if (!this.namespace && slot === this.activeSlot) {
      try {
        localStorage.removeItem(LEGACY_LS_KEY);
      } catch {
        // ignore
      }
    }
  }

  public async listSlots(): Promise<Record<SaveSlotId, SaveSlotSummary | null>> {
    const out: Record<SaveSlotId, SaveSlotSummary | null> = { 1: null, 2: null, 3: null };
    for (const slot of SAVE_SLOT_IDS) {
      const rec = await this.getRecord(`slot_${slot}`);
      const bak = await this.getRecord(`backup_${slot}`);
      if (rec?.summary) {
        out[slot] = {
          ...rec.summary,
          hasBackup: Boolean(bak),
          backupUpdatedAt: bak?.updatedAt,
          backupDay: bak?.summary?.day,
        };
      } else if (bak?.summary) {
        out[slot] = {
          ...bak.summary,
          hasBackup: true,
          backupUpdatedAt: bak.updatedAt,
          backupDay: bak.summary.day,
        };
      }
    }
    return out;
  }

  public markExported(day: number): void {
    try {
      localStorage.setItem(this.getLastExportStorageKey(), String(day));
    } catch {
      // ignore
    }
  }

  public getLastExportDay(): number {
    try {
      return Number(localStorage.getItem(this.getLastExportStorageKey()) ?? 0);
    } catch {
      return 0;
    }
  }
}

export const saveStore = new CampaignSaveStore();

export function buildBackupFilename(state: CampaignState, slot: SaveSlotId): string {
  const loc = state.world.currentLocation;
  const place =
    loc.kind === 'town'
      ? loc.townId
      : loc.kind === 'dungeon'
        ? loc.dungeonId
        : 'overworld';
  const cleanPlace = place.replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
  return `torch-and-dice-slot${slot}-day${state.world.day}-${cleanPlace}.json`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Compresses a campaign into a compact copy/paste Save Code (`TD1:...` gzip or `TD0:...` UTF-8 fallback). */
export async function encodeSaveCode(state: CampaignState): Promise<string> {
  const json = JSON.stringify(state);
  const utf8 = new TextEncoder().encode(json);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      writer.write(utf8);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return `TD1:${bytesToBase64Url(new Uint8Array(buf))}`;
    } catch {
      // fall back to uncompressed TD0
    }
  }
  return `TD0:${bytesToBase64Url(utf8)}`;
}

/** Decodes a `TD1:` (gzip) or `TD0:` (raw) Save Code (or plain JSON!) back into a migrated CampaignState. */
export async function decodeSaveCode(rawInput: string): Promise<CampaignState | null> {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.startsWith('{')) {
      return migrateCampaignState(JSON.parse(trimmed) as CampaignState);
    }
    if (trimmed.startsWith('TD1:') && typeof DecompressionStream !== 'undefined') {
      const bytes = base64UrlToBytes(trimmed.slice(4));
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      writer.write(bytes as unknown as BufferSource);
      writer.close();
      const text = await new Response(ds.readable).text();
      return migrateCampaignState(JSON.parse(text) as CampaignState);
    }
    if (trimmed.startsWith('TD0:')) {
      const bytes = base64UrlToBytes(trimmed.slice(4));
      const text = new TextDecoder().decode(bytes);
      return migrateCampaignState(JSON.parse(text) as CampaignState);
    }
    return null;
  } catch {
    return null;
  }
}
