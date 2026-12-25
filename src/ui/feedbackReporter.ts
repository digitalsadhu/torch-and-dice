import { GameController } from '../engine/gameController';
import { encodeSaveCode } from '../engine/saveStore';
import { getCurrentDungeon, getCurrentFloor, getCurrentTown } from '../engine/world';

export type FeedbackCategory = 'bug' | 'ux' | 'mobile' | 'idea';

export interface CapturedErrorEntry {
  time: string;
  source: 'onerror' | 'unhandledrejection' | 'console.error';
  message: string;
}

const MAX_CAPTURED_ERRORS = 25;
const TESTER_NAME_STORAGE_KEY = 'torch_and_dice_tester_name';
const capturedErrors: CapturedErrorEntry[] = [];
let errorBufferInstalled = false;

function formatErrorArg(arg: unknown): string {
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}`;
  }
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

function pushCapturedError(source: CapturedErrorEntry['source'], message: string): void {
  const clean = message.trim().slice(0, 500);
  if (!clean) return;
  capturedErrors.push({
    time: new Date().toISOString().slice(11, 19),
    source,
    message: clean,
  });
  if (capturedErrors.length > MAX_CAPTURED_ERRORS) {
    capturedErrors.splice(0, capturedErrors.length - MAX_CAPTURED_ERRORS);
  }
}

/**
 * Install once near app startup to keep a lightweight ring buffer of JS/console errors
 * for bug reports without altering normal console output.
 */
export function installGlobalErrorBuffer(): void {
  if (errorBufferInstalled || typeof window === 'undefined') return;
  errorBufferInstalled = true;

  window.addEventListener('error', (ev) => {
    const loc = ev.filename ? ` (${ev.filename.split('/').pop()}:${ev.lineno}:${ev.colno})` : '';
    pushCapturedError('onerror', `${ev.message || 'Uncaught error'}${loc}`);
  });

  window.addEventListener('unhandledrejection', (ev) => {
    pushCapturedError('unhandledrejection', formatErrorArg(ev.reason));
  });

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      pushCapturedError('console.error', args.map(formatErrorArg).join(' '));
    } catch {
      // Never break console.error
    }
    origConsoleError(...args);
  };
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFeedbackEndpoint(): string {
  const raw = (import.meta.env.VITE_FEEDBACK_ENDPOINT as string | undefined) ?? '';
  return raw.trim();
}

function getBuildSha(): string {
  const raw = (import.meta.env.VITE_GIT_SHA as string | undefined) ?? '';
  return raw.trim() ? raw.trim().slice(0, 10) : 'local-dev';
}

async function compressImageSource(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  naturalW: number,
  naturalH: number,
  maxWidth = 1280
): Promise<string> {
  const scale = naturalW > maxWidth ? maxWidth / naturalW : 1;
  const outW = Math.max(1, Math.round(naturalW * scale));
  const outH = Math.max(1, Math.round(naturalH * scale));
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Unable to create screenshot canvas');
  ctx.drawImage(source, 0, 0, outW, outH);

  // Prefer WebP for compact uploads; fall back to JPEG if Safari returns PNG
  let dataUrl = c.toDataURL('image/webp', 0.82);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = c.toDataURL('image/jpeg', 0.84);
  }
  return dataUrl;
}

async function compressBlobToDataUrl(blob: Blob): Promise<string> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode attached image'));
      img.src = objectUrl;
    });
    return await compressImageSource(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function compressDataUrl(rawDataUrl: string): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not decode snapshot'));
    img.src = rawDataUrl;
  });
  return await compressImageSource(img, img.naturalWidth, img.naturalHeight);
}

function collectInlineCssText(): string {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const r of Array.from(rules)) {
        parts.push(r.cssText);
      }
    } catch {
      // Ignore cross-origin stylesheets
    }
  }
  return parts.join('\n').replace(/<\/style/gi, '<\\/style');
}

async function renderDomElementToImage(
  el: HTMLElement,
  width: number,
  height: number,
  cssText: string,
  extraStyle = ''
): Promise<HTMLImageElement | null> {
  if (width <= 0 || height <= 0) return null;
  const clone = el.cloneNode(true) as HTMLElement;

  // Sync live form values, scrolled panes, and strip non-data external images (prevents canvas taint)
  const origEls = [el, ...Array.from(el.querySelectorAll<HTMLElement>('*'))];
  const cloneEls = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>('*'))];
  const len = Math.min(origEls.length, cloneEls.length);
  for (let i = 0; i < len; i++) {
    const o = origEls[i];
    const c = cloneEls[i];
    if (o instanceof HTMLInputElement && c instanceof HTMLInputElement) {
      if (o.type === 'checkbox' || o.type === 'radio') {
        if (o.checked) c.setAttribute('checked', '');
        else c.removeAttribute('checked');
      } else {
        c.setAttribute('value', o.value);
      }
    } else if (o instanceof HTMLTextAreaElement && c instanceof HTMLTextAreaElement) {
      c.textContent = o.value;
    } else if (o instanceof HTMLImageElement && c instanceof HTMLImageElement) {
      const src = o.getAttribute('src') ?? '';
      if (src && !src.startsWith('data:')) {
        c.removeAttribute('src');
        c.style.visibility = 'hidden';
      }
    } else if (o instanceof HTMLCanvasElement && c instanceof HTMLCanvasElement) {
      c.style.visibility = 'hidden';
    }
    if (o.scrollTop > 0 || o.scrollLeft > 0) {
      c.style.overflow = 'hidden';
      const wrapper = document.createElement('div');
      wrapper.style.transform = `translate(${-o.scrollLeft}px, ${-o.scrollTop}px)`;
      while (c.firstChild) {
        wrapper.appendChild(c.firstChild);
      }
      c.appendChild(wrapper);
    }
  }

  // Ensure cloned <dialog> renders as a visible block at (0,0) inside the foreignObject box
  clone.style.position = 'static';
  clone.style.margin = '0';
  clone.style.inset = 'auto';
  clone.style.width = `${width}px`;
  clone.style.height = `${height}px`;
  clone.style.maxWidth = `${width}px`;
  clone.style.maxHeight = `${height}px`;
  clone.style.boxSizing = 'border-box';
  if (clone.tagName === 'DIALOG') {
    clone.setAttribute('open', '');
    clone.style.display = 'block';
  }

  const serializer = new XMLSerializer();
  const xhtml = serializer.serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden;position:relative;"><style>${cssText}\n${extraStyle}</style>${xhtml}</div></foreignObject></svg>`;
  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  return await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = svgDataUrl;
  });
}

