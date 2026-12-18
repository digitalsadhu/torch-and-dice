# Agent Guidelines — Torch & Dice

This file is automatically read by AI coding agents working in this repository.

## Documentation Map
- Start with **[README.md](README.md)** and the **[Systems Documentation Hub](docs/README.md)** before diving into large files (`src/engine/gameController.ts` is ~22k lines; `src/ui/hud.ts` is ~7k lines).
- Engine decoupling roadmap: **[docs/engine-extraction-plan.md](docs/engine-extraction-plan.md)**.

---

## Active Architecture Rule (Stage 1 — Pre-Decoupling)

We are preparing to decouple the game engine from the Borderlands campaign so it can power additional custom worlds and be extracted into a standalone GitHub starter template. **Follow these rules on every change:**

1. **No New Hardcoded Campaign IDs in Engine/Render/UI/Audio**:
   - Do **not** add new hardcoded town, dungeon, NPC, quest, faction, or module IDs (e.g., `'oakhaven'`, `'specularum'`, `'orlane'`, `'castle_caldwell'`, `'b7_'`, `'n1_'`) into `src/engine/`, `src/render/`, `src/ui/`, or `src/audio/`.
   - Express new world-specific behavior as **data-driven fields** on town/dungeon/item/NPC definitions (e.g., `isPort`, `musicTrack`, `isSloopShipyard`, `specialRule`) rather than `if (id === '...')` branches.
   - When touching an existing hardcoded ID during a bugfix or feature pass, prefer replacing it with a data property if the change is small and safe.
2. **Keep Custom Story Scripts Out of `gameController.ts`**:
   - Prefer existing generic `DialogueCondition` / `DialogueEffect` primitives in `src/data/npcs.ts` over adding one-off scripted handlers inline in `src/engine/gameController.ts`.
3. **Avoid New Hardcoded Setting Strings in UI**:
   - Avoid adding new `"Oakhaven"`, `"The Rusty Torch"`, `"Borderlands"`, or `"Karameikan"` literals in `src/ui/` when a town/dungeon name from state (`town.name`, `dungeon.name`) can be read dynamically.

---

## Core Gameplay Invariants (Do Not Break)

1. **Level-Ups Are Strictly Town-Only**: `GameController.levelUpHero()` must enforce `currentLocation.kind === 'town'`. Outside town, XP-ready heroes show a non-clickable `LVL READY` pill only.
2. **Full Rest vs. Partial Camp**: Only Town Inn (`restInTown`), Player Home (`restAtHome`), and Dungeon Safe Havens (`dungeon_safe_rest`) restore full `maxHp`. Campfires (Field, Wilderness, Staging Clearing) heal partial dice rolls; Town `Wait` does not heal.
3. **Strict B/X Spell-Hunter Rules**: Arcane casters (`magic-user`, `elf`) never auto-learn higher-circle spells on level-up; new slots draw only from `member.spellbook`.
4. **Gold Has Weight (`1 GP = 1 cn`)**: `carriedGp` and `treasuryGp` count toward party encumbrance; only `bankedGp` and House Stash items weigh `0 cn`.
5. **Off-Hand Torch & 2H Weapons**: Carrying a torch in off-hand disables shield AC and Shield Splintering, and imposes `-2 ATK` on 2H weapons.
6. **Zero Runtime Dependencies**: Keep `package.json` dependency-free (all pixel sprites, tilesets, shaders, music, SFX, and ambience are procedural TypeScript).

---

## Required Verification

- Always run `npm run build` (`tsc --noEmit && vite build`) after code changes and confirm 0 TypeScript or build errors.
- When changing gameplay rules, controls, or formulas, update the corresponding guide in `docs/`.
