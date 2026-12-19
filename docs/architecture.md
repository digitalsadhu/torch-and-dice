# Architecture, Rendering, Audio & Persistence

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)**

## Source of Truth

| Subsystem | Files | Key Symbols |
|---|---|---|
| Entry & Input | `index.html`, `src/main.ts`, `src/style.css` | `bootstrap`, `holdWalkTick`, `spellToMode` |
| State & World | `src/engine/types.ts`, `src/engine/world.ts`, `src/engine/rng.ts`, `src/engine/gameController.ts` | `CampaignState`, `GameController`, `createNewCampaign`, `getOrGenerateFloor`, `migrateCampaignState`, `SeededRng`, `hashSeed` |
| Persistence | `src/engine/saveStore.ts` | `saveStore`, `buildBackupFilename`, `encodeSaveCode`, `decodeSaveCode` |
| 2D & WebGL2 Rendering | `src/render/canvasRenderer.ts`, `webglPost.ts`, `townRenderer.ts`, `overworldRenderer.ts`, `sprites.ts`, `townSprites.ts`, `biomeTilesets.ts`, `vfx.ts` | `CanvasRenderer`, `WebGLPostProcessor`, `VfxSystem`, `getSpriteAtlas`, `registerCustomSprite` |
| Audio | `src/audio/music.ts`, `sfx.ts`, `ambience.ts` | `music` (`FantasyMusicEngine`), `sfx` (`SoundEngine`), `ambience` (`AmbientSoundscape`) |
| UI | `src/ui/hud.ts`, `src/ui/titleScreen.ts`, `src/data/onboardingTips.ts` | `HudController`, `TitleScreenController`, `ONBOARDING_TIPS` |

---

## Build Stack & DOM Shell

- **Tooling**: TypeScript `^5.8.2` (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) + Vite `^6.2.0` (`base: './'`, dev port `5173`). **Zero runtime dependencies.**
- **DOM Layout (`index.html`)**:
  - `#title-screen` full-screen overlay
  - `#app.game-shell`: `#top-bar` (`header`), `main.viewport-area` (`canvas#game-canvas` + `#viewport-overlay`), `aside#side-panel`, `footer.bottom-bar` (`#event-log` + `#action-bar`)
  - Five native `<dialog>` modals: `#sheet-dialog`, `#dialogue-dialog`, `#levelup-dialog`, `#loot-dialog`, `#chronicle-dialog`.

---

## Bootstrap & Dual RAF Loops

### Startup Sequence (`src/main.ts`)
1. `await saveStore.init()` — opens IndexedDB, requests persistent storage (`navigator.storage.persist()`), and migrates any legacy `localStorage` save into Slot 1.
2. Instantiates `GameController` and loads the active save slot if present.
3. Instantiates `CanvasRenderer`, `HudController`, and `TitleScreenController`, wiring town-panel callbacks, CRT/GLSL toggles, and `controller.subscribe(...)` → `hud.render()`, `music.syncToGameState()`, and `ambience.syncToGameState()`.
4. Starts `renderer.start()` and displays `titleScreen.show('main')`.

### Dual `requestAnimationFrame` Loops
- **Render & Auto-Walk (`CanvasRenderer.start()` in `src/render/canvasRenderer.ts`)**: `resizeIfNeeded()` (DPR capped at `2`) → `controller.pruneTransientFx(now)` → `controller.vfx.update(now)` → `controller.tickTownAutoWalk(now)` → `controller.tickDungeonAutoWalk(now)` → `render(now)`.
- **Held-Key Movement (`holdWalkTick` in `src/main.ts`)**: Suppresses OS `e.repeat` and tracks `heldDirStack` (cleared on window `blur` or scene change). Uses a **`285ms` initial delay** (prevents accidental double-steps on single taps), then repeats every **125ms in Town**, **140ms in Dungeons**, and **230ms on the Overworld**. Disabled during combat, open dialogs/title screen, NPC dialogue, or Town Region Map view.

---

## World State, RNG & Migrations