export interface FeedbackDiagnostics {
  buildSha: string;
  pageUrl: string;
  timestamp: string;
  viewport: string;
  devicePixelRatio: number;
  isMobileLayout: boolean;
  hasTouch: boolean;
  userAgent: string;
  titleScreenOpen: boolean;
  openDialogs: string[];
  locationSummary: string;
  combatSummary: string;
  partySummary: string;
  recentLogs: string[];
  consoleErrors: CapturedErrorEntry[];
}

export class FeedbackReporter {
  private dialogEl: HTMLDialogElement;
  private screenshotDataUrl: string | null = null;
  private screenshotLabel = '';
  private category: FeedbackCategory = 'bug';
  private titleValue = '';
  private commentValue = '';
  private testerName = '';
  private includeDiagnostics = true;
  private submitting = false;
  private statusTone: 'idle' | 'ok' | 'err' = 'idle';
  private statusMessage = '';
  private createdIssueUrl = '';
  private createdIssueNumber: number | null = null;

  constructor(
    private controller: GameController,
    private captureCanvasSnapshot: () => string | null,
    private isTitleScreenOpen: () => boolean
  ) {
    const el = document.getElementById('feedback-dialog') as HTMLDialogElement | null;
    if (!el) throw new Error('Missing #feedback-dialog');
    this.dialogEl = el;
    try {
      this.testerName = localStorage.getItem(TESTER_NAME_STORAGE_KEY) ?? '';
    } catch {
      this.testerName = '';
    }
    this.bindEvents();
    this.installModalBugReportButtons();
  }

