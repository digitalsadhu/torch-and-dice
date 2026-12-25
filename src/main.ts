import './style.css';
import { registerAllCampaigns } from './campaigns';
import { GameController } from './engine/gameController';
import { saveStore } from './engine/saveStore';
import { CanvasRenderer } from './render/canvasRenderer';
import { HudController } from './ui/hud';
import { TitleScreenController } from './ui/titleScreen';
import { FeedbackReporter, installGlobalErrorBuffer } from './ui/feedbackReporter';
import { music } from './audio/music';
import { ambience } from './audio/ambience';
import { CombatActionMode, SpellId } from './engine/types';
import { loadPlaytestPayload } from './editor/playtestBridge';

function spellToMode(spell: SpellId): CombatActionMode | null {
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
    case 'striking':
      return 'cast_striking';
    case 'cure-disease':
      return 'cast_cure_disease';
    case 'continual-light':
      return 'cast_continual_light';
    case 'remove-curse':
      return 'cast_remove_curse';
    default:
      return null;
  }
}

async function bootstrap(): Promise<void> {
  installGlobalErrorBuffer();
  registerAllCampaigns();
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #game-canvas');

  const isPlaytest = new URLSearchParams(window.location.search).get('playtest') === '1';
  const playtestPayload = isPlaytest ? loadPlaytestPayload() : null;

  // Initialize IndexedDB Multi-Slot Save Store & auto-migrate legacy localStorage save into Slot 1
  await saveStore.init();

  const controller = new GameController();
  if (playtestPayload) {
    controller.launchPlaytestSession(playtestPayload);
  } else {
    const activeSlot = saveStore.getActiveSlot();
    const existingSlots = await saveStore.listSlots();
    if (existingSlots[activeSlot]) {
      await controller.loadFromSlot(activeSlot, { silent: true });
    }
  }

  let hudRef: HudController | null = null;
  let titleScreenRef: TitleScreenController | null = null;
  let feedbackRef: FeedbackReporter | null = null;
  const renderer = new CanvasRenderer(canvas, controller, (action) => {
    if (action.kind === 'building') {
      hudRef?.setTownView({ kind: 'building', buildingId: action.buildingId });
    } else if (action.kind === 'quests') {
      hudRef?.openQuestJournal();
    } else if (action.kind === 'map') {
      controller.enterOverworld();
    } else if (action.kind === 'overview') {
      hudRef?.setTownView({ kind: 'overview' });
    } else if (action.kind === 'dungeon') {
      hudRef?.setTownView({ kind: 'overview' });
      controller.descendToDungeon(action.dungeonId);
    }
  });
  // Sync exact visual viewport height into --app-vh so iOS Safari's floating bottom toolbar never hides the action bar!
  const syncVisualViewportHeight = () => {
    const h = Math.round(window.visualViewport?.height ?? window.innerHeight);
    if (h > 100) {
      document.documentElement.style.setProperty('--app-vh', `${h}px`);
    }
  };
  syncVisualViewportHeight();
  window.visualViewport?.addEventListener('resize', syncVisualViewportHeight);
  window.visualViewport?.addEventListener('scroll', syncVisualViewportHeight);
  window.addEventListener('resize', syncVisualViewportHeight);
  window.addEventListener('orientationchange', () => window.setTimeout(syncVisualViewportHeight, 120));

  const hud = new HudController(
    controller,
    (view) => {
      renderer.showRegionMap = view.kind === 'map';
      renderer.selectedTownHotspotId =
        view.kind === 'building'
          ? view.buildingId
          : view.kind === 'quests'
            ? 'quests'
            : view.kind === 'map'
              ? 'map'
              : null;
    },
    () => renderer.toggleCrt(),
    () => renderer.crtEnabled,
    () => renderer.toggleShaderFx(),
    () => renderer.shaderFxEnabled,
    () => {
      void titleScreenRef?.show('main');
    },
    () => {
      void feedbackRef?.open();
    },
    () => renderer.toggleMinimap(),
    () => renderer.minimapEnabled,
    (factor) => renderer.zoomOverworld(factor),
    () => renderer.centerOverworldOnParty(),
    () => renderer.toggleOverworldAtlasView()
  );
  hudRef = hud;

  const titleScreen = new TitleScreenController(
    controller,
    () => hud.openFieldManual('controls'),
    () => hud.render(),
    () => {
      void feedbackRef?.open();
    }
  );
  titleScreenRef = titleScreen;

  const feedback = new FeedbackReporter(
    controller,
    () => renderer.captureSnapshotDataUrl(),
    () => titleScreen.isOpen()
  );
  feedbackRef = feedback;

  controller.onTownPanelAction = (action) => {
    if (action.kind === 'building') {
      hudRef?.setTownView({
        kind: 'building',
        buildingId: action.buildingId,
        stationId: action.stationId ?? null,
      });
    } else if (action.kind === 'station') {
      hudRef?.setTownView({
        kind: 'building',
        buildingId: action.buildingId,
        stationId: action.stationId,
      });
    } else if (action.kind === 'exit_building') {
      hudRef?.setTownView({ kind: 'overview' });
    } else if (action.kind === 'quests') {
      hudRef?.openQuestJournal();
    } else if (action.kind === 'map') {
      controller.enterOverworld();
    } else if (action.kind === 'overview') {
      hudRef?.setTownView({ kind: 'overview' });
    }
  };

  controller.onOpenStrongholdTab = (tab) => {
    hudRef?.openStrongholdDialog(tab);
  };

  controller.subscribe(() => {
    hud.render();
    music.syncToGameState(controller.state);
    ambience.syncToGameState(controller.state);
  });

  hud.render();
  music.syncToGameState(controller.state);
  ambience.syncToGameState(controller.state);
  renderer.start();

  if (playtestPayload) {
    titleScreen.hide();
    const bar = document.createElement('div');
    bar.id = 'playtest-sandbox-bar';
    const viewportArea = document.querySelector('.viewport-area') as HTMLElement | null;
    bar.style.cssText = viewportArea
      ? 'position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:8px;padding:4px 10px;background:rgba(13,22,18,0.92);border:1.5px solid #3dc975;border-radius:6px;box-shadow:0 4px 16px rgba(0,0,0,0.65);font:700 11px ui-monospace,SFMono-Regular,Menlo,monospace;color:#8dffb8;letter-spacing:0.03em;white-space:nowrap;'
      : 'position:fixed;bottom:8px;right:12px;z-index:9999;display:flex;align-items:center;gap:8px;padding:4px 10px;background:rgba(13,22,18,0.92);border:1.5px solid #3dc975;border-radius:6px;box-shadow:0 4px 16px rgba(0,0,0,0.65);font:700 11px ui-monospace,SFMono-Regular,Menlo,monospace;color:#8dffb8;letter-spacing:0.03em;white-space:nowrap;';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = `🧪 PLAYTEST: ${playtestPayload.dungeonName} (Fl ${playtestPayload.startDepth}) · Saves Off`;

    const mkBtn = (label: string, onClick: () => void) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText =
        'padding:3px 8px;background:#1c3d2a;color:#e6fff0;border:1px solid #3dc975;border-radius:4px;font:inherit;cursor:pointer;';
      btn.addEventListener('click', onClick);
      return btn;
    };

    const reloadBtn = mkBtn('↻ Reload Draft', () => {
      const fresh = loadPlaytestPayload();
      if (fresh) {
        titleSpan.textContent = `🧪 PLAYTEST: ${fresh.dungeonName} (Fl ${fresh.startDepth}) · Saves Off`;
        controller.launchPlaytestSession(fresh);
      }
    });
    const editorBtn = mkBtn('⚒ Editor', () => {
      const edUrl = new URL('./editor.html', window.location.href).toString();
      window.open(edUrl, 'torch_and_dice_editor') || (window.location.href = edUrl);
    });

    bar.append(titleSpan, reloadBtn, editorBtn);
    (viewportArea ?? document.body).appendChild(bar);
  } else {
    await titleScreen.show('main');
  }

  // Smooth held-key directional walk loop (eliminates OS key-repeat stall while keeping 1-tile-per-press precision!)
  type DirId = 'up' | 'down' | 'left' | 'right';
  const dirVectors: Record<DirId, [number, number]> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  const keyToDir: Record<string, DirId> = {
    arrowup: 'up',
    w: 'up',
    arrowdown: 'down',
    s: 'down',
    arrowleft: 'left',
    a: 'left',
    arrowright: 'right',
    d: 'right',
  };
  const codeToDir: Record<string, DirId> = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
  };
  const resolveDirId = (e: KeyboardEvent): DirId | null => {
    const lower = e.key.toLowerCase();
    if (keyToDir[lower]) return keyToDir[lower];
    // Respect actual keyboard layout (AZERTY, QWERTZ, Dvorak): never let physical QWERTY scan codes
    // hijack printed ASCII letters (e.g., French 'Q' is on KeyA and must Swap Weapons, not move left!).
    if (/^[a-z]$/.test(lower)) return null;
    return codeToDir[e.code] ?? null;
  };

  /** Keyboard ArrowUp/ArrowDown/Enter navigation for choice dialogs & modals */
  const handleDialogChoiceArrows = (
    dialogEl: HTMLElement,
    e: KeyboardEvent,
    buttonSelector = 'button:not(:disabled)'
  ): boolean => {
    const btns = Array.from(dialogEl.querySelectorAll<HTMLButtonElement>(buttonSelector)).filter(
      (b) => b.offsetParent !== null && !b.disabled
    );
    if (btns.length === 0) return false;
    const activeIdx = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = activeIdx === -1 ? 0 : (activeIdx + 1) % btns.length;
      btns[next].focus();
      btns[next].scrollIntoView({ block: 'nearest' });
      return true;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = activeIdx <= 0 ? btns.length - 1 : activeIdx - 1;
      btns[prev].focus();
      btns[prev].scrollIntoView({ block: 'nearest' });
      return true;
    }
    if ((e.key === 'Enter' || e.key === ' ') && activeIdx !== -1) {
      e.preventDefault();
      btns[activeIdx].click();
      return true;
    }
    return false;
  };

  const handleScrollableDialogArrows = (
    dialogEl: HTMLElement,
    e: KeyboardEvent,
    scrollSelector: string
  ): boolean => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'PageDown' && e.key !== 'PageUp') {
      return false;
    }
    const scroller =
      dialogEl.querySelector<HTMLElement>(scrollSelector) ??
      dialogEl.querySelector<HTMLElement>('.dialog-body') ??
      dialogEl;
    const delta =
      e.key === 'PageDown' ? 240 : e.key === 'PageUp' ? -240 : e.key === 'ArrowDown' ? 68 : -68;
    e.preventDefault();
    scroller.scrollBy({ top: delta, behavior: 'auto' });
    return true;
  };

  const heldDirStack: DirId[] = [];
  let lastHoldStepAt = 0;
  let holdInitialDelayPending = false;
  let lastHoldSceneKey = '';
  const clearHeldDirs = () => {
    heldDirStack.length = 0;
    holdInitialDelayPending = false;
  };
  window.addEventListener('blur', clearHeldDirs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearHeldDirs();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') {
      clearHeldDirs();
      return;
    }
    const dir = resolveDirId(e);
    if (!dir) return;
    const idx = heldDirStack.indexOf(dir);
    if (idx !== -1) heldDirStack.splice(idx, 1);
  });

  const holdWalkTick = (now: number) => {
    const loc = controller.state.world.currentLocation;
    const sceneKey =
      loc.kind === 'town'
        ? `town:${loc.townId}:${loc.buildingId ?? 'street'}`
        : loc.kind === 'overworld'
          ? 'overworld:hex'
          : `dungeon:${loc.dungeonId}:${loc.depth}`;
    if (sceneKey !== lastHoldSceneKey) {
      lastHoldSceneKey = sceneKey;
      clearHeldDirs();
    }

    const dialog = document.getElementById('sheet-dialog') as HTMLDialogElement | null;
    const serviceDialog = document.getElementById('service-dialog') as HTMLDialogElement | null;
    const chronicleDialog = document.getElementById('chronicle-dialog') as HTMLDialogElement | null;
    const levelUpDialog = document.getElementById('levelup-dialog') as HTMLDialogElement | null;
    const lootDialog = document.getElementById('loot-dialog') as HTMLDialogElement | null;
    const questsDialog = document.getElementById('quests-dialog') as HTMLDialogElement | null;
    if (
      heldDirStack.length > 0 &&
      !titleScreen.isOpen() &&
      !feedback.isOpen() &&
      !dialog?.open &&
      !serviceDialog?.open &&
      !chronicleDialog?.open &&
      !levelUpDialog?.open &&
      !lootDialog?.open &&
      !questsDialog?.open &&
      !controller.activeDialogue &&
      !controller.activeServiceDialog &&
      !controller.state.combat.active &&
      !(loc.kind === 'town' && hud.getTownView().kind === 'map')
    ) {
      const topDir = heldDirStack[heldDirStack.length - 1];
      const vec = dirVectors[topDir];
      // Tactile initial hold delay (285ms) prevents accidental 2-tile double-moves on single taps!
      const repeatIntervalMs = loc.kind === 'town' ? 125 : loc.kind === 'overworld' ? 230 : 140;
      const requiredWaitMs = holdInitialDelayPending
        ? Math.max(285, repeatIntervalMs)
        : repeatIntervalMs;
      if (vec && now - lastHoldStepAt >= requiredWaitMs) {
        lastHoldStepAt = now;
        holdInitialDelayPending = false;
        if (loc.kind === 'town') {
          controller.moveTownInput(vec[0], vec[1]);
        } else if (loc.kind === 'overworld') {
          controller.moveOverworldDirection(vec[0], vec[1]);
        } else {
          controller.moveInput(vec[0], vec[1]);
        }
      }
    }
    requestAnimationFrame(holdWalkTick);
  };
  requestAnimationFrame(holdWalkTick);

  window.addEventListener('keydown', (e) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) {
      clearHeldDirs();
      return;
    }

    if (titleScreen.isOpen() || feedback.isOpen()) return;

    const chronicleDialog = document.getElementById('chronicle-dialog') as HTMLDialogElement | null;
    if (chronicleDialog?.open) {
      handleScrollableDialogArrows(chronicleDialog, e, '.dialog-body');
      return;
    }

    const questsDialog = document.getElementById('quests-dialog') as HTMLDialogElement | null;
    if (questsDialog?.open) {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        questsDialog.close();
      } else {
        handleScrollableDialogArrows(questsDialog, e, '.dialog-body');
      }
      return;
    }

    const codexDialog = document.getElementById('codex-dialog') as HTMLDialogElement | null;
    if (codexDialog?.open) {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'b') {
        e.preventDefault();
        codexDialog.close();
      } else {
        handleScrollableDialogArrows(codexDialog, e, '.dialog-body');
      }
      return;
    }

    const dialog = document.getElementById('sheet-dialog') as HTMLDialogElement | null;
    if (dialog?.open) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const cards = Array.from(dialog.querySelectorAll<HTMLButtonElement>('.sheet-roster-card'));
        if (cards.length > 1) {
          const curIdx = cards.findIndex((c) => c.classList.contains('active'));
          const nextIdx =
            e.key === 'ArrowRight'
              ? (curIdx + 1) % cards.length
              : (curIdx - 1 + cards.length) % cards.length;
          e.preventDefault();
          cards[nextIdx].click();
          return;
        }
      }
      handleScrollableDialogArrows(dialog, e, '.sheet-pane-right .sheet-pane-scroll');
      return;
    }

    const serviceDialog = document.getElementById('service-dialog') as HTMLDialogElement | null;
    if (serviceDialog?.open) {
      if (e.key === 'Escape') {
        e.preventDefault();
        controller.closeServiceDialog(false);
      } else {
        handleScrollableDialogArrows(serviceDialog, e, '.service-main-pane');
      }
      return;
    }

    const levelUpDialog = document.getElementById('levelup-dialog') as HTMLDialogElement | null;
    if (levelUpDialog?.open) {
      handleScrollableDialogArrows(levelUpDialog, e, '.dialog-body');
      return;
    }

    const lootDialog = document.getElementById('loot-dialog') as HTMLDialogElement | null;
    if (lootDialog?.open) {
      if (lootDialog.dataset.mode === 'retreat-confirm') {
        if (e.key === 'Escape') {
          e.preventDefault();
          delete lootDialog.dataset.mode;
          lootDialog.close();
        } else if (e.key === 'Enter' || e.key.toLowerCase() === 'r') {
          e.preventDefault();
          delete lootDialog.dataset.mode;
          lootDialog.close();
          controller.attemptRetreat();
        } else {
          handleDialogChoiceArrows(lootDialog, e);
        }
        return;
      }
      if (lootDialog.dataset.mode === 'stair-retreat-confirm') {
        if (e.key === 'Escape') {
          e.preventDefault();
          delete lootDialog.dataset.mode;
          lootDialog.close();
        } else if (e.key === 'Enter' || e.key.toLowerCase() === 'e') {
          e.preventDefault();
          delete lootDialog.dataset.mode;
          lootDialog.close();
          controller.useStairs(false, true);
        } else {
          handleDialogChoiceArrows(lootDialog, e);
        }
        return;
      }
      if (lootDialog.dataset.mode === 'lock-action') {
        if (e.key === 'Escape') {
          e.preventDefault();
          delete lootDialog.dataset.mode;
          lootDialog.close();
        } else if (!handleDialogChoiceArrows(lootDialog, e, '[data-action="lock-choose"]')) {
          const num = Number(e.key);
          if (num >= 1 && num <= 6) {
            e.preventDefault();
            hud.chooseLockActionByIndex(num - 1);
          }
        }
        return;
      }
      if (lootDialog.dataset.mode === 'oddity-action') {
        if (e.key === 'Escape') {
          e.preventDefault();
          delete lootDialog.dataset.mode;
          lootDialog.close();
        } else if (!handleDialogChoiceArrows(lootDialog, e, '[data-action="oddity-choose"]')) {
          const num = Number(e.key);
          if (num >= 1 && num <= 6) {
            e.preventDefault();
            hud.chooseOddityActionByIndex(num - 1);
          }
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        lootDialog.close();
      } else if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        lootDialog.close();
        hud.openCharacterSheet(controller.getActiveCombatMember()?.id);
      } else {
        handleScrollableDialogArrows(lootDialog, e, '.dialog-body');
      }
      return;
    }

    // While NPC Dialogue is open: Esc closes, ArrowUp/ArrowDown + Enter navigate choices, [1]-[9] pick directly!
    if (controller.activeDialogue) {
      const dialogueEl = document.getElementById('dialogue-dialog');
      if (e.key === 'Escape') {
        e.preventDefault();
        controller.closeDialogue();
        return;
      }
      if (dialogueEl && handleDialogChoiceArrows(dialogueEl, e, '.dialogue-choice-btn')) {
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 9) {
        const view = controller.getActiveDialogueView();
        const picked = view?.choices[num - 1];
        if (picked) {
          e.preventDefault();
          controller.chooseDialogueOption(picked.index);
        }
      }
      return;
    }

    const key = e.key.toLowerCase();

    if (key === 'i') {
      hud.openCharacterSheet(controller.getActiveCombatMember()?.id);
      return;
    }

    if (key === 'j') {
      e.preventDefault();
      hud.openQuestJournal();
      return;
    }

    if (key === 'b') {
      e.preventDefault();
      hud.openFieldCodex();
      return;
    }

    if (e.key === '?') {
      e.preventDefault();
      hud.openFieldManual('controls');
      return;
    }

    const loc = controller.state.world.currentLocation;
    const dirId = resolveDirId(e);
    if (dirId) {
      if (loc.kind === 'town' && hud.getTownView().kind === 'map') return;
      e.preventDefault();
      // Ignore OS key-repeat so our smooth RAF loop handles held movement without jitter (and combat stays 1-tile-per-press!)
      if (e.repeat) return;
      const dirVec = dirVectors[dirId];
      if (!controller.state.combat.active && !e.shiftKey) {
        const existingIdx = heldDirStack.indexOf(dirId);
        if (existingIdx !== -1) heldDirStack.splice(existingIdx, 1);
        heldDirStack.push(dirId);
        lastHoldStepAt = performance.now();
        holdInitialDelayPending = true;
      }
      if (loc.kind === 'town') {
        controller.moveTownInput(dirVec[0], dirVec[1]);
      } else if (loc.kind === 'overworld') {
        controller.moveOverworldDirection(dirVec[0], dirVec[1]);
      } else if (loc.kind === 'dungeon') {
        controller.moveInput(dirVec[0], dirVec[1], false, e.shiftKey);
      }
      return;
    }

    if (loc.kind === 'town') {
      if (key === 'escape') {
        if (hud.getTownView().kind === 'map') {
          const bid = controller.getCurrentBuildingId();
          hud.setTownView(
            bid
              ? { kind: 'building', buildingId: bid, stationId: controller.activeInteriorStationId }
              : { kind: 'overview' }
          );
          return;
        }
        if (controller.getCurrentBuildingId() || controller.isInsideStronghold()) {
          controller.exitTownBuilding();
          return;
        }
        if (hud.getTownView().kind !== 'overview') {
          hud.setTownView({ kind: 'overview' });
          return;
        }
      }
      if (hud.getTownView().kind === 'map') return;
      if (key === 'e' || key === 'enter') {
        e.preventDefault();
        controller.interactAdjacentInTown();
        return;
      }
      return;
    }
    if (loc.kind === 'overworld') {
      if (key === 'c') {
        hud.openCampDialog();
      } else if (key === 'f') {
        controller.overworldForage();
      } else if (key === 'v') {
        controller.overworldSurveyHex();
      } else if (key === 'n') {
        hud.openMapPinDialog();
      } else if (key === 'm') {
        renderer.toggleOverworldAtlasView();
      } else if (key === 'escape') {
        controller.cancelOverworldAutoPath();
      } else if (key === 'e' || key === 'enter') {
        e.preventDefault();
        const ow = controller.getOverworldState();
        controller.setOverworldAutoPath(ow.partyHex.q, ow.partyHex.r);
      }
      return;
    }
    if (loc.kind !== 'dungeon') return;

    if (!controller.state.combat.active) {
      if (key === 'p') controller.probeTenFootPole();
      else if (key === 'f') controller.searchArea();
      if (key === 'escape' && (controller.exploreSpellAim || controller.exploreDistractionAim)) {
        e.preventDefault();
        controller.cancelExploreSpellAim();
        return;
      }
      if (key === 'l') controller.listenAtAdjacentDoor();
      else if (key === 'r') controller.disarmAdjacentTrap();
      else if (key === 'o') controller.closeAdjacentDoor();
      else if (key === 'k') controller.spikeAdjacentDoor();
      else if (key === 'c') {
        if (loc.depth === 0) controller.campAtStagingClearing();
        else controller.makeFieldCamp();
      }
      else if (key === 't') controller.lightFreshTorch();
      else if (key === 'x') controller.toggleThiefStealth();
      else if (key === 'g') controller.startExploreDistractionAim('stone');
      else if (key === 'y') controller.startExploreDistractionAim('bait');
      else if (key === 'v') controller.attemptPickPocket();
      else if (key === 'q') {
        const leader = controller.getLeader();
        if (leader) controller.swapMemberWeapon(leader.id);
      }
      else if (key === 'e' || key === 'enter') {
        const nearbyNpc = controller.getNearbyDungeonNpc();
        const nearbyProp = controller.getNearbyInteractiveProp();
        if (nearbyNpc) controller.startNpcDialogue(nearbyNpc.npcId, { dungeonNpcId: nearbyNpc.id });
        else if (nearbyProp) controller.interactWithAdjacentProp();
        else controller.useStairs();
      }
      return;
    }

    if (controller.state.combat.phase !== 'party') return;

    if (key === 'z') {
      controller.undoEndedTurn();
      return;
    }
    if (key === 'u') {
      controller.toggleSubdueMode();
      return;
    }
    if (key === '5' || key === ' ' || key === 'enter') {
      e.preventDefault();
      controller.endActiveMemberTurn();
      return;
    }
    if (key === 'r') {
      hud.openRetreatConfirmDialog();
      return;
    }
    if (key === 'e') {
      controller.useStairs();
      return;
    }

    const actor = controller.getActiveCombatMember();
    if (!actor) return;

    const castable: SpellId[] = [];
    for (const sp of actor.spellsRemaining) {
      if (spellToMode(sp) && !castable.includes(sp)) castable.push(sp);
    }
    for (const scr of actor.scrolls) {
      if (spellToMode(scr) && !castable.includes(scr)) castable.push(scr);
    }

    if (key === '1') {
      controller.setCombatActionMode('attack');
    } else if (key === '2') {
      const m0 = castable[0] ? spellToMode(castable[0]) : null;
      if (m0) controller.setCombatActionMode(m0);
      else if (actor.heroClass === 'cleric') controller.setCombatActionMode('turn_undead');
      else if (actor.heroClass === 'fighter' || actor.heroClass === 'dwarf') {
        controller.spikeAdjacentDoor();
      }
    } else if (key === '3') {
      const m1 = castable[1] ? spellToMode(castable[1]) : null;
      if (actor.heroClass === 'cleric' && castable[0]) {
        controller.setCombatActionMode('turn_undead');
      } else if (m1) {
        controller.setCombatActionMode(m1);
      } else {
        controller.setCombatActionMode('throw_oil');
      }
    } else if (key === '4') {
      controller.performGuard();
    } else if (key === 'h') {
      if (controller.state.combat.actionMode === 'charge') {
        controller.setCombatActionMode('move_or_attack');
      } else if (controller.canActorCharge(actor)) {
        controller.setCombatActionMode('charge');
      }
    } else if (key === 't') {
      if (controller.canActorTaunt(actor)) {
        controller.performTaunt(actor);
      }
    } else if (key === 'x') {
      if (actor.heroClass === 'thief') {
        controller.toggleThiefStealth();
      }
    } else if (key === 'o') {
      controller.closeAdjacentDoor();
    } else if (key === 'q') {
      controller.swapMemberWeapon(actor.id);
    }
  }, { capture: true });
}

void bootstrap();