### State Ownership (`src/engine/gameController.ts`, `src/engine/types.ts`)
- `GameController` is the single state owner (`controller.state: CampaignState`) with a subscriber pattern (`subscribe` / `emit`). Every state-mutating method ends with `this.emit()`, which auto-saves and triggers HUD + audio sync.
- `state.world.currentLocation` is a discriminated union:
  - `{ kind: 'town', townId, buildingId? }`
  - `{ kind: 'overworld', q, r }`
  - `{ kind: 'dungeon', dungeonId, depth }` (`depth === 0` is an exterior staging clearing; `dungeonId === '__wilderness__'` is an ephemeral overworld tactical skirmish).

### Deterministic RNG (`src/engine/rng.ts`)
- `SeededRng`: 32-bit **Mulberry32** PRNG (`next`, `int`, `pick`, `roll`, `roll4d6DropLowest`, `roll3d6`).
- `hashSeed(baseSeed, salt)`: **FNV-1a** (`0x811c9dc5` / `0x01000193`) deterministic sub-seeding for towns, dungeons, floors, taverns, weather, and encounters.
- Live gameplay/combat dice use unseeded `rollDie(sides)` and `rollDice(count, sides)`.

### Floor Loading & Forward Migrations (`src/engine/world.ts`)
- `getOrGenerateFloor(state, dungeon, depth)`: Depth `0` builds a `15×11` staging clearing (`generateExteriorClearingFloor`); Depth ≥ 1 checks `dungeon.floorSpecs[depth]` for `'blueprint'` (`compileBlueprintFloor`) or `'procedural'` (`generateDungeonFloor`), populates `wanderingPool`, and caches permanently in `dungeon.floors[depth]`.
- `migrateCampaignState(state)`: Upgrades v1→v2 saves, merges newly added towns/dungeons/quests from `worldPack.ts`, repairs disconnected handcrafted floors via BFS connectivity checks, migrates legacy `caverns_of_chaos` (4→5 floors) and `reptile_god_cult` (Orlane HQ split), moves Boots/Lanterns from `ring` → `trinket`, and backfills spell slots & weapon mastery keys.

---

## Persistence, Backups & Save Codes

Implemented in `src/engine/saveStore.ts`:

- **IndexedDB Store**: Database `torch_and_dice_saves_db` (v1), object store `slots` (`keyPath: 'key'`), supporting **3 campaign slots** (`1 | 2 | 3`):
  - `slot_1..3` — Primary auto-saved campaign state.
  - `backup_1..3` — Rolling **Safe-Town Backup** snapshotted automatically on town arrival and inn rest (`snapshotSafeTownBackup()`).
- **LocalStorage Mirror & Recovery**:
  - Active slot mirrors to `localStorage['torch_and_dice_bx_campaign_v1']` when JSON `< 3.5 MB`.
  - `loadFromSlot()` falls back cleanly: `slot_N` → `backup_N` → legacy `localStorage` (Slot 1).
  - Tracks active slot (`torch_and_dice_active_slot`) and `torch_and_dice_last_export_day` (HUD nudges export every 10 in-game days).
- **Portable Exports & Compressed Save Codes**:
  - `.JSON` file download (`buildBackupFilename()`): `torch-and-dice-slot{slot}-day{day}-{place}.json`.
  - `TD1:<base64url>`: UTF-8 JSON compressed via browser `CompressionStream('gzip')`.
  - `TD0:<base64url>`: Uncompressed fallback if `CompressionStream` is unavailable.
  - `decodeSaveCode()` accepts `TD1:`, `TD0:`, or raw JSON and pipes through `migrateCampaignState()`.

---

## Rendering Pipeline

All art is **16×16 procedural pixel art** rendered crisp (`imageSmoothingEnabled = false`) at **3× (`TILE_PX = 48`)** to an offscreen 2D `sceneCanvas`, optionally processed through WebGL2.

