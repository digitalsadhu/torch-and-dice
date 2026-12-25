# Living World, Dialogue Engine & Classic Module Catalog

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)**

## Source of Truth

| Subsystem | Files | Key Symbols |
|---|---|---|
| Calendar, Weather & Ley-Lines | `src/data/calendar.ts`, `src/data/weather.ts`, `src/data/livingMagic.ts`, `src/data/townLife.ts` | `getCalendarDate`, `CALENDAR_FESTIVALS`, `WEATHER_META`, `rollWeatherForDay`, `getCelestialAlignment`, `getTownStreetBarks` |
| NPCs & Dialogue Engine | `src/data/npcs.ts`, `src/data/modules/classicNpcs.ts`, `src/engine/types.ts`, `src/engine/gameController.ts` | `NPCS`, `NpcDefinition`, `DialogueCondition`, `DialogueEffect`, `startNpcDialogue`, `chooseDialogueOption` |
| Blueprints & Modules | `src/data/blueprints.ts`, `src/data/modules/b10_b11_b12_blueprints.ts`, `src/data/modules/n1_x2_i1_blueprints.ts`, `src/data/worldPack.ts` | `compileBlueprintFloor`, `BLUEPRINTS`, `buildWorldPack` |

---

## Calendar, Seasons & Festivals

- **Calendar (`src/data/calendar.ts`)**: `10` days/month, `12` months/year (**120 days/year**, starting Year `1001`) divided into 4 thirty-day seasons:
  - **Spring**: Thawmarch · Bloomtide · Rainmoot
  - **Summer**: Suncrest · Highgold · Emberwane (`harshSun` dungeons burn +1 desert water ration on Field Camp)
  - **Autumn**: Harvestmoon · Amberfall · Duskwind (`+5%` off-road lost chance)
  - **Winter**: Frostwatch · Deepchill · Starwane (`+25%` off-road travel days, `+5%` lost chance, snow particles)
- **Time of Day (`passTimePhase`)**: `dawn → day → dusk → night` (`night → dawn` advances the day without healing).
- **13 Annual Festivals (`CALENDAR_FESTIVALS`)**: Grant combinations of shop discounts (`0.75×–0.85×`), half-price tavern lodging/carousing, `+20%–30%` Carouse XP, free Chapel Blessings, free Rations/Torches on Inn rest, and half-price Torches/Holy Water during All Hallows' Lantern Vigil (Days 88–89).
- **Festival Square Activities (1/day per town during an active festival)**:
  - **Tourney (`enterFestivalTourney`, 25 GP)**: Melee or Archery check (`1d20 + bonus vs DC 15`). Win: `+150 GP`, `+120 XP/hero`, `+1` Hireling Morale, `+8` Crown / `+5` Merchants rep; Loss: `+35 GP`, `+45 XP/hero`.
  - **Festival Curio (`buyFestivalCurio`, 90 GP)**: 1 rare arcane scroll + 2 Hearty Rations.
  - **Festival Blessing (`claimFestivalBlessing`, Free)**: Full HP heal, cures Poison/Disease, grants `blessedDelve`.

---

## Weather & Celestial Ley-Lines

### Dynamic Weather (`src/data/weather.ts`)
Deterministic daily roll weighted by season (Day 1 always `clear`):

| Weather | Travel Days | Sight Mod | Lost Bonus | Extra Ration Burn |
|---|---|---|---|---|
| `clear` | `1.00×` | 0 | +0% | None |
| `rain` | `1.20×` | 0 | +5% | None |
| `fog` | `1.15×` | -1 | +14% | None |
| `blizzard` (Winter) | `1.65×` | -1 | +18% | **`all`** (+1 ration/day unless Stew-warmed) |
| `heatwave` (Summer) | `1.15×` | 0 | +4% | **`desert`** (+1 ration/day in desert) |
| `eerie_mist` | `1.10×` | -1 | +12% | None |

