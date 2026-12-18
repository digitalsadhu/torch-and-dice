# Torch & Dice — Game Systems Documentation Hub

> Back to **[Project Overview (`../README.md`)](../README.md)**

This directory documents every mechanical, content, and technical subsystem in **Torch & Dice**, organized by domain. Each guide opens with a **Source of Truth** file & symbol map for rapid navigation by both human developers and AI agents.

---

## Documentation Map

### 1. [Architecture, Rendering, Audio & Persistence](architecture.md)
- [Build Stack & DOM Shell](architecture.md#build-stack--dom-shell)
- [Bootstrap & Dual RAF Loops](architecture.md#bootstrap--dual-raf-loops)
- [World State, RNG & Migrations](architecture.md#world-state-rng--migrations)
- [Multi-Slot IndexedDB Saves, Safe-Town Backups & Save Codes](architecture.md#persistence-backups--save-codes)
- [2D Pixel Art & WebGL2/GLSL Post-Processing Pipeline](architecture.md#rendering-pipeline)
- [Procedural Web Audio (Music, SFX & Ambience)](architecture.md#audio-system)
- [UI Architecture & Onboarding Toasts](architecture.md#ui-architecture)
- [Controls & Hotkeys](architecture.md#controls--hotkeys)

### 2. [1981 B/X Rules, Classes, Magic & Progression](rules-and-progression.md)
- [The 7 B/X Hero Classes](rules-and-progression.md#the-7-bx-hero-classes)
- [Ability Modifiers & Prime Requisite XP](rules-and-progression.md#ability-modifiers--prime-requisite-xp)
- [Level-Up Ceremony & Strict Spell-Hunter Rules](rules-and-progression.md#level-up-ceremony--spell-hunter-rules)
- [BECMI Weapon Mastery (Ranks 0–3)](rules-and-progression.md#becmi-weapon-mastery)
- [Hirelings & Veteran Promotion](rules-and-progression.md#hirelings--veteran-promotion)
- [Encumbrance & Expedition Cart Capacities](rules-and-progression.md#encumbrance--cart-capacities)
- [Arcane & Divine Spells, Scrolls & Sentient Blades](rules-and-progression.md#magic-scrolls--sentient-blades)
- [Equipment Slots, Item Traits, Curses & Shield Splintering](rules-and-progression.md#equipment-traits-curses--shield-splintering)
- [Monster Trophy Crafting, Battle Scars & Named Adventurers](rules-and-progression.md#trophy-crafting-scars--named-adventurers)

### 3. [Dungeon Exploration, Tactical Combat & Ecology](combat-and-exploration.md)
- [Procedural Floor Gen & Floor 0 Exterior Staging Clearings](combat-and-exploration.md#floor-generation--staging-clearings)
- [Field of View, Dynamic Light, Off-Hand Torch & Infravision](combat-and-exploration.md#fov-dynamic-light--infravision)
- [Biomes & Per-Floor Environments](combat-and-exploration.md#biomes--per-floor-environments)
- [Exploration Turn Loop, Doors, Traps, Stealth & Parley](combat-and-exploration.md#exploration-loop-doors-traps-stealth--parley)
- [Tactical Grid Combat](combat-and-exploration.md#tactical-grid-combat)
- [Monster AI, Morale, Surrender & Boss Mechanics](combat-and-exploration.md#monster-ai-morale--bosses)
- [Death's Door (Learning Mode) vs. Classic B/X Permadeath](combat-and-exploration.md#deaths-door-vs-bx-permadeath)
- [Delve Streak Momentum](combat-and-exploration.md#delve-streak-momentum)
- [Living Dungeon Ecology, Finite Wandering Reserves & Room Narrations](combat-and-exploration.md#living-ecology-wandering-reserves--room-narrations)

### 4. [Overworld Hexcrawl, Carts & Rest/Camping](overworld-and-camping.md)
- [22×16 Hex Map, Pathfinding & Terrain Table](overworld-and-camping.md#hex-map-pathfinding--terrain)
- [Travel Speed, Getting Lost, Scouting & Water Vessels](overworld-and-camping.md#travel-getting-lost-scouting--vessels)
- [Rations, Escalating Starvation & Foraging](overworld-and-camping.md#rations-starvation--foraging)
- [Rest vs. Camping Comparison Matrix](overworld-and-camping.md#rest-vs-camping-comparison-matrix)
- [Overworld Encounters & Tactical Skirmishes](overworld-and-camping.md#overworld-encounters--skirmishes)
- [Points of Interest & Caravan Escort Contracts](overworld-and-camping.md#points-of-interest--caravan-contracts)
- [Expedition Carts, Wagons & Unattended Raid Risk](overworld-and-camping.md#expedition-carts-wagons--raid-risk)
- [Living World Roamers & Buried Treasure Maps](overworld-and-camping.md#living-world-roamers--treasure-maps)

### 5. [Towns, Buildings, Economy, Factions & Strongholds](towns-and-economy.md)
- [The 7 Settlements & Walkable Interiors](towns-and-economy.md#the-7-settlements--interiors)
- [Buildings, Artisan Upgrades & Settlement Growth](towns-and-economy.md#buildings-upgrades--settlement-tiers)
- [Shop Pricing, Resale, Bank Interest & Supplies](towns-and-economy.md#pricing-bank--supplies)
- [Tavern Services (Rest, Rumors, Carousing & Dragon's Bones Dice)](towns-and-economy.md#tavern-services--minigames)
- [Regional Threat & World Crisis Events](towns-and-economy.md#regional-threat--crisis-events)
- [Factions, Reputation & Party Fame](towns-and-economy.md#factions-reputation--fame)
- [Quest System & Retroactive Completion](towns-and-economy.md#quest-system)
- [Stronghold Domain & Trophy Hall](towns-and-economy.md#stronghold-domain--trophy-hall)

### 6. [Living World, Dialogue Engine & Classic Module Catalog](world-and-modules.md)
- [Calendar, Seasons, Festivals & Festival Square](world-and-modules.md#calendar-seasons--festivals)
- [Dynamic Weather & Celestial Ley-Line Alignments](world-and-modules.md#weather--celestial-ley-lines)
- [Town Life & Reactive Street Barks](world-and-modules.md#town-life--reactive-barks)
- [Declarative NPC & Dialogue Engine](world-and-modules.md#npc--dialogue-engine)
- [ASCII Blueprint Compiler & Ancient Libraries](world-and-modules.md#ascii-blueprint-compiler)
- [Complete 23-Dungeon & Classic TSR Module Atlas](world-and-modules.md#complete-module--dungeon-catalog)
- [Known Wiring Notes for Contributors & AI](world-and-modules.md#known-wiring-notes)

### Roadmap
- **[Engine Decoupling & Campaign Starter Repo Plan](engine-extraction-plan.md)** — 3-stage plan for extracting the generic B/X engine into a reusable `CampaignPack` starter template.

---

## Visual Mockups
Early concept mockups live in [`docs/mockups/`](mockups/):
- [`01_dungeon_exploration.jpg`](mockups/01_dungeon_exploration.jpg)
- [`02_tactical_combat.jpg`](mockups/02_tactical_combat.jpg)
- [`03_town_hub.jpg`](mockups/03_town_hub.jpg)