  /**
   * Automatically injects a compact `🐞 Report` button into every open `<dialog>` modal
   * (Inventory/Sheet, Cart, Shops, Quests, Codex, Atlas, Level-Up, Dialogue, Field Manual, etc.)
   * so playtesters can file bug reports while viewing ANY modal window!
   */
  private installModalBugReportButtons(): void {
    const injectIntoDialog = (dlg: HTMLDialogElement) => {
      if (dlg.id === 'feedback-dialog') return;
      if (dlg.querySelector('[data-modal-feedback-btn]')) return;
      const head = dlg.querySelector<HTMLElement>(
        '.panel-header, .dialog-header, .service-header, .modal-head, .building-panel-header'
      );
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm';
      btn.dataset.modalFeedbackBtn = '1';
      btn.title = 'Report a bug or suggestion while viewing this window';
      btn.textContent = '🐞 Report';
      btn.style.flexShrink = '0';
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        void this.open('bug');
      });

      if (!head) {
        // Fallback: place neatly at top-right of any dialog without a standard header bar
        btn.style.position = 'sticky';
        btn.style.top = '6px';
        btn.style.float = 'right';
        btn.style.margin = '6px 8px 0 0';
        btn.style.zIndex = '20';
        dlg.prepend(btn);
        return;
      }

