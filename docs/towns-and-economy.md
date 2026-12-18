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
| `stables` | 3 | 260 (2d) · 580 (2d) · 1200 (3d) | Lv 1: Pack Mule (`75/65/55 GP`), Mule Cart (`150 GP`). Lv 2: Ironbound Wagon (`600 GP`), `-45%` highway encounters, `0%` road ambush. Lv 3: **Express Stagecoach** (`15 GP`, 0-day fast travel). |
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
- **Carousing (`carouseInTown`, 1/day)**: `modest` (`100 GP`, `60 + 2d25` XP/hero) or `grand` (`300 GP`, `220 + 4d40` XP/hero), advances time to `night`, rolls a **1d8 OSR Carousing Table** (free oil/torches/potion, tavern brawl `-1 HP/+35 XP`, high-tier recruits, undiscovered dungeon reveal, 45% GP refund, or `+1` hireling morale).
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

## Stronghold Domain & Trophy Hall

- **Eligibility (`isStrongholdEligible`)**: Any living hero reaches **Level 5** (BECMI Name-Level) OR Castle Caldwell (`castle_caldwell`) is pacified.
- **Claiming & Upgrading**:
  - **Tier 1 (Keep)**: `400 GP` (*Caldwell Keep* if B9 cleared) or `800 GP` (*Borderland Bastion*) — 3 starting Guards (max 6), `80 GP/wk` base tax.
  - **Tier 2 (Baronial Castle, `1,500 GP`)**: Max 12 Guards, `180 GP/wk` base tax.
  - **Tier 3 (Grand Borderland Citadel, `3,000 GP`)**: Max 20 Guards, `340 GP/wk` base tax.
- **Garrison (`30 GP`/guard)**: Weekly tax = `baseTax + floor(guards / 2) * 12` GP. Daily passive threat dampening = `-floor(guards / 2) * 0.5%` across all active dungeons (`guards >= 2`).
- **Stronghold Patrol (`dispatchStrongholdPatrol`, 3-day cooldown, `>= 3` guards)**: Cuts all active dungeons' Threat by `10 + min(10, guards)%`; at `>= 5` guards also scatters 1 active `raider_warband` roamer.
- **Trophy Hall (`getStrongholdBonuses`)**: Mounts slain Dungeon Lords automatically (`>= 3` trophies grants **`+1` weapon damage** to heroes; see [Known Wiring Notes](world-and-modules.md#known-wiring-notes) regarding morale/save display thresholds).
