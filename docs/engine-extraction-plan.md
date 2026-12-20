# Engine Decoupling & Campaign Starter Repo Plan

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)** · **[Agent Guidelines](../AGENTS.md)**

This roadmap tracks our 3-stage plan to decouple the **Torch & Dice** B/X RPG engine from the Borderlands/TSR campaign and publish a reusable GitHub Template Repository for anyone (with an AI agent) to curate their own campaign world bit by bit.

---

## Stage 1 — Single-Repo Polish & Hardcoding Freeze *(Current Stage)*

**Goal**: Finish high-impact playtest polish while everything lives in one repo (zero cross-repo drift), and stop adding new engine↔campaign coupling.

- [x] Document all game systems (`README.md` + `docs/*.md`)
- [x] Log the Stage 1 no-hardcoding rule in [`AGENTS.md`](../AGENTS.md)
- [ ] Complete 1–2 more human/AI playtest passes and resolve core combat, exploration, and UI rough edges
- [ ] Optional quick cleanup: fix the small wiring mismatches noted in [`docs/world-and-modules.md#known-wiring-notes`](world-and-modules.md#known-wiring-notes) (`blood_eclipse` XP mult, Stronghold morale/save bonuses, boss faction rep IDs)

### Stage 1 Engineering Rule (Enforced in `AGENTS.md`)
- **No new hardcoded town/dungeon/module IDs** (`'oakhaven'`, `'specularum'`, `'orlane'`, `'b7_'`, etc.) in `src/engine/`, `src/render/`, `src/ui/`, or `src/audio/`.
- Model new world-specific features as **data properties** (e.g., `isPort`, `musicTrack`, `isSloopShipyard`) rather than ID checks.

---

## Stage 2 — In-Repo `CampaignPack` Extraction & Validator *(In Progress — Phase 1 Complete)*

**Goal**: Draw a clean engine/campaign boundary *inside* this repo so Borderlands becomes `src/campaigns/borderlands/` (acting as a full integration test suite) and a second curated world (`src/campaigns/shifting-sands/`) can be built alongside it with zero two-repo drift.

### Completed in Phase 1
- [x] Separated reusable engine data into `src/core/` (`biomes`, `buildingInteriors`, `calendar`, `dungeonEcology`, `dungeonOddities`, `livingMagic`, `onboardingTips`, `overworldSurveys`, `personality`, `trophyCrafting`, `weather`, plus `townMapHelpers`, `settlementHelpers`, `factionHelpers`, `overworldHelpers`).
- [x] Moved Borderlands campaign content into `src/campaigns/borderlands/` (`BORDERLANDS_CAMPAIGN`).
- [x] Created `src/engine/campaignPack.ts` (`CampaignPack`, `registerCampaignPack`, `getActiveCampaign`, `setActiveCampaign`, and dynamic runtime facades for overworld, towns, NPCs, items, bosses, blueprints, wandering tables, room narrations, treasure maps, factions, and street barks).
- [x] Added campaign-namespaced saves in `src/engine/saveStore.ts` & `desktop/main.cjs` (Borderlands keeps its exact legacy save namespace; custom campaigns get isolated IndexedDB + disk files).
- [x] Created playable starter vertical slice for **The Shifting Sands** (`src/campaigns/shifting-sands/`: *Al-Qasr, the Mirage Well*, `14×10` desert hex atlas, 2-floor *Tomb of the Sun-Jackal*, desert NPCs/quests/factions/origins/items) and wired the Title Screen campaign switcher.

### Remaining in Stage 2 (Phase 2)
1. **Evict remaining legacy Borderlands setpiece handlers**:
   - Move Borderlands module setpiece handlers out of `src/engine/gameController.ts` into `src/campaigns/borderlands/hooks.ts` behind `{ type: 'custom', id, params }`.
   - Replace remaining hardcoded Borderlands ID branches in `gameController.ts`, `world.ts`, `music.ts`, and `ambience.ts` with `pack.meta.*` and data properties.
2. **Automated Campaign Validator (`scripts/validate-campaign.ts` → `npm run validate`)**:
   - Overworld hex bounds & passability for towns, dungeons, POIs, treasure maps
   - Town map spawn tiles, doors, and valid `BuildingId`s
   - Blueprint compilation + BFS reachability check (no sealed rooms/bosses/chests)
   - Cross-reference integrity for `bossId`, `npcId`, `itemId`, `questId`, `sprite`, `weaponId`, `armorId`, `spellId`, and NPC dialogue `nextNodeId`s

---

## Stage 3 — Publish Standalone GitHub Starter Template Repo

**Goal**: Export the battle-tested engine into a clean public GitHub Template Repository ("Use this template") optimized for human + AI-agent worldbuilding.

### Key Deliverables
1. **Clean Template Structure**:
   - Keep the full generic engine (`src/engine/`, `src/render/` with all 146 pixel sprites & 7 biome tilesets, `src/audio/` with all 11 music tracks & 26 SFX, `src/ui/`, `src/core/`).
   - Strip Borderlands campaign content & legacy save migrations.
2. **Minimal Playable Vertical Slice (`src/campaign/`)**:
   - Compact `10×8` overworld hex map + 1 starter town (*Meadowbrook*) + 2 dungeons (1 handcrafted 1-floor ASCII blueprint + 1 overland 2-floor dungeon with Staging Clearing) + 3 NPCs + 2 quests + 1 boss + 1 treasure map + 1 custom hook example.
3. **AI-Agent Worldbuilding Kit**:
   - Root `AGENTS.md` with strict *"edit only `src/campaign/`"* guidance + `npm run validate && npm run build` verification loop.
   - `docs/worldbuilding/` copy-paste recipes (ASCII hex map legend, town map tiles, blueprint glyphs, sprite key catalog, NPC dialogue templates, custom hook guide).
   - Ready-to-use `.github/workflows/deploy-pages.yml` running `npm run validate && npm run build`, `LICENSE`, and GitHub **Template repository** enabled.
