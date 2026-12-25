# Towns, Buildings, Economy, Factions & Strongholds

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)**

## Source of Truth

| Subsystem | Files | Key Symbols |
|---|---|---|
| Towns, Buildings & Quests | `src/data/worldPack.ts`, `src/data/townMaps.ts`, `src/data/buildingInteriors.ts` | `TOWN_ECONOMY_META`, `REGIONAL_MAGE_ARCHIVES`, `TOWN_MAPS`, `BUILDING_INTERIORS`, `GOLDEN_GRAIN_INTERIOR`, `QUEST_RECOMMENDED_LEVELS` |
| Factions & Trophy Crafting | `src/data/factions.ts`, `src/data/trophyCrafting.ts` | `FACTIONS`, `getFactionStanding`, `getPartyFameTitle`, `TROPHY_RECIPES` |
| Town, Economy & Domain Logic | `src/engine/gameController.ts` | `getShopPriceMultiplier`, `getOutfitterPrice`, `sellPackItem`, `tickBankInterest`, `tickTownConstruction`, `tickTownCivicIncome`, `restInTown`, `restAtHome`, `carouseInTown`, `startDragonsBones`, `refreshThreatWorldEvents`, `claimStronghold`, `tickStrongholdDomain` |

---

## The 7 Settlements & Interiors