### Celestial Ley-Line Alignments (`src/data/livingMagic.ts`)
Deterministic astronomical cycle (`day <= 1` = none; priority top-to-bottom):
- **`day % 28 === 0` — Solar Zenith**: **`1.25×`** Fireball/Lightning Bolt damage & **`+2`** Cleric Turn Undead roll.
- **`day % 31 === 0` — Blood Eclipse**: Announced as `+25%` monster XP (see [Known Wiring Notes](#known-wiring-notes)).
- **`day % 19 === 0` — Ley-Line Convergence**: **`+2`** extra HP on Cure Light Wounds, Heal Potions, and Cure Scrolls.
- **`day % 14 === 0` — Full Silver Moon**: **`1.15×`** Fireball/Lightning Bolt damage.

---

## Town Life & Reactive Barks

`src/data/townLife.ts` (`getTownStreetBarks`) populates patrolling ambient townsfolk with context-aware street chatter reacting to:
- Orlane's N1 Cult of the Reptile God infiltration vs. post-Naga liberation
- Party leader's earned Boss Epithets & cleared dungeons
- Active Festivals, Weather, Time of Day, local Town Economic Specialty, and `>= 50` Faction Standing.

---

## NPC & Dialogue Engine

- **Scale**: **227 NPC / parley / OSR setpiece definitions** (`187` in `src/data/npcs.ts` + `40` in `src/data/modules/classicNpcs.ts`).
- **NPC-Only Quest Givers, Sequential Pacing & Overhead Symbols (`!` / `?`)**: Every quest is accepted from and handed in to its Quest Giver NPC in dialogue (no remote accept/claim on menus). Multi-quest NPCs hold off on offering a second quest while any of their quests is active or awaiting turn-in, always unlocking their easiest quest first (`recommendedLevel` → authored order). Overhead **`!`** (gold: 1+ unlocked quests to give) and **`?`** (emerald-gold: 1+ completed quests ready to turn in) badges hover over Town Street NPCs, Building Interior NPCs, Dungeon NPCs, and Town Building exteriors housing a quest NPC. Multi-quest NPCs also inject fallback turn-in/accept dialogue choices in `getActiveDialogueView()` so no quest can softlock behind another node.
- **Filterable Quest Journal (`[J]`)**: Accessible in Town (`QUESTS` tab) and from Overworld/Dungeons (`#quests-dialog` modal) with Status tabs (`? Ready`, `⚔ Active`, `! Leads` filtered to visited towns only, `★ Done`), dynamic Location chips (`All`, `Here`, per-settlement pills), `Walk to <NPC>` in-town navigation, and a 1-line `📌 Pin` tracker in the Overworld/Dungeon sidebar.
- **Node Resolution**: `NpcDefinition.entryRules` is evaluated in order against `DialogueCondition` (19 fields: world flags, quest status, class presence, leader CHA, gold/rations/supplies, time of day, boss defeated, building level, keys/items, open party slots, missing arcane spells). First match sets entry node; else `'root'`.
- **68 Discriminated `DialogueEffect` Variants**:
  - *State / Quests / Economy*: `set_flag`, `teach_spell`, `accept_quest`, `claim_quest`, `mark_quest_complete`, `give_gold`, `spend_gold`, `give_rations`, `spend_rations`, `give_torches`, `give_key`, `give_item`, `consume_item`, `log`.
  - *Dungeon / Faction / Tactical*: `reveal_secrets`, `open_floor_gates`, `open_bridges`, `truce_faction`, `incite_faction`, `remove_dungeon_npc`, `mark_prop_used`, `recruit_hero`, `recruit_traitor` (sleeper traitor who betrays party mid-delve!), `recruit_hireling`, `set_disguise`, `spawn_boss`, `spawn_monsters`, `summon_wandering`, `teleport_party`, `descend_dungeon`, `exit_to_town`, `start_combat_with_speaker`, `dungeon_safe_rest`, `sabotage_supplies`.
  - *Party Hazards*: `heal_party`, `damage_party`, `curse_party`, `status_party`, `snuff_torches`, `disbelieve_illusion`, `check_pendant_curse`.
  - *Module Setpieces*: Dedicated handlers for B1 Mystical Stone/Desk, B3 3-path Eye of Arik finale, B4 Wheel of Fortune/Demetrius/Zargon Horn, B5 Magic Fountain/Dragon Subdue, B7 Opal Eye/Teleport Maze/Witches/Arena, B8 Chameleon Duel/Seven Chests/Sprites, and B9 Coffin/Sacred Bell.

---

## ASCII Blueprint Compiler

`src/data/blueprints.ts` compiles **71 handcrafted ASCII floor blueprints** (`51` in `blueprints.ts`, `9` in `b10_b11_b12_blueprints.ts`, `11` in `n1_x2_i1_blueprints.ts`):
- Supports walls, doors (closed/locked/secret/one-way/false), portcullis gates (`G`) linked to levers (`V`), chasms/bridges, acid, quickcrete, checkerboard maze tiles, rubble, stairs, braziers, traps, oil barrels, notes, shrines, keys, portals/elevators, NPCs (`?`), OSR setpieces (`!`), multi-boss spawns (`X`), `customMonsters`, and **7 Ancient Dungeon Libraries** for arcane spell research.
- Supports B1 Quasqueton's **Seeded "Stock-It-Yourself" Dynamic Keying** (`dynamicStocking`), paired silent teleporters, automated flood-fill room bounds, and BFS connectivity verification.

---

## Complete Module & Dungeon Catalog

**23 Dungeon Zones** (20 overland with Floor 0 Staging Clearings + 3 in-town) spanning original Borderlands crawls, DCC #68, and 14 classic TSR D&D modules:

| # | Origin / Module | Dungeon (`id`) | Hub Town | Floors | Rec. Lv | Highlights & Key Bosses |
|---|---|---|---|---|---|---|
| 1 | Original Starter | The Rusty Torch Wine Cellar (`rusty_torch_cellar`) | Oakhaven (Inn Trapdoor) | 1 (In-Town) | 1 | Griswold the Rat-King |
| 1b | Original Starter | Old Quarry Cellar (`oakhaven_quarry_cellar`) | Oakhaven (1 hex N) | 1 (BP) | 1 | Skritch the Quarry Sapper, Dorna’s Silver-Inlaid Tongs |
| 1c | Original Starter | Hollow Oak Hideout (`hollow_oak_hideout`) | Oakhaven (1 hex E) | 1 (BP) | 1 | Red-Cap Merek’s highwaymen, Wax-Sealed Strongbox |
| 2 | Original Starter | Crypt of Oakhaven (`crypt_of_oakhaven`) | Oakhaven | 2 (Proc) | 1 | Gruk the Barrow Ogre |
| 3 | Original | Ravine of Chaos (`ravine_of_chaos`) | Oakhaven | 2 (1 BP + 1 Proc) | 1–2 | Vex the Ravine Chieftain |
| 4 | Original | Sunken Barrow Ruins (`sunken_barrow`) | Ironford Keep | 3 (2 Proc + 1 BP) | 2 | Krell the Barrow Wight, Amulet of Dawn |
| 5 | Original | The Forgotten Underkeep (`forgotten_underkeep`) | Oakhaven | 4 (BP) | 3 | Bren rescue, Boss Skrag parley, Malakor Lich-Lord |
| 6 | **DCC #68** | The Pit of Palimdybis (`pit_of_palimdybis`) | Ironford Keep | 5 (BP) | 4 | Devil Toad Bobugbubilz, Xoachim, Floor 4 collapse |
| 7 | **TSR B1** | Caverns of Quasqueton (`caverns_of_quasqueton`) | Oakhaven | 2 (BP, dynamic) | 1–2 | Dynamic stocking, Rogahn & Zelligar, Mystical Stone |
| 8 | **TSR B2** (Wilds) | The Borderlands Wilds (`borderlands_wilds`) | Borderlands Keep | 1 (Open-Sky BP) | 2 | Mad Hermit, Lizard Men Fens, Raider Camp |
| 9 | **TSR B2** (Caves) | The Caves of Chaos (`caverns_of_chaos`) | Borderlands Keep | 5 (Ravine + 4 BP) | 2–3 | Caves A–K, Minotaur, Evil High Priest, Sleeper Traitor |
| 10 | **TSR B3** | Palace of the Silver Princess (`palace_of_silver_princess`) | Ironford Keep | 2 (BP) | 3 | 3-path Eye of Arik finale, Catharandamus, Illusions |
| 11 | **TSR B4** | The Lost City of Cynidicea (`lost_city_cynidicea`) | Ironford Keep | 5 (BP) | 4 | 3 Mask Factions (Safe Havens), Darius, Zargon |
| 12 | **TSR B5** | Horror on the Hill (`horror_on_the_hill`) | Guido's Fort | 5 (BP) | 2–4 | Bully Ogre, Hobgoblin King, Red Dragon |
| 13 | **TSR B6** | The Veiled Society (`veiled_society`) | Specularum | 3 (In-Town BP) | 2–3 | Urban intrigue across Houses Radu, Torenescu & Vorloi |
| 14 | **TSR B7** | Temple of Gray Mountain (`temple_of_gray_mountain`) | Kota-Hutan | 6 (BP) | 3–4 | The Rahib, Talisman, Black Opal Eye, 3 Witches (Subdue!) |
| 15 | **TSR B8** | Journey to the Rock (`journey_to_the_rock`) | Oakhaven | 5 (BP) | 2–4 | 3 branching trails, Chameleon Duel, King Alcidaxes |
| 16 | **TSR B9** | Castle Caldwell & Beyond (`castle_caldwell`) | Ironford Keep | 5 (BP) | 1–4 | 5 anthology quests, Elwyn's Black Dragon, unlocks Keep |
| 17 | **TSR B10** | Night's Dark Terror (`nights_dark_terror`) | Ironford Keep | 4 (BP) | 3–4 | Siege of Sukiskyn, Golthar, Lost Valley of Hutaaka |
| 18 | **TSR B11** | King's Festival (`kings_festival`) | Oakhaven | 2 (BP) | 1–2 | Wufwolde Orc Caves, Priest Aralic, Petrides' Crypt |
| 19 | **TSR B12** | Queen's Harvest (`queens_harvest`) | Ironford Keep | 3 (BP) | 2–3 | Kavorquian's Vault, Haradraith's Keep, Queen Ilyana |
| 20 | **TSR N1** (Act I) | Orlane Cult Cellars & Temple (`orlane_cult_hq`) | Orlane | 1 (In-Town BP) | 2 | Golden Grain trapdoor, Misha Devi, High Cleric Abramo |
| 21 | **TSR N1** (Finale) | Sunken Lair of the Reptile God (`reptile_god_cult`) | Orlane | 2 (BP) | 3 | Rushmoors Dike, Spirit Naga Explictica Defilus |
| 22 | **TSR X2** | Castle Amber (`castle_amber`) | Specularum | 4 (BP) | 4–5 | Gray Mist, Silver Keys, Averoigne, Prince Stephen's Tomb |
| 23 | **TSR I1** | Dwellers of the Forbidden City (`forbidden_city`) | Kota-Hutan | 4 (BP) | 4–5 | Aboleth, Pan Lung, Horan, Yuan-Ti Matriarch |

---

## Known Wiring Notes

Observed during codebase auditing (helpful context for contributors and AI agents):
1. **Celestial `blood_eclipse` XP multiplier** (`src/data/livingMagic.ts`): Logged on dawn and shown in the HUD, but `xpBonusMult` (`1.25`) is not yet applied inside `awardMonsterDefeatXp()` in `src/engine/gameController.ts`.
2. **Stronghold Trophy Hall secondary bonuses**: `getStrongholdBonuses().dmgBonus` (`>= 3` trophies) is wired in `performWeaponAttack`, while `moraleBonus` (`>= 1`) and `saveBonus` (`>= 6`) are displayed in the HUD without being added in morale/save rolls yet.
3. **Weather combat/morale modifiers**: `WEATHER_META`'s `outdoorMissileMod` and `moraleMod` are defined in `src/data/weather.ts` but not yet read in combat/morale calculations.
4. **Boss faction reputation IDs (`applyBossThreatRelief` in `gameController.ts`)**: Checks shorthand IDs (`rahasia_temple`, `silver_princess`, `crypt`, `reptile_god`, `lost_city`, `quasqueton`, `caldwell_estate`) rather than full `worldPack.ts` dungeon IDs (`temple_of_gray_mountain`, `palace_of_silver_princess`, etc.).
5. **Sentient blade `'boss'` whisper hook**: `SENTIENT_BLADES` defines `'boss'` lines in `src/data/livingMagic.ts`; currently `'crit'` and `'secret'` whispers are triggered in `gameController.ts`.
6. **Raider warband final-hex step (`src/data/livingWorld.ts`)**: `path.length >= 2` steps warbands via `path[1]` (2 hexes/day), stopping 1 hex outside the target town when `path.length === 1`.

### Eastern Barrowmoor Frontier & Barrowmaze Megadungeon
- **Borderlands Overworld Expansion (`22×16 → 26×16`)**: Columns `q = 22..25` append the Barrowmoor Frontier without shifting any existing save coordinates (`q = 0..21`).
- **Town #8 — Village of Helix (`23, 3`)**: Walkable frontier hub featuring *The Brazen Strumpet* (Bollo), *Turgen’s Trade Goods*, *The Axe & Anvil* (Karg Barrelgut), *Shrine of St. Ygg* (Brother Othar & Under-Cleric Gamdar), *The Rosy Quartz* (H.H.R. Huffnpuff), *Helix Mercenary Guild*, and street NPC *Alaster*.
- **Barrowmaze Megadungeon (`23, 5`)**: Complete 12-map horizontal megadungeon (`horizontalMegadungeon: true`, `turnUndeadPenalty: 1`, cleared via `bm_tablet_of_chaos_destroyed`, exponential BECMI `treasureTier` scaling + `2×2` BECMI Treasure Hoards via `starHoards`) anchored by open-sky **Floor 0: The Barrow Mounds** (Expedition Cart pad + all 13 canonical surface mound entrances with 1-to-1 bidirectional `open` / `sealed` / `covered` / `collapsed` access states + standalone mini-barrows `#1` and `#65`), interconnected across 9 underground sectors: **Area 1: The Forbidden Antechamber** (Mounds `#12`, `#20`, `#16`), **Area 2: The Haunted Tombs** (Mounds `#27`, `#36`), **Areas 2N & 3–4: Deserted Dormitory & Death Vault** (Mounds `#7`, `#35`), **Area 5: The Shrine of Set** (Mound `#49`, Khem-Ra parley), **Area 6: Forgotten Crypts & Zygstral's Halls** (Mounds `#47`, `#46`, Zygstral parley), **Area 7: The Sunken Pit-Crypts & Drowned Catacombs** (Depth 10, Vorgath the Drowned Barrow-King & Type F/D hoards), **Area 8: The Temple of Orcus** (Mounds `#42`, `#55`, Type G hoard), **Area 9: The High Catacombs & Royal Ossuary** (Depth 11, Arch-Necromancer Vexalor, Sovereign Bone-Colossus & Type G/A hoards), and **Area 10: Nergal's Vault & Ossithrax's Lair** (Mound `#70`, Ossithrax Pejorative, Type H Dragon Hoard, and the destructible **Altar of the Tablet of Chaos**).
