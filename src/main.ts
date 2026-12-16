import './style.css';
import { GameController } from './engine/gameController';
import { CanvasRenderer } from './render/canvasRenderer';
import { HudController } from './ui/hud';
import { CombatActionMode, SpellId } from './engine/types';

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
    case 'cure-light-wounds':
      return 'cast_cure';
    case 'remove-fear':
      return 'cast_remove_fear';
    case 'hold-person':
      return 'cast_hold';
    case 'bless':
      return 'cast_bless';
    default:
      return null;
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #game-canvas');

  const controller = new GameController();
  let hudRef: HudController | null = null;
  const renderer = new CanvasRenderer(canvas, controller, (action) => {
    if (action.kind === 'building') {
      hudRef?.setTownView({ kind: 'building', buildingId: action.buildingId });
    } else if (action.kind === 'quests') {
      hudRef?.setTownView({ kind: 'quests' });
    } else if (action.kind === 'map') {
      hudRef?.setTownView({ kind: 'map' });
    } else if (action.kind === 'overview') {
      hudRef?.setTownView({ kind: 'overview' });
    } else if (action.kind === 'dungeon') {
      hudRef?.setTownView({ kind: 'overview' });
      controller.descendToDungeon(action.dungeonId);
    }
  });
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
    () => renderer.shaderFxEnabled
  );
  hudRef = hud;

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
      hudRef?.setTownView({ kind: 'quests' });
    } else if (action.kind === 'map') {
      hudRef?.setTownView({ kind: 'map' });
    } else if (action.kind === 'overview') {
      hudRef?.setTownView({ kind: 'overview' });
    }
  };

  controller.subscribe(() => {
    hud.render();
  });

  hud.render();
  renderer.start();

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }

    const dialog = document.getElementById('sheet-dialog') as HTMLDialogElement | null;
    if (dialog?.open) return;

    // While NPC Dialogue is open, Esc closes it and [1]-[6] pick numbered dialogue responses!
    if (controller.activeDialogue) {
      if (e.key === 'Escape') {
        e.preventDefault();
        controller.closeDialogue();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 6) {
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

    const loc = controller.state.world.currentLocation;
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
        if (controller.getCurrentBuildingId()) {
          controller.exitTownBuilding();
          return;
        }
        if (hud.getTownView().kind !== 'overview') {
          hud.setTownView({ kind: 'overview' });
          return;
        }
      }
      if (hud.getTownView().kind === 'map') return;
      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        controller.moveTownInput(0, -1);
        return;
      }
      if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        controller.moveTownInput(0, 1);
        return;
      }
      if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        controller.moveTownInput(-1, 0);
        return;
      }
      if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        controller.moveTownInput(1, 0);
        return;
      }
      if (key === 'e' || key === 'enter') {
        e.preventDefault();
        controller.interactAdjacentInTown();
        return;
      }
      return;
    }
    if (loc.kind !== 'dungeon') return;

    if (key === 'arrowup' || key === 'w') {
      e.preventDefault();
      controller.moveInput(0, -1);
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      e.preventDefault();
      controller.moveInput(0, 1);
      return;
    }
    if (key === 'arrowleft' || key === 'a') {
      e.preventDefault();
      controller.moveInput(-1, 0);
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      e.preventDefault();
      controller.moveInput(1, 0);
      return;
    }

    if (!controller.state.combat.active) {
      if (key === 'p') controller.probeTenFootPole();
      else if (key === 'f') controller.searchArea();
      else if (key === 'l') controller.listenAtAdjacentDoor();
      else if (key === 'r') controller.disarmAdjacentTrap();
      else if (key === 'k') controller.spikeAdjacentDoor();
      else if (key === 'c') controller.makeFieldCamp();
      else if (key === 't') controller.lightFreshTorch();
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
    if (key === '5' || key === ' ' || key === 'enter') {
      e.preventDefault();
      controller.endActiveMemberTurn();
      return;
    }
    if (key === 'r') {
      controller.attemptRetreat();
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
    } else if (key === 'q') {
      controller.swapMemberWeapon(actor.id);
    }
  });
}

bootstrap();