All 7 settlements are walkable 2D street maps (`src/data/townMaps.ts`) with BFS click-to-walk and 21 dedicated building interior layouts (`src/data/buildingInteriors.ts`, plus `GOLDEN_GRAIN_INTERIOR` for Orlane's infiltrated `#6 Golden Grain Inn` trapdoor).

- **Dialogue-First Shopkeepers & Service Modal (`#service-dialog`)**: Clicking or bumping any building proprietor (or their counter) opens their **Dialogue Modal** first, with contextual in-character service choices (e.g., `[1] "Show me your wares."`, `"A room for the night & hot ale."`, `"I'd like to access our vault."`) powered by the generic `open_service` dialogue effect. Built service buildings without a bespoke named NPC automatically seat a local town proprietor behind their counter (`buildSyntheticProprietorNpc`). Selecting a service opens the spacious 2-pane **Service Modal** (building wares/services + station tabs on the left; live Party Status, Supplies, and Quick-Sell Pack loot on the right, plus `← Talk` to return to dialogue). Self-service locations (Player Estate, Cottages, Graveyard) and unbuilt plots open the Service Modal directly, keeping the right-hand Town sidebar focused on Party Status, People Inside, Quests, and the World Map.

| Town ID | Name | Hex | Style | Map | Economic Specialty | In-Town Dungeon Access |
|---|---|---|---|---|---|---|
| `oakhaven` | Oakhaven | `(5,8)` Port | `village` | 38×25 | `-15%` Outfitter | `rusty_torch_cellar` |
| `ironford_keep` | Ironford Keep | `(13,7)` | `keep` | 33×20 | `-20%` Blacksmith | — |
| `borderlands_keep` | The Borderlands Keep | `(17,9)` | `keep` | 37×20 | `-15%` Outfitter | — |
| `guidos_fort` | Guido's Fort | `(3,2)` Port | `keep` | 28×20 | `+15%` nearby Bounties, `-15%` Apothecary | — |
| `specularum` | Specularum | `(10,13)` Port | `city` | 46×22 | `+15%` Loot Sell, Coastal Sloop Shipyard | `veiled_society` (3 portals) |
| `kota_hutan` | Kota-Hutan | `(8,2)` | `elven` | 28×20 | `-20%` Apothecary, `-15%` Arcane | `temple_of_gray_mountain` |
| `orlane` | Orlane | `(15,7)` | `village` | 44×28 | `-15%` Outfitter (N1 14-building village) | `orlane_cult_hq` (Golden Grain trapdoor & Temple front door) |

---

## Buildings, Upgrades & Settlement Tiers

### Artisan Upgrade Rule (`getRequiredArtisanForUpgrade`)
Each workshop handles **1 active construction project at a time** per town (completes on `day >= completeDay`):
- **Carpenter (`carpenter`, 200 GP / 2d)**: All Lv 0→1 timber builds (except `carpenter` itself) + Lv 1→2 timber upgrades.
- **Stone Mason (`mason`, 250 GP / 2d)**: Builds `carpenter`, Lv 1→2 stone upgrades (`watch`, `bank`, `house`, `walls`, `mage_tower`), and **all Lv 2→3 stone conversions**.

### Building Reference (21 Building IDs)

| Building | Max Lv | Costs (Days) | Key Effects by Level |
|---|---|---|---|
| `tavern` | 3 | Built · 200 (2d) · 500 (3d) | Lv 1: 5 GP rest, 6 recruits (1 named). Lv 2: Free rest, 2 named + Lv 2 veterans, `-20%` hireling wages. Lv 3: 7 recruits. |
| `outfitter` | 3 | Built · 250 (2d) · 600 (4d) | Lv 2: `-15%` gear/supplies. Lv 3: `-25%` discount + global **`+200 cn`** party carry capacity. |
| `temple` | 3 | Built · 200 (2d) · 450 (3d) | Blessing (`+1 ATK/Saves`): 100 / 75 GP. Identify: 25 / 15 / 10 GP. Remove Curse: 150 / 100 GP. |
| `watch` | 2 | 350 (2d) · 450 (3d) | Base Threat gain/day: `12 → 6 → 4`. Patrol (1/day): 100 GP (`-15%`) / 75 GP (`-20%`). Road ambush: `35% → 10% → 0%`. |
| `apothecary` | 2 | 300 (2d) · 400 (3d) | Heal Potion: `50 → 35 → 25 GP`. Antidote: `40 → 25 → 15 GP`. Unlocks 4 Trophy Alchemy recipes. |
| `emporium` | 3 | 400 (2d) · 500 (3d) · 1000 (4d) | Stocks 1 unique magic curio per tier (T3 includes 3 Sentient Blades). Scroll Scribing: `100 / 75 / 60 GP × spellLv`. |
| `bank` | 2 | Built · 600 (3d) | 0 cn gold vault (auto-spent if Purse empty). Lv 2 (any town): **`+2%` interest every 5 days** (cap 500 GP/tick, min 50 GP). |
| `house` | 3 | 500 (2d) · 1200 (3d) · 3000 (5d) | Lv 1: 0 cn Armory Stash + Free Home Rest. Lv 2: 4-hero Reserve Bench. Lv 3: 8-hero Bench + Pantry (`+2` Torches/Rations on rest). |
| `blacksmith` | 3 | 300 (2d) · 650 (3d) · 1400 (4d) | Lv 1: Shield Forge (`5/4/3 GP`), Silver-Plate (`90/70/55 GP`), 2 Trophy weapons. Lv 2: Re-temper Magic Shield (`180/140 GP`), Masterwork +1 Weapon (`220/170 GP`), 2 Trophy items. Lv 3: Masterwork +1 Armor (`350 GP`), Wyrmscale Plate +2. |
| `bakery` | 3 | 220 (2d) · 480 (2d) · 950 (3d) | Lv 1: 4× Hearty Rations (`4 GP`), 3× Waterproof Pitch (`6 GP`). Lv 2: Campfire Ale (`8 GP`), `-15%` bakery prices. Lv 3: `-25%` prices + `+1` free Hearty Ration on town/home rest. |
| `cottage_1..4` | 3 | 140 (1d) · 320 (2d) · 720 (3d) | Population `+10 / +20 / +38` each; Weekly Rent `+4 / +10 / +22 GP` every 7 days. |
| `stables` | 3 | 260 (2d) · 580 (2d) · 1200 (3d) | Lv 1: Pack Mule (`75/65/55 GP`), Mule Cart (`150 GP`, `8,000 cn`). Lv 2: Ironbound Wagon (`1,500 GP`, `25,000 cn`), `-45%` highway encounters, `0%` road ambush. Lv 3: **Express Stagecoach** (`15 GP`, 0-day fast travel). |
| `mage_tower` | 3 | 420 (3d) · 900 (3d) · 1950 (4d) | Learn regional archive spells (`60/150/320 GP`), buy scrolls (`35/85/190 GP`), **free** scroll/spellbook copying. Lv 2: Halves Chapel Identify cost. Lv 3: **Arcane Waygate** (`25 GP`, 0-day teleport). |
| `market_hall` | 3 | 340 (2d) · 760 (3d) · 1650 (4d) | Loot sell bonus `+15% / +25% / +35%`; Weekly Tariffs `+15 / +35 / +75 GP`; stocks exotic potions & Silvered Dagger. |
| `walls` | 3 | 380 (2d) · 880 (2d) · 1850 (4d) | Threat gain mult `0.65 / 0.50 / 0.30`; Pop `+12/+24/+42`; Lv 1+ cancels night road ambush penalty; Lv 3 Gatehouse Blessing (`+1` Hireling Morale on delve). |
| `graveyard` | 1 | Built | Memorial stones for fallen companions (`state.fallen`). |

### Settlement Tiers & Weekly Income (`computeTownPopulation`, `tickTownCivicIncome`)
- **Base Pop**: City `60`, Keep `26`, Elven `20`, Village `10` + building pop bonuses.
- **Tiers**: `village` (`<45`), `town` (`45–89`), `market_town` (`90–149`), `city` (`150–249`), `metropolis` (`250+`).
- **Civic Income**: Every 7 days, each town pays Cottage rents + Market Hall tariffs directly into `treasuryGp`.

---

## Pricing, Bank & Supplies

- **`getShopPriceMultiplier()`** (multiplicative): `(price_hike ? 1.25 : 1) × (festival_discount ? 0.85 : 1) × (activeFestival.priceMultiplier ?? 1) × (oakhaven_smith_haggle ? 0.95 : 1) × merchantBuyMult × sylvanTownMult`.
- **Loot Resale (`sellPackItem`)**:
  - `heavy_idol` trait: **100%** `valueGp` + splits `valueGp` 1:1 as Treasure XP across living heroes.
  - Standard items: `50%` of `valueGp` (unidentified capped at `50 GP` base) × `(MarketHall 1.0/1.15/1.25/1.35 + merchantSellBonus + townSellBonus)`.
- **Bank (`spendTownGold`)**: Automatically pulls from Purse (`treasuryGp`) first, then Bank Vault (`bankedGp`, `0 cn` weight).
- **Base Supply Costs**: Torch `1 GP`, Oil `2 GP`, Holy Water `25 GP` (Torches & Holy Water half-price during All Hallows' Lantern Vigil), 2× Iron Spikes `1 GP`, 4× Rations `2 GP`, 10' Pole `1 GP`, Thieves' Tools `25 GP`, Crowbar `5 GP`.

---

## Tavern Services & Minigames

- **Overnight Rest (`restInTown`)**: Full HP for active party & `houseRoster`, cures Poison/Disease & status timers, restores memorized spells, refreshes tavern recruits, and creates a Safe-Town Backup.
- **Rumors (`buyTavernRumor`, 10 GP, 1/day/town)**: Pulls real Floor 1 intel & module hints (up to 6 stored/town) + **`30%` chance** to grant the next Treasure Map.
- **Carousing, Banquets & Grand Tournaments (`carouseInTown`, 1/day)**: Five escalating OSR gold-for-XP tiers (`CAROUSE_TIERS` in `src/core/strongholdData.ts`): `modest` (`100 GP`, `+60–110 XP`), `grand` (`300 GP`, `+220–380 XP`), `baronial` (`2,500 GP`, Lv 4+, `+1,600–2,400 XP` + Crown/Merchant Rep + Confidence), `tournament` (`12,000 GP`, Lv 6+, `+6,500–9,500 XP` + Chronicle), and `jubilee` (`40,000 GP`, Lv 8+, `+20,000–28,000 XP` + Realm Rep + Confidence), advancing time to `night` and rolling the **1d8 OSR Carousing Table** (boosted by Halfling Shire Wing & active Festivals).
- **Dragon's Bones Dice (`3 hands/day/town`)**: House rolls secret target `2d6 + 5` (7–17). Player pushes luck rolling `2d6`: `1+1` or `7` busts (Thief/Halfling grants **1 Lucky Reroll/hand**); `6+6` adds `+18` and upgrades payout `2× → 3×`. Hold `>= target` wins `2×`/`3×` wager (wagers `>= 50 GP` have a `35%` chance for a free Potion of Healing).

---

## Regional Threat & Crisis Events

- **Active Scope**: Un-pacified dungeons that have been discovered or entered grow Threat daily by `WatchBase (12/6/4) × WallsMult (1.0/0.65/0.50/0.30)` (cap `100%`) and restock 1 Floor 1 wandering patrol every 4 days ("The Dark Stirs").
- **Crisis Thresholds (`refreshThreatWorldEvents`, max active Threat)**:
  - **`>= 36%`**: Roadside Raiders (`evt_road_danger`) — road travel ambushes.
  - **`>= 60%`**: Supply Shortage (`evt_supply_shortage`) — **`+25%`** shop prices.
  - **`>= 84%`**: Blood Moon Rising (`evt_blood_moon`) — Undead gain **`+1 ATK`**.
- **Relief**: Slaying a **Dungeon Lord** zeros that dungeon's Threat, cuts all other active dungeons by `-40%` (capped at `54%`, breaking Shortage & Blood Moon crises), and launches a 5-day local `-15%` Festival. Sub-bosses cut `-20%` local / `-15%` regional; clearing 100% of a floor cuts `-5%`.

---

## Factions, Reputation & Fame

6 factions in `src/data/factions.ts` (score clamped `-50..100`; tiers: `Suspicious <0`, `Stranger 0–24`, `Known 25–49`, `Respected 50–84`, `Champion 85–100`):

| Faction | Perks at Known (25) / Respected (50) / Champion (85) |
|---|---|
| **Grand Duchy Crown** (`crown`) | `1.1× / 1.2× / 1.3×` Quest & Bounty GP (`0.9×` if Suspicious) |
| **Borderland Merchants' Guild** (`merchants`) | `-5% / -10% / -15%` Buy & `+10% / +15% / +25%` Loot Sell |
| **Church of the Dawn** (`dawn_church`) | `0.80× / 0.65× / 0.50×` Chapel Blessing & Identify costs |
| **Arcane Collegium** (`arcane_collegium`) | `0.85× / 0.75× / 0.65×` Mage Tower & Scroll Scribing costs |
| **Frontier Rangers' Lodge** (`rangers`) | `-5% / -10% / -15%` Lost Chance & `+1 / +1 / +2` Forage Rations |
| **Sylvan Kin of Kota-Hutan** (`sylvan_elves`) | `0.90× / 0.85× / 0.80×` shop prices in Kota-Hutan & Oakhaven |

- **Party Fame (`getPartyFameTitle`)**: `bossesCleared*25 + questsClaimed*10 + maxHeroLv*8 + floor(sumPosRep/10)` → 5 escalating realm titles up to *Living Legends of Karameikos* (`160+`).

---

## Quest System

- **42 Curated Quests** (`slay_boss`, `slay_kind`, `retrieve_relic`, `reach_depth`) gated by `partyMaxLevel >= getQuestRecommendedLevel(q)` (`isQuestUnlockedForParty`).
- **Auto-Discovery & Retroactive Completion (`acceptQuest`, `syncRetroactiveQuestCompletion`)**: Accepting a quest reveals its dungeon hex on the Overworld and immediately marks the quest `completed` if the party already slew the boss/monsters, holds the relic, or reached the target depth.
- **Rewards (`claimQuestReward`)**: Crown-scaled GP, Prime Requisite-scaled XP per living hero, identified named item reward, `+12` Crown rep, and `+12..+16` regional faction rep.

---

## Stronghold Domain, Class Wings, Enchanting & Trophy Hall

- **Source of Truth**: `src/core/strongholdData.ts` (`STRONGHOLD_TIERS`, `STRONGHOLD_WINGS`, `DOMAIN_TAX_RATES`, `ENCHANT_PLUS_COSTS`, `ENCHANT_TRAIT_RECIPES`, `SPELL_RESEARCH_COSTS`, `CAROUSE_TIERS`) & `src/core/strongholdInterior.ts` (`buildStrongholdInterior`, `getStrongholdVisualGuards`).
- **Overworld Hex Founding (`canFoundStrongholdAtHex`, `claimStronghold`, `placeStrongholdAtCurrentHex`)**: Strongholds are founded directly on the Overworld map by marching to any unclaimed dry-land hex (or a pacified dungeon hex where the boss is defeated) and clicking **`🏰 Found Stronghold`** (funding draws seamlessly from Purse + Bank Vault). Once founded, your Stronghold renders directly on the Overworld map with a golden Dominion hex border and a castle sprite that visually evolves across Tiers 1–4. Grandfathered saves with a previously claimed Stronghold can anchor it onto any valid Overworld hex for free via **`🏰 Place Keep Here (Free)`**.
- **Walkable, Dynamically Evolving Stronghold Interior (`enterStrongholdFromOverworld`, `restAtStronghold`, `25×18`)**: March onto your Stronghold's Overworld hex and click **`[E] Enter <Stronghold>`** to walk inside its Great Hall, Trophy Gallery, and all 7 Class Wing chambers with WASD/click-to-move — automatically stabilizing unconscious heroes, banking carried delve haul & XP, offering free full-rest quarters (`restAtStronghold`), Stronghold Vault deposits/withdrawals, and Town-eligible Level-Ups. Stepping onto the south exit mat or pressing `[Esc]` returns you directly to your Stronghold's Overworld hex. Timber walls transform to dressed stone at Tier 2+, royal carpets and strongroom vaults roll out at Tier 3–4, unbuilt wing alcoves (`sawhorse`/`stone_block`) physically construct into furnished workshops/shrines/cloisters as you build each Class Wing, mounted `trophy_mount` banners appear along the north wall for every slain Dungeon Lord, and sworn Men-at-Arms stand post along the nave as your garrison grows. Bumping/clicking any station (`War Table`, `Class Wings`, `Mithril Forge`, `Arcane Spire`, `Abbey Altar`, `Shadow Guild`, `Star-Glade`, `Shire Cellar`) opens that exact Stronghold tab and live-updates the room behind it!
- **Town Overview Tabs (`🏘️ Town Square` | `🏛️ Civic & Factions` + `📰 Herald`)**: Town Info, Population Tier progress, Expansion Plots, Residential Quarter, Regional Factions & Renown, and the `📰 Herald` chronicle button are surfaced cleanly at the top of the Town sidebar rather than buried in a collapsed footer section.
- **BECMI Unlock Rules (`isStrongholdEligible`)**:
  - **Fighters** can break ground early at **Level 4+** (authentic B/X Expert rule), **Halflings** at **Level 6+**, any other Hero at **Level 7+**, or by pacifying a frontier Keep dungeon (`25%` discount on Tier 1). Existing saves that already claimed a Keep are grandfathered cleanly.
- **4-Tier Fortress Ladder (`claimStronghold`, `upgradeStronghold`)**:
  - **Tier 1 — Frontier Watchtower & Motte**: `10,000 GP` (`7,500 GP` if Keep ruin pacified) · max `15` troops · `2` dominion hexes · `120` starting families.
  - **Tier 2 — Stone Keep & Curtain Walls**: `40,000 GP` (Fighter Lv 6+ / Halfling Lv 7+ / Hero Lv 8+) · max `40` troops · `5` hexes · unlocks `+1` gear enchanting.
  - **Tier 3 — Baronial Castle (Name-Level Seat)**: `125,000 GP` (Hero Lv 9+ / Halfling Lv 8+) · max `100` troops · `9` hexes · unlocks `+2` enchanting & Legendary Trait Imbuing.
  - **Tier 4 — Grand Citadel & Sovereign Fortress**: `350,000 GP` (Hero Lv 12+) · max `250` troops · `16` hexes · unlocks `+3` Masterwork forging.
- **7 Class-Specific Stronghold Wings (`buildStrongholdWing`, Lv 1–3 each, `14,000–150,000 GP`)**:
  - **Fighter** (*War Barracks & Jousting Yard*): `+10/+25` Garrison cap, `+1 ATK`, `+1 DMG`, `-20%` extra patrol Threat cut.
  - **Magic-User** (*Arcane Spire & Enchanting Lab*): Arcane Spell Research (Circles 5–9), `+1/+2/+3` Gear Enchanting, Trait Imbuing & free Relic Identify.
  - **Cleric** (*Fortified Abbey & Reliquary*, `-25%` Church discount): `+1/+2` All Saves, `+2` Turn Undead, `+2` weekly Holy Water, Divine Spell Research (Circles 5–9).
  - **Thief** (*Shadow Guildhall & Spy Network*): `+15%/+20%/+25%` Loot Resale, `+5%/+10%/+15%` Thief Skills, Spy Recon (`2,500 GP` to uncover hidden dungeon hexes), `+1,500 GP/wk` guild cut.
  - **Dwarf** (*Deep Clanhold & Mithril Forge*): `+1/+2/+3` Runed Gear Forging, `+1` Party AC, Legendary Trait Imbuing, `+600/+1,500/+3,000 GP/wk` mine output.
  - **Elf** (*Sylvan Tree-Citadel & Star-Glade*): `+1/+2` Party Initiative, `+1` Ranged ATK, Arcane Research (Circles 5–9) & Enchanting.
  - **Halfling** (*Shire Burrow-Hold & Grand Cellar*): `+30%` Settler growth, `+4` weekly Hearty Rations, `+1` Saves, `+25%/+40%` Carousing XP, `+1,800 GP/wk` trade surplus.
- **Gear Enchanting & High-Circle Spell Research (`enchantHeroGear`, `imbueHeroTrait`, `researchStrongholdSpell`)**:
  - Upgrade equipped Weapon/Armor/Shield to **`+1` (`10,000 GP`)**, **`+2` (`30,000 GP`)**, or **`+3` (`85,000 GP`)**; imbue 7 classic BECMI traits (`18,000–60,000 GP`: *Everflame*, *Undead-Bane*, *Dragonscale Fire Ward*, *Wyrmslayer*, *Elven Shadow-Weave*, *Archmage Spell-Ward*, *Sanguine Edge*).
  - Research & permanently transcribe Circle **5–9** Arcane/Divine spells (`6,000–50,000 GP`) under Strict B/X Spell-Hunter rules.
- **Weekly BECMI Dominion Ledger (`tickStrongholdDomain`)**:
  - Settler families, **Tax Rate Policy** (`low 5% / standard 10% / heavy 15% / harsh 20%`), **Dominion Confidence (`0–100%`)**, **Land Clearing** (`5,000 GP/hex` → `+60` families, `-8%` Threat), **20% Crown Liege Tax**, **10% Church Tithe**, and **Garrison Payroll (`150 GP` enlist + `25 GP/wk` wage)**.
- **Trophy Hall (`getStrongholdBonuses`)**: Mounts slain Dungeon Lords automatically (`1+` → `+1` Morale, `3+` → `+1` Hero DMG, `6+` → `+1` All Saving Throws — all live-wired into combat & saving throws).