### Scene Renderers
- **Dungeon (`src/render/canvasRenderer.ts`) — 9-Layer Pipeline**:
  1. Auto-tiled 2.5D walls (front masonry + roof cap) & floor drop shadows
  2. Floor traps (subtle visual tells), interactive props, braziers, chests
  3. Tactical combat reach/target overlays, auto-walk breadcrumbs, dungeon NPCs
  4. Monsters (glide tween, hop arc, attack lunge/recoil)
  5. Party members, facing chevrons, active magic auras
  6. **Offscreen Dynamic Lightmap** (`multiply` + `lighter` bloom) — open-sky Dawn/Day/Dusk sunlight vs underground torchlight, plus **1981 B/X Thermal Infravision** in pitch darkness (monochrome stone + warm crimson/amber heat signatures for living creatures visible to Dwarves/Elves while undead/constructs/oozes stay cold)
  7. Ambient biome/seasonal particles (dust, leaves, sand, spores, embers, rain, winter snow)
  8. VFX (`src/render/vfx.ts`): slashes, shockwaves, lightning, screen flash, and multi-stage **Boss Death Spectacles** (7 palettes: `fire`, `acid`, `undead`, `eldritch`, `construct`, `warlord`, `subdued`)
  9. Floating combat/heal numbers, vignette, top-right minimap (`4px/tile`), bottom-left hover tooltip
- **Town & Interiors (`src/render/townRenderer.ts`)**: Explorable streets + walkable building interiors, dynamic settlement visual evolution (timber fences → stone battlements when ≥4 buildings are stone-converted or Watch/Walls ≥ Lv 2; dirt → cobble), seasonal foliage/festival banners, patrolling townsfolk with reactive street barks, and time-of-day lightmap.
- **Overworld (`src/render/overworldRenderer.ts`)**: Pointy-top hex grid with fog of war, 10 seasonal terrain types, dashed auto-march preview with travel day estimate, POIs, threat-pulsing dungeons, Treasure Map `X` beacons, roamers, attached/parked Cart badges, and animated water wakes for Skiffs/Sloops.

### Procedural Sprite & Tileset Atlases
- `src/render/sprites.ts`: **146 `SpriteKey`s** (7 hero classes, hirelings, tiles, props, doors/gates, portals, ~90+ monsters) + **64 cached `48×48` portrait data URLs** + `registerCustomSprite()`.
- `src/render/townSprites.ts`: **21 dedicated 16×16 town sprites**.
- `src/render/biomeTilesets.ts`: **7 procedural biome tilesets** (`stone_crypt`, `cavern_rock`, `wilderness_forest`, `desert_sandstone`, `marble_palace`, `urban_street`, `eldritch_iron`).

### WebGL2 / GLSL ES 3.00 Post-Processor (`src/render/webglPost.ts`)
- Full-screen triangle pass (`NEAREST` sampling) with 3 modes (`uMode`): `0` Town/Overworld, `1` Dungeon, `2` Town Region Map (renders procedural ridged-FBM 7-band cartographic relief + drifting cloud shadows underneath the 2D overlay).
- Dungeon shader features: up to 8 localized UV heat-shimmer plumes (braziers/fires), 8-tap thresholded warm bloom, world-locked pixel-snapped FBM biome mist (masked off minimap/tooltip), 4×4 Bayer ordered dithering on dark shadow edges, and optional phosphor CRT simulation (barrel curvature `0.085`, scanlines, RGB triad, vignette).
- Toggles persisted in `localStorage`: `torch_and_dice_crt_on` and `torch_and_dice_glsl_fx`.

---

## Audio System

100% Web Audio API procedural synthesis (unlocked on first `pointerdown`/`keydown`):

- **Music (`src/audio/music.ts`, mute key `torch_and_dice_bgm_muted`)**:
  - Stereo Hall/Cathedral Reverb (`ConvolverNode`, 2.35s impulse) → `6800 Hz` lowpass → `DynamicsCompressorNode`.
  - 6 synthesized instruments (`lute`, `flute` with vibrato/chiff, `horn`, 3-voice detuned `strings`, `organ`, `bell`) + 4-voice medieval percussion (bodhrán, timpani, rim, brush).
  - **11 dynamic themes**: `title`, `overworld`, `town_village`, `town_orlane` (shifts to `town_village` once N1 Naga is slain), `town_keep`, `town_city`, `town_elven`, `dungeon_crypt`, `dungeon_cavern`, `dungeon_eldritch`, `combat`.
