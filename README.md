# Torch & Dice — 8-Bit Basic D&D (1981 B/X) Crawler

**Torch & Dice** is a browser-based, zero-dependency TypeScript retro RPG inspired by 1981 Basic/Expert (B/X) D&D and classic TSR modules (B1–B12, N1, X2, I1, plus DCC #68). It combines a walkable 22×16 overworld hexcrawl, 7 explorable settlements with building interiors and civic upgrades, 23 dungeon zones (71 handcrafted ASCII blueprints + procedural floors), turn-based tactical grid combat, procedural 16×16 pixel art with WebGL2/GLSL post-processing, and synthesized medieval Web Audio soundtracks.

---

## Quick Start

```bash
npm install
npm run dev        # Start Vite dev server on http://localhost:5173
npm run typecheck  # Strict TypeScript check (tsc --noEmit)
npm run build      # Typecheck + production bundle into dist/
npm run preview    # Preview production build
```

- **Stack**: TypeScript 5.8 (`strict: true`), Vite 6, HTML5 Canvas 2D + WebGL2 (GLSL ES 3.00), Web Audio API, IndexedDB.
- **Runtime Dependencies**: None (`package.json` has zero runtime dependencies — all sprites, tilesets, shaders, music, SFX, and ambience are procedurally generated in `src/`).

---

## Systems Overview & Documentation Index

Browse the **[Full Systems Hub (`docs/README.md`)](docs/README.md)** or jump straight to a subsystem guide below:

| System Guide | What It Covers | Primary Source Files |
|---|---|---|
| **[Architecture & Tech Stack](docs/architecture.md)** | Bootstrap, dual RAF loops, `CampaignState`, IndexedDB 3-slot saves + Safe-Town backups + `TD1:` codes, 16×16 pixel art + WebGL2/GLSL post-processing, Web Audio synth, DOM HUD, full hotkeys | `src/main.ts`, `src/engine/world.ts`, `src/engine/saveStore.ts`, `src/render/*`, `src/audio/*`, `src/ui/*` |
| **[Rules, Classes & Progression](docs/rules-and-progression.md)** | 7 B/X classes (Lv 1–6), ability mods, saves, Thief skills, Turn Undead, Town-only Level-Up Ceremony, Strict Spell-Hunter spellbooks, BECMI Weapon Mastery, Hirelings & promotion, Encumbrance, Spells, Curses, Shield Splintering, Trophy Crafting, Scars & Named Heroes | `src/engine/bxRules.ts`, `src/engine/types.ts`, `src/data/items.ts`, `src/data/trophyCrafting.ts`, `src/data/livingMagic.ts`, `src/data/personality.ts`, `src/data/namedAdventurers.ts` |
| **[Combat, Dungeons & Ecology](docs/combat-and-exploration.md)** | Procedural & blueprint floor gen, Floor 0 Staging Clearings, FOV/LOS/Light/Infravision/Off-Hand Torch, Biomes, Exploration turn loop, Doors/Traps/Secrets/Stealth/Parley, Tactical grid combat, Morale/Subdue/Retreat/Undo, Learning Mode vs B/X Permadeath, Delve Momentum, 127 Bosses, Living Ecology & Room Narrations | `src/engine/gameController.ts`, `src/engine/dungeonGen.ts`, `src/engine/fov.ts`, `src/data/biomes.ts`, `src/data/bosses.ts`, `src/data/dungeonEcology.ts`, `src/data/wanderingTables.ts`, `src/data/roomNarrations.ts` |
| **[Overworld, Carts & Camping](docs/overworld-and-camping.md)** | 22×16 Hex Atlas, terrain/lost/scouting math, Boats & Sloop, Rations/Starvation/Foraging, **Rest vs. Camp Healing Matrix**, Wilderness encounters & skirmishes, 16 POIs, Caravan contracts, Expedition Carts & unattended raid risk, Roamers & Treasure Maps | `src/data/overworldMap.ts`, `src/data/livingWorld.ts`, `src/data/treasureMaps.ts`, `src/engine/gameController.ts` |
| **[Towns, Economy & Strongholds](docs/towns-and-economy.md)** | 7 walkable towns & interiors, 21 buildings & Carpenter/Mason upgrades, Settlement tiers & weekly rent/tariffs, Pricing/Bank interest, Tavern (Rest, Rumors, Carousing, Dragon's Bones), Temple/Smith/Bakery/Mage Tower/Stables/Market, Regional Threat crises, 6 Factions, 42 Quests, Stronghold Domain & Trophy Hall | `src/data/worldPack.ts`, `src/data/townMaps.ts`, `src/data/buildingInteriors.ts`, `src/data/factions.ts`, `src/engine/gameController.ts` |
| **[Living World, NPCs & Modules](docs/world-and-modules.md)** | 120-day Calendar, 4 Seasons & 13 Festivals, Dynamic Weather, Celestial Ley-Line Magic, Reactive Town Barks, Declarative Dialogue Engine (227 NPCs, 19 conditions, 68 effects), ASCII Blueprint Compiler & Complete 23-Dungeon Module Atlas | `src/data/calendar.ts`, `src/data/weather.ts`, `src/data/townLife.ts`, `src/data/npcs.ts`, `src/data/blueprints.ts`, `src/data/modules/*` |

---

## Key Design Invariants (Quick Reference for Humans & AI)

These core rules are enforced across the engine and UI—keep them intact when extending the game:

1. **Leveling Up Is Town-Only**: `GameController.levelUpHero()` rejects level-ups unless `state.world.currentLocation.kind === 'town'`. Outside town (Staging Clearing, Dungeon, Overworld), XP-ready heroes show a non-clickable `LVL READY` pill.
2. **Full Rest vs. Partial Camp**: Only **Town Inn** (`restInTown`), **Player Home** (`restAtHome`), and **Dungeon Safe Havens** (`dungeon_safe_rest`) restore full `maxHp`. All campfires (**Field Camp**, **Wilderness Camp**, **Staging Clearing Camp**) heal partial dice rolls; **Town `Wait`** advances time without healing.
3. **Strict B/X Spell-Hunter Progression**: Magic-Users and Elves never auto-learn higher-circle spells on level-up. New slots fill only from spells already in `member.spellbook`; new spells must be transcribed from scrolls, captured enemy spellbooks, dungeon libraries, Mage's Towers, or NPCs.
4. **Gold Has Weight (`1 GP = 1 cn`)**: `carriedGp` and `treasuryGp` count toward party encumbrance. Only `bankedGp` (Town Bank) and House Stash items weigh `0 cn`. Overloaded parties (`>100%` capacity) suffer `-2 MV`, `-1 AC`, `-1 Init`, `2×` torch/clock burn, and `2-in-6` wandering checks.
5. **Off-Hand Torch & Two-Handed Weapons**: Without a Torchbearer hireling, active `Light`/`Continual Light` spell, or `glowing_light`/`revealing` relic, one hero carries the torch—disabling their shield (no AC bonus, no Shield Splintering) and imposing `-2 ATK` on 2H weapons.
6. **Classic B/X Permadeath vs. Learning Mode**: At `0 HP`, heroes die permanently in Classic mode (unless a raised shield **splinters** to cancel the lethal blow). In **Learning Mode (Death's Door)**, downed heroes fall `unconscious` and recover if at least one hero reaches Town alive.
7. **Deterministic Seeding + Persistent Floors**: World/floor generation uses `SeededRng` (Mulberry32) + `hashSeed` (FNV-1a). Generated dungeon floors are cached permanently in `dungeon.floors[depth]` and persisted with forward-compatible migration (`migrateCampaignState`).

---

## Repository Structure

```text
.
├── index.html                  # Single-page shell & 5 native <dialog> modals
├── package.json                # Scripts (dev, build, preview, typecheck); zero runtime deps
├── docs/                       # Modular system documentation & UI mockups
│   ├── README.md               # Browsable Systems Hub & topic index
│   ├── architecture.md
│   ├── rules-and-progression.md
│   ├── combat-and-exploration.md
│   ├── overworld-and-camping.md
│   ├── towns-and-economy.md
│   ├── world-and-modules.md
│   └── mockups/                # Concept mockups (dungeon, combat, town)
└── src/
    ├── main.ts                 # Bootstrap, RAF held-key loop, keyboard & canvas input
    ├── style.css               # Retro UI theme & dialog styling
    ├── engine/                 # State types, B/X rules, dungeon gen, FOV, controller, saves
    ├── data/                   # Static world pack, towns, blueprints, NPCs, items, modules/
    ├── render/                 # 16×16 procedural sprites, tilesets, 2D renderers, VFX, WebGL2
    ├── audio/                  # Web Audio procedural music, chiptune SFX, ambient soundscapes
    └── ui/                     # Delegated DOM HUD controller & Title Screen
```

---

## Quick Controls

| Mode | Key Controls |
|---|---|
| **Global** | `WASD` / `Arrows` Move · `I` Character Sheet & Pack · `?` Field Manual · Left-Click tile/hex to walk or interact |
| **Town** | `E` / `Enter` Interact (doors, NPCs, stations) · `Esc` Exit building / close map |
| **Overworld** | `E` / `Enter` Enter hex feature · `C` Campfire dialog · `F` Forage · `Esc` Cancel auto-march |
| **Dungeon (Explore)** | `E` Talk/Prop/Stairs · `F` Search · `P` 10' Pole · `L` Listen/Peek · `R` Disarm · `O` Close Door · `K` Spike Door · `C` Camp · `T` Light Torch · `X` Creep/Stealth · `G` Toss Stone · `Y` Bait · `V` Pick Pocket |
| **Tactical Combat** | `1` Attack · `2`–`3` Spells / Turn Undead / Oil · `4` Guard · `5`/`Space` End Turn · `H` Charge · `T` Taunt · `X` Stealth · `Q` Swap Weapon · `U` Subdue · `O` Close Door · `Z` Undo Turn · `R` Retreat |

See **[Architecture — Complete Controls & Hotkeys](docs/architecture.md#controls--hotkeys)** for the full table.