      const actionsTray = head.querySelector<HTMLElement>(
        '.sheet-header-right, .service-header-actions'
      );
      const closeBtn = (actionsTray ?? head).querySelector<HTMLElement>(
        'button[data-action*="close"], .modal-close, button:last-of-type'
      );
      if (actionsTray && closeBtn) {
        actionsTray.insertBefore(btn, closeBtn);
      } else if (closeBtn && closeBtn.parentElement) {
        const parent = closeBtn.parentElement;
        if (parent === head) {
          const wrap = document.createElement('div');
          wrap.style.display = 'inline-flex';
          wrap.style.alignItems = 'center';
          wrap.style.gap = '6px';
          wrap.style.flexShrink = '0';
          head.insertBefore(wrap, closeBtn);
          wrap.appendChild(btn);
          wrap.appendChild(closeBtn);
        } else {
          parent.insertBefore(btn, closeBtn);
        }
      } else {
        head.appendChild(btn);
      }
    };

    const scanAll = () => {
      document.querySelectorAll<HTMLDialogElement>('dialog').forEach((d) => injectIntoDialog(d));
    };
    scanAll();

    const observer = new MutationObserver(() => scanAll());
    document.querySelectorAll<HTMLDialogElement>('dialog').forEach((d) => {
      if (d.id === 'feedback-dialog') return;
      observer.observe(d, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    });
  }

  public isOpen(): boolean {
    return this.dialogEl.open;
  }

  public async open(defaultCategory?: FeedbackCategory): Promise<void> {
    if (defaultCategory) {
      this.category = defaultCategory;
    } else if (window.matchMedia('(max-width: 860px)').matches) {
      this.category = 'bug';
    }
    this.statusTone = 'idle';
    this.statusMessage = '';
    this.createdIssueUrl = '';
    this.createdIssueNumber = null;
    this.submitting = false;

    // Auto-capture live viewport + HUD + any open modals (falls back cleanly to canvas-only snapshot)
    this.screenshotDataUrl = null;
    this.screenshotLabel = '';
    if (!this.isTitleScreenOpen()) {
      try {
        const composite = await this.captureCompositeViewport();
        if (composite) {
          this.screenshotDataUrl = composite.dataUrl;
          this.screenshotLabel = composite.label;
        } else {
          const raw = this.captureCanvasSnapshot();
          if (raw) {
            this.screenshotDataUrl = await compressDataUrl(raw);
            this.screenshotLabel = 'Live game viewport (auto-captured)';
          }
        }
      } catch {
        try {
          const raw = this.captureCanvasSnapshot();
          if (raw) {
            this.screenshotDataUrl = await compressDataUrl(raw);
            this.screenshotLabel = 'Live game viewport (auto-captured)';
          }
        } catch {
          this.screenshotDataUrl = null;
        }
      }
    }

    this.render();
    if (!this.dialogEl.open) {
      this.dialogEl.showModal();
    }
  }

  private async captureCompositeViewport(): Promise<{ dataUrl: string; label: string } | null> {
    const rawCanvas = this.captureCanvasSnapshot();
    const openModals = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).filter(
      (d) => d.id !== 'feedback-dialog'
    );
    const appEl = document.getElementById('app');
    const gameCanvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    const vw = Math.max(1, Math.round(window.innerWidth));
    const vh = Math.max(1, Math.round(window.innerHeight));

    const out = document.createElement('canvas');
    out.width = vw;
    out.height = vh;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#0a0e16';
    ctx.fillRect(0, 0, vw, vh);

    // 1. Draw the live game canvas at its exact viewport rect
    let drewCanvas = false;
    if (rawCanvas) {
      const canvasImg = await new Promise<HTMLImageElement | null>((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = rawCanvas;
      });
      if (canvasImg) {
        const cr = gameCanvas?.getBoundingClientRect();
        if (cr && cr.width > 0 && cr.height > 0) {
          ctx.drawImage(canvasImg, cr.left, cr.top, cr.width, cr.height);
        } else {
          ctx.drawImage(canvasImg, 0, 0, vw, vh);
        }
        drewCanvas = true;
      }
    }

    const cssText = collectInlineCssText();

    // 2. Composite the live HUD shell (#app) over/around the canvas (leaving viewport transparent so canvas shines through)
    let drewHud = false;
    if (appEl) {
      const appRect = appEl.getBoundingClientRect();
      const hudExtraCss = `
        body, #app, .app-shell, .viewport-wrap, .viewport-stage { background: transparent !important; }
        #game-canvas { visibility: hidden !important; }
      `;
      const hudImg = await renderDomElementToImage(
        appEl,
        Math.round(appRect.width) || vw,
        Math.round(appRect.height) || vh,
        cssText,
        hudExtraCss
      );
      if (hudImg) {
        ctx.drawImage(hudImg, appRect.left, appRect.top, appRect.width, appRect.height);
        drewHud = true;
      }
    }

    // 3. Composite any active modal dialogs (Inventory/Sheet, Cart, Shops, Quests, Codex, Stronghold, etc.)
    let drewModal = false;
    if (openModals.length > 0) {
      ctx.fillStyle = 'rgba(4, 8, 16, 0.62)';
      ctx.fillRect(0, 0, vw, vh);
      for (const dlg of openModals) {
        const rect = dlg.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const modalImg = await renderDomElementToImage(
          dlg,
          Math.round(rect.width),
          Math.round(rect.height),
          cssText
        );
        if (modalImg) {
          ctx.drawImage(modalImg, rect.left, rect.top, rect.width, rect.height);
          drewModal = true;
        }
      }
    }

    if (!drewCanvas && !drewHud && !drewModal) return null;

    // Compress (also verifies canvas is not tainted; throws on SecurityError so caller falls back cleanly)
    const dataUrl = await compressImageSource(out, vw, vh, 1440);
    const label = drewModal
      ? 'Live viewport + active modal (auto-captured)'
      : drewHud
        ? 'Live viewport + HUD (auto-captured)'
        : 'Live game viewport (auto-captured)';
    return { dataUrl, label };
  }

  private collectDiagnostics(): FeedbackDiagnostics {
    const state = this.controller.state;
    const loc = state.world.currentLocation;
    let locationSummary = 'Unknown';
    if (loc.kind === 'town') {
      const town = getCurrentTown(state);
      const bld = loc.buildingId ? ` / building:${loc.buildingId}` : ' / street';
      const pos = loc.buildingId ? state.townInteriorPos : state.townPos;
      const posStr = pos ? ` at (${pos.x},${pos.y})` : '';
      locationSummary = `Town: ${town?.name ?? loc.townId} (${loc.townId}${bld})${posStr} · Day ${state.world.day}`;
    } else if (loc.kind === 'overworld') {
      const hex = state.world.overworld?.partyHex;
      locationSummary = `Overworld hex (${hex?.q ?? '?'},${hex?.r ?? '?'}) · Day ${state.world.day}`;
    } else {
      const dung = getCurrentDungeon(state);
      const floor = getCurrentFloor(state);
      const leader = state.party.find((m) => m.alive) ?? state.party[0];
      const posStr = leader ? ` at (${leader.x},${leader.y})` : '';
      locationSummary = `Dungeon: ${dung?.name ?? loc.dungeonId} (${loc.dungeonId}) Depth ${loc.depth}${floor ? ` (${floor.width}x${floor.height})` : ''}${posStr} · Day ${state.world.day}`;
    }

    const combatSummary = state.combat.active
      ? `Active (Round ${state.combat.round}, Phase ${state.combat.phase}, Mode ${state.combat.actionMode})`
      : 'Inactive';

    const partySummary = state.party
      .map((m) => {
        const role = m.kind === 'hero' ? `${m.heroClass ?? 'hero'} Lv${m.level}` : `${m.hirelingRole ?? 'hireling'}`;
        return `${m.name} (${role}, ${m.alive ? `${m.hp}/${m.maxHp} HP` : 'DEAD'})`;
      })
      .join(' | ');

    const openDialogs = Array.from(document.querySelectorAll('dialog[open]'))
      .map((d) => d.id)
      .filter((id) => id && id !== 'feedback-dialog');

    const recentLogs = state.log.slice(-25).map((l) => `[${l.tone}] ${l.text}`);

    return {
      buildSha: getBuildSha(),
      pageUrl: window.location.href,
      timestamp: new Date().toISOString(),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      devicePixelRatio: Number((window.devicePixelRatio || 1).toFixed(2)),
      isMobileLayout: window.matchMedia('(max-width: 860px)').matches,
      hasTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
      userAgent: navigator.userAgent,
      titleScreenOpen: this.isTitleScreenOpen(),
      openDialogs,
      locationSummary,
      combatSummary,
      partySummary: partySummary || 'None',
      recentLogs,
      consoleErrors: [...capturedErrors],
    };
  }

  private async captureFullWindow(): Promise<void> {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      this.statusTone = 'err';
      this.statusMessage = 'Full-window capture is not supported in this browser — use Attach Image or Paste instead.';
      this.render();
      return;
    }

    // Close modal briefly so it does not cover the game screen being captured
    const wasOpen = this.dialogEl.open;
    if (wasOpen) this.dialogEl.close();

    let stream: MediaStream | null = null;
    try {
      const constraints: DisplayMediaStreamOptions & { preferCurrentTab?: boolean } = {
        video: true,
        audio: false,
        preferCurrentTab: true,
      };
      stream = await navigator.mediaDevices.getDisplayMedia(constraints);
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      // Wait a tick for decoded frame dimensions
      await new Promise((r) => window.setTimeout(r, 120));
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        this.screenshotDataUrl = await compressImageSource(video, video.videoWidth, video.videoHeight, 1440);
        this.screenshotLabel = `Full window capture (${video.videoWidth}x${video.videoHeight})`;
        this.statusTone = 'idle';
        this.statusMessage = '';
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name !== 'NotAllowedError' && name !== 'AbortError') {
        this.statusTone = 'err';
        this.statusMessage = 'Could not capture window — you can still upload or paste a screenshot.';
      }
    } finally {
      if (stream) {
        for (const track of stream.getTracks()) track.stop();
      }
      this.render();
      if (wasOpen && !this.dialogEl.open) {
        this.dialogEl.showModal();
      }
    }
  }

  private async buildPlaintextFallback(diag: FeedbackDiagnostics, saveCode: string | null): Promise<string> {
    const lines = [
      `## [${this.category.toUpperCase()}] ${this.titleValue.trim() || 'Playtest Report'}`,
      this.testerName.trim() ? `**Tester:** ${this.testerName.trim()}` : '',
      '',
      this.commentValue.trim(),
      '',
      '### Diagnostics',
      `- Build: \`${diag.buildSha}\``,
      `- Viewport: ${diag.viewport} (DPR ${diag.devicePixelRatio}, mobile=${diag.isMobileLayout}, touch=${diag.hasTouch})`,
      `- Location: ${diag.locationSummary}`,
      `- Combat: ${diag.combatSummary}`,
      `- Party: ${diag.partySummary}`,
      diag.consoleErrors.length > 0
        ? `- Console Errors:\n${diag.consoleErrors.map((e) => `  - [${e.time}] (${e.source}) ${e.message}`).join('\n')}`
        : '- Console Errors: none',
      saveCode ? `\n### Save Code\n\`\`\`\n${saveCode}\n\`\`\`` : '',
    ];
    return lines.filter((l) => l !== undefined).join('\n');
  }

  private async submitReport(): Promise<void> {
    if (this.submitting) return;
    const title = this.titleValue.trim();
    const comment = this.commentValue.trim();
    if (!title || !comment) {
      this.statusTone = 'err';
      this.statusMessage = 'Please enter both a short summary and a description before submitting.';
      this.render();
      return;
    }

    try {
      if (this.testerName.trim()) {
        localStorage.setItem(TESTER_NAME_STORAGE_KEY, this.testerName.trim());
      }
    } catch {
      // ignore storage errors
    }

    const endpoint = getFeedbackEndpoint();
    this.submitting = true;
    this.statusTone = 'idle';
    this.statusMessage = 'Preparing report & uploading to GitHub...';
    this.render();

    try {
      const diagnostics = this.includeDiagnostics ? this.collectDiagnostics() : null;
      let saveCode: string | null = null;
      if (this.includeDiagnostics && !this.isTitleScreenOpen()) {
        try {
          saveCode = await encodeSaveCode(this.controller.state);
        } catch {
          saveCode = null;
        }
      }

      if (!endpoint) {
        const text = await this.buildPlaintextFallback(diagnostics ?? this.collectDiagnostics(), saveCode);
        try {
          await navigator.clipboard.writeText(text);
          this.statusTone = 'ok';
          this.statusMessage =
            'Feedback relay URL (VITE_FEEDBACK_ENDPOINT) is not configured in this build — copied full report to clipboard!';
        } catch {
          this.statusTone = 'err';
          this.statusMessage = 'Feedback relay URL (VITE_FEEDBACK_ENDPOINT) is not configured in this build.';
        }
        this.submitting = false;
        this.render();
        return;
      }

      const payload = {
        category: this.category,
        title,
        comment,
        testerName: this.testerName.trim() || undefined,
        screenshotDataUrl: this.screenshotDataUrl || undefined,
        diagnostics,
        saveCode: saveCode || undefined,
      };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        issueUrl?: string;
        issueNumber?: number;
        error?: string;
      };

      if (!res.ok || !body.ok) {
        throw new Error(body.error || `Server returned HTTP ${res.status}`);
      }

      this.statusTone = 'ok';
      this.createdIssueUrl = body.issueUrl ?? '';
      this.createdIssueNumber = body.issueNumber ?? null;
      this.statusMessage = body.issueNumber
        ? `Thanks! Created GitHub Issue #${body.issueNumber}.`
        : 'Thanks! Your report has been submitted to GitHub.';
      this.titleValue = '';
      this.commentValue = '';
      this.submitting = false;
      this.render();
    } catch (err) {
      this.submitting = false;
      this.statusTone = 'err';
      this.statusMessage = `Could not submit report: ${err instanceof Error ? err.message : String(err)}`;
      this.render();
    }
  }

  private bindEvents(): void {
    this.dialogEl.addEventListener('click', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-fb-action]');
      if (!target) return;
      const action = target.dataset.fbAction;
      if (action === 'close') {
        this.dialogEl.close();
      } else if (action === 'pick-cat') {
        const cat = target.dataset.cat as FeedbackCategory | undefined;
        if (cat) {
          this.category = cat;
          this.render();
        }
      } else if (action === 'capture-window') {
        void this.captureFullWindow();
      } else if (action === 'attach-file') {
        const input = this.dialogEl.querySelector<HTMLInputElement>('[data-fb-file]');
        input?.click();
      } else if (action === 'clear-screenshot') {
        this.screenshotDataUrl = null;
        this.screenshotLabel = '';
        this.render();
      } else if (action === 'submit') {
        void this.submitReport();
      }
    });

    this.dialogEl.addEventListener('input', (ev) => {
      const el = ev.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!el) return;
      if (el.dataset.fbField === 'title') this.titleValue = el.value;
      else if (el.dataset.fbField === 'comment') this.commentValue = el.value;
      else if (el.dataset.fbField === 'tester') this.testerName = el.value;
    });

    this.dialogEl.addEventListener('change', (ev) => {
      const el = ev.target as HTMLInputElement | null;
      if (!el) return;
      if (el.dataset.fbField === 'diag') {
        this.includeDiagnostics = el.checked;
      } else if (el.dataset.fbFile !== undefined) {
        const file = el.files?.[0];
        if (file) {
          void compressBlobToDataUrl(file)
            .then((url) => {
              this.screenshotDataUrl = url;
              this.screenshotLabel = `Attached: ${file.name}`;
              this.statusTone = 'idle';
              this.statusMessage = '';
              this.render();
            })
            .catch(() => {
              this.statusTone = 'err';
              this.statusMessage = 'Could not read that image file.';
              this.render();
            });
        }
      }
    });

    this.dialogEl.addEventListener('paste', (ev) => {
      const items = ev.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            ev.preventDefault();
            void compressBlobToDataUrl(blob)
              .then((url) => {
                this.screenshotDataUrl = url;
                this.screenshotLabel = 'Pasted from clipboard';
                this.statusTone = 'idle';
                this.statusMessage = '';
                this.render();
              })
              .catch(() => {
                this.statusTone = 'err';
                this.statusMessage = 'Could not read pasted image.';
                this.render();
              });
            break;
          }
        }
      }
    });
  }

  private render(): void {
    const canDisplayCapture =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
    const categories: Array<{ id: FeedbackCategory; label: string }> = [
      { id: 'bug', label: 'Bug' },
      { id: 'ux', label: 'UX / Confusing' },
      { id: 'mobile', label: 'Mobile Layout' },
      { id: 'idea', label: 'Suggestion' },
    ];
    const catButtons = categories
      .map(
        (c) =>
          `<button type="button" class="btn btn-sm ${this.category === c.id ? 'btn-gold active' : ''}" data-fb-action="pick-cat" data-cat="${c.id}">${c.label}</button>`
      )
      .join('');

    const statusHtml = this.statusMessage
      ? `<div class="fb-status ${this.statusTone}">
          <span>${esc(this.statusMessage)}</span>
          ${
            this.createdIssueUrl
              ? ` <a href="${esc(this.createdIssueUrl)}" target="_blank" rel="noopener noreferrer" class="fb-issue-link">View Issue${this.createdIssueNumber ? ` #${this.createdIssueNumber}` : ''} ↗</a>`
              : ''
          }
        </div>`
      : '';

    const screenshotHtml = this.screenshotDataUrl
      ? `
        <div class="fb-shot-preview-wrap">
          <img class="fb-shot-preview" src="${this.screenshotDataUrl}" alt="Attached screenshot preview" />
          <div class="fb-shot-meta">
            <span>${esc(this.screenshotLabel || 'Screenshot attached')}</span>
            <button type="button" class="btn btn-sm" data-fb-action="clear-screenshot" ${this.submitting ? 'disabled' : ''}>Remove</button>
          </div>
        </div>`
      : `<div class="fb-shot-empty">No screenshot attached yet. Upload a screenshot, paste (Ctrl/Cmd+V), or capture the window below.</div>`;

    this.dialogEl.innerHTML = `
      <div class="dialog-shell">
        <div class="panel-header">
          <span>🐞 REPORT BUG OR FEEDBACK</span>
          <button type="button" class="btn btn-sm" data-fb-action="close">✕ Close</button>
        </div>
        <div class="fb-body">
          ${statusHtml}

          <div class="fb-field">
            <label class="fb-label">Type</label>
            <div class="fb-cat-row">${catButtons}</div>
          </div>

          <div class="fb-field">
            <label class="fb-label" for="fb-title-input">Short Summary</label>
            <input id="fb-title-input" type="text" class="title-input" data-fb-field="title" maxlength="120" value="${esc(this.titleValue)}" placeholder="e.g. Level up button doesn't open dialog on mobile" ${this.submitting ? 'disabled' : ''} />
          </div>

          <div class="fb-field">
            <label class="fb-label" for="fb-comment-input">What happened?</label>
            <textarea id="fb-comment-input" class="fb-textarea" data-fb-field="comment" rows="4" maxlength="3000" placeholder="Describe what you did, what happened, and what you expected..." ${this.submitting ? 'disabled' : ''}>${esc(this.commentValue)}</textarea>
          </div>

          <div class="fb-field">
            <div class="fb-shot-head">
              <label class="fb-label" style="margin:0;">Screenshot</label>
              <div class="fb-shot-btns">
                ${canDisplayCapture ? `<button type="button" class="btn btn-sm" data-fb-action="capture-window" ${this.submitting ? 'disabled' : ''} title="Capture full browser tab including HUD &amp; menus">📷 Capture Full Window</button>` : ''}
                <button type="button" class="btn btn-sm" data-fb-action="attach-file" ${this.submitting ? 'disabled' : ''} title="Pick a screenshot from your device (or paste with Ctrl/Cmd+V)">📎 Attach Image</button>
                <input type="file" accept="image/*" data-fb-file hidden />
              </div>
            </div>
            ${screenshotHtml}
          </div>

          <div class="fb-row-split">
            <div class="fb-field" style="flex:1 1 160px;">
              <label class="fb-label" for="fb-tester-input">Your Name (optional)</label>
              <input id="fb-tester-input" type="text" class="title-input" data-fb-field="tester" maxlength="40" value="${esc(this.testerName)}" placeholder="e.g. Alex" ${this.submitting ? 'disabled' : ''} />
            </div>
          </div>

          <label class="fb-checkbox-row">
            <input type="checkbox" data-fb-field="diag" ${this.includeDiagnostics ? 'checked' : ''} ${this.submitting ? 'disabled' : ''} />
            <span>Include diagnostics (build <code>${esc(getBuildSha())}</code>, viewport, recent log, JS errors${this.isTitleScreenOpen() ? '' : ', &amp; save snapshot'})</span>
          </label>

          <div class="fb-footer">
            <button type="button" class="btn" data-fb-action="close" ${this.submitting ? 'disabled' : ''}>Close</button>
            <button type="button" class="btn btn-gold" data-fb-action="submit" ${this.submitting ? 'disabled' : ''}>${this.submitting ? 'Submitting...' : 'Submit to GitHub'}</button>
          </div>
        </div>
      </div>
    `;
  }
}