- **SFX (`src/audio/sfx.ts`, mute key `torch_and_dice_sfx_muted`)**: **26 chiptune SFX IDs** (`step`, `door`, `spike`, `chest`, `hit`, `crit`, `miss`, `magic`, `sleep`, `fire`, `turn`, `heal`, `trap`, `death`, `boss_death`, `boss_subdue`, `shield_break`, `charge`, `taunt`, `alarm`, `fireball`, `lightning`, `haste`, `lockpick`, `levelup`, `quest`).
- **Ambience (`src/audio/ambience.ts`, shares `sfx.muted`)**: Polls every `2400ms` across 6 soundscapes: `quiet`, `cavern` (water drips), `hearth` (indoor fire crackle), `rain`, `blizzard`, and `sea` (surf + gulls).

---

## UI Architecture

- **Title Screen (`src/ui/titleScreen.ts`)**: 4 views — `main` (Continue card), `new_game` (Classic B/X vs Learning Mode toggle, 4-hero name/class editor, slot picker, optional custom seed), `slots` (3-slot Play / Safe-Town Rollback / Delete), and `import_code` (`.json` upload or `TD1:`/`TD0:` paste).
- **HUD (`src/ui/hud.ts`)**: Pure DOM + single delegated click handler (`bindDelegatedEvents`) managing the Top Bar, Side Panel (dungeon party cards, overworld compass/roamers, Town Hub with 15 building/station panels), Event Log, context Action Bar, and all modals/banners (Character Sheet, Level-Up Ceremony, NPC Dialogue, Loot/Discovery, Camp, Dragon's Bones Dice, Cart Manifest, Stronghold, Chronicle, Field Manual, Save Manager, Sleep Transition, DM Room Narration).
- **Onboarding Toasts (`src/data/onboardingTips.ts`)**: 6 one-time contextual tips (`first_combat`, `first_door`, `first_low_torch`, `first_overworld`, `first_unidentified`, `first_level_ready`).

---

## Controls & Hotkeys

| Context | Input | Action |
|---|---|---|
| **Global** | `WASD` / `Arrows` | Move (tap or smooth held-key walk outside combat) |
| | `I` | Open Character Sheet / Pack / Spells |
| | `?` | Open Adventurer's Field Manual (Controls) |
| **Mouse (Canvas)** | Left Click | Walk / Attack / Cast / Interact (Dungeon), Walk/Interact (Town), Auto-March/Enter Hex (Overworld) |
| **Dialogue / Loot** | `1`–`6` / `Esc` | Pick dialogue option / Close modal (`Space`/`Enter`/`Esc` closes loot; `I` opens sheet; `J` toggles Quest Journal) |
| **Town** | `E` / `Enter` | Interact with adjacent door, NPC, station, prop, or portal |
| | `Esc` | Close region map → exit building interior → Town Overview |
| **Overworld** | `E` / `Enter` | Enter town, dungeon, or POI on current hex |
| | `C` / `F` / `Esc` | Open Camp Dialog / Forage / Cancel auto-march |
| **Dungeon (Explore)** | `E` / `Enter` | Talk to NPC → Interact with prop → Use Stairs / Portal / Cart |
| | `P` / `F` / `L` / `R` | Probe 10' Pole / Search / Listen & Peek at door / Disarm adjacent trap |
| | `O` / `K` / `T` | Close adjacent door / Spike adjacent door / Light fresh torch |
| | `C` | Staging Clearing Camp (Depth 0) or Field Camp (Depth ≥ 1) |
| | `X` / `G` / `Y` / `V` | Toggle Party Creep & Stealth / Toss Stone / Toss Ration Bait / Pick Pocket |
| **Combat (Party Phase)** | `1` | Attack mode |
| | `2` | 1st castable spell/scroll → else Cleric Turn Undead → else Fighter/Dwarf Spike Door |
| | `3` | Cleric Turn Undead (if spell in slot 2) → else 2nd spell/scroll → else Throw Oil |
| | `4` | Guard (`+2 AC`) |
| | `5` / `Space` / `Enter` | End active member turn / Confirm round end |
| | `H` / `T` / `X` | Toggle Charge / Battle Taunt / Thief Stealth |
| | `Q` / `O` / `U` / `R` / `E` / `Z` | Swap Weapon / Close Door / Toggle Subdue / Retreat / Fighting Stair Retreat / Undo Ended Turn |
