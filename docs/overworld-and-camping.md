# Overworld Hexcrawl, Carts & Rest/Camping

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)**

## Source of Truth

| Subsystem | Files | Key Symbols |
|---|---|---|
| Hex Map & Terrain | `src/data/overworldMap.ts` | `OVERWORLD_WIDTH`, `OVERWORLD_HEIGHT`, `TERRAIN_META`, `TOWN_HEXES`, `DUNGEON_HEXES`, `OVERWORLD_POIS`, `findOverworldPath`, `buildInitialOverworldState` |
| Overworld Mechanics | `src/engine/gameController.ts` | `stepOverworldHex`, `overworldForage`, `overworldCamp`, `campAtStagingClearing`, `restInTown`, `restAtHome`, `resolveOverworldEncounter`, `buyOverworldBoat`, `buyCoastalSloop`, `tickParkedCartWatch` |
| Roamers & Treasure Maps | `src/data/livingWorld.ts`, `src/data/treasureMaps.ts` | `tickOverworldRoamers`, `TREASURE_MAPS`, `getCompassBearing` |
| Cart Definitions | `src/engine/bxRules.ts`, `src/engine/types.ts` | `CART_TIER_META`, `computeCartCargoCn`, `ExpeditionCartState` |

---

## Hex Map, Pathfinding & Terrain

- **Grid**: `22×16` pointy-top odd-r offset hexes (`src/data/overworldMap.ts`). Weighted A* pathfinding (`findOverworldPath`) uses `TERRAIN_META[t].baseDays` as step cost.
- **Starting Fog of War**: Reveals all 7 towns (`radius 2` around Oakhaven, `radius 1` around the other 6), the Oakhaven–Ironford highway corridor, and 5 starter dungeons (`crypt_of_oakhaven`, `caverns_of_quasqueton`, `ravine_of_chaos`, `borderlands_wilds`, `kings_festival`).

| Terrain | Char | Label | Base Days | Lost Chance | Encounter | Vessel Requirement |
|---|---|---|---|---|---|---|
| `road` | `=` | King's Highway | 0.50 | 0% | 12% | None |
| `plains` | `.` | Borderland Plains | 0.75 | 0% | 15% | None |
| `forest` | `f` | Deep Woods | 1.00 | 16% | 24% | None |
| `hills` | `h` | Barrow Hills | 1.00 | 12% | 22% | None |
| `swamp` | `s` | Wild Fens | 1.50 | 28% | 30% | None |
| `desert` | `d` | Cynidicean Wastes | 1.25 | 25% | 24% | None |
| `mountain` | `^` | Jagged Peaks | 1.50 | 24% | 26% | None |
| `river` | `~` | Navigable River | 0.50 | 0% | 14% | Boat or Sloop |
| `coast` | `c` | Coastal Waters | 0.50 | 0% | 16% | Boat or Sloop |
| `deep_sea` | `W` | Sea of Dread | 0.50 | 0% | 16% | **Coastal Sloop (`hasSloop`)** |

---

## Travel, Getting Lost, Scouting & Vessels

- **Travel Day Cost (`stepOverworldHex`)**:
  `dayCost = baseDays × weather.travelDaysMult` × modifiers:
  - Pack Mule (land): `× 0.88`
  - Attached Cart/Wagon: `× 1.12` (forest/hills) · `× 1.30` (swamp/mountain)
  - Winter (off-road land): `× 1.25`
  - Starvation (`starvationDays >= 1`): `× 1.45`
  - Accumulates in `ow.dayProgress`; each `>= 1.0` decrements by `1.0` and triggers `advanceWorldDay()` + daily ration burn.
- **Getting Lost (off-road, non-town hexes)**:
  - Starts at `TERRAIN_META[t].lostChance`.
  - Forest + living Elf/Halfling: `× 0.4` · Hills/Mountain + living Dwarf: **`0%`**
  - Autumn/Winter: `+5%` (cap 45%) · Weather: `+weather.lostChanceBonus` (cap 55%) · Rangers' Lodge standing: `-5% / -10% / -15%`.
  - On fail: party veers onto a random passable adjacent hex and cancels auto-march.
- **Sight Radius**: `max(1, (hills || mountain || Thief || Elf/Halfling ? 2 : 1) + weather.scoutRadiusMod)`.
- **Vessels**:
  - **River Skiff (`buyOverworldBoat`, 180 GP base)**: Unlocks `river` & `coast`.
  - **Coastal Sloop (`buyCoastalSloop`, 450 GP base at Specularum Harbor)**: Unlocks `deep_sea` (Sea of Dread atolls), reveals radius 3 around `(10,15)`, `+8` Merchants rep. Entering water auto-parks an attached Cart on the shore hex; returning to that hex auto-rehitches it.

---

## Rations, Starvation & Foraging

- **Daily Ration Burn & Nightly Trail Bivouac** (each full day on the overworld):
  - `rationNeed = Math.max(1, Math.ceil(livingHeroes.length / 2)) + extraWeatherRation` (`2` rations/day for a 4-hero party; `+1` during Blizzard, Heatwave in Desert, or Summer in Desert — negated for 2 days after eating Hearty Camp Stew).
  - Auto-draws shortfalls from an attached Cart's `supplies.rations` first, then party Standard Rations, then Hearty Rations.
  - **Nightly Trail Bivouac**: When a full march day completes while fed, the party pitches a light evening bivouac (`+1 HP` to living wounded heroes and `+1` spent memorized spell slot recovered per caster). Pitching a full Wilderness Camp (`overworldCamp`) resets `ow.dayProgress = 0` so camping does not double-charge daily rations on the very next hex step.
- **Escalating Starvation (`ow.starvationDays`)** — reset to `0` on eating, successful foraging, camping, or entering Town:
  - **Day 1 (Famished)**: `1d3` non-lethal HP dmg (min 1 HP), `+45%` march time, `-1 ATK`.
  - **Day 2 (Starving)**: `1d4` non-lethal HP dmg (min 1 HP), `-2 ATK`, humanoid hirelings roll morale (`2d6 > morale`) or desert permanently.
  - **Day 3+ (Critical)**: `1d6` **lethal** HP dmg (`damagePartyMember`), `-2 ATK`, `+45%` march time.
- **Foraging (`overworldForage` `[F]`)**: Unavailable on `desert`/`deep_sea` or within **3 days** of already foraging the same hex (`ow.foragedHexes`). Costs `0.5` days (consuming evening rations if crossing a full day boundary) and rolls a **B/X `1d6` foraging check** (base `2-in-6`, modified by terrain, Elf/Halfling/Woodcraft/Poacher/Rangers' Lodge standing, and Winter). Success yields `1d3 + woodcraft/Ranger` rations and clears `starvationDays`; failure yields `0` rations. Off-trail foraging also carries a **`20%` wandering ambush check** (non-town hexes).

---

## Rest vs. Camping Comparison Matrix

> **Key Invariant**: Only **Town Inn**, **Player Home**, and **Dungeon Safe Havens** restore full `maxHp`. All campfires provide **partial dice healing** so Town lodging retains strategic value.

| Method | Location | Cost / Time | HP Restored | Spells Restored | Ailments Cured | Ambush Risk |
|---|---|---|---|---|---|---|
| **Town Inn** (`restInTown`) | Any Town Tavern | 5 GP (Free at Lv 2+) · +1 Day | **FULL (`maxHp`)** (party + `houseRoster`) | Yes | Poison, Disease & all status timers | 0% |
| **Player Home** (`restAtHome`) | Owned House (`house` Lv 1+) | Free · +1 Day | **FULL (`maxHp`)** (party + `houseRoster`) | Yes | Poison, Disease & all status timers | 0% |
| **Dungeon Safe Haven** (`dungeon_safe_rest`) | Allied Dungeon Faction | Free · 0 Days | **FULL (`maxHp`)** (+2 Rations & +2 Torches) | Yes | Poison, Disease & combat timers | 0% |
| **Staging Clearing Camp** (`campAtStagingClearing`) | Dungeon Floor 0 | 1 Ration/hero · +1 Day | **Partial**: `1d4+1` (or `1d6+1` Hearty) `+1` w/ Wagon | Yes | Poison (Hearty only) | 0% |
| **Wilderness Camp** (`overworldCamp`) | Overworld Hex | Meal Rations · +1 Day | **Partial**: `1d4` Std / `1d6+1` Hearty or Ale / `1d6+2` Stew `+` Watch/Wagon | Yes | Poison (Hearty/Stew); Poison & Disease (Cleric watch) | `16%` (`6%` Scout watch), halved by Warhound & Wagon; `0%` on town hex |
| **Field Camp** (`makeFieldCamp`) | Dungeon Floor 1+ | 1 Ration/hero + 10T Light | **Partial**: `1d3` (or `1d6+1` Hearty) | **No** | None | `0%` w/ Spiked Door (or cleared floor); else `1-in-6` Warhound / `2-in-6` |
| **Town Wait** (`passTimePhase`) | Town Top Bar | Free · Next phase / Dawn | **0 HP** | **No** | None | 0% |

### Wilderness Camp Meals & Night Watch (`overworldCamp`)
- **Meals**:
  - `standard`: `need` Rations (`1d4` HP; if paid with Hearty Rations, heals `1d6+1` & cures Poison).
  - `stew`: `need` Hearty OR `2×need` Standard Rations (`1d6+2` HP, cures Poison, 2-day Blizzard/Desert ration protection).
  - `ale_feast`: `1` Campfire Ale + `need` Rations (`1d6+1` HP, `+2` Hireling Morale, `blessedDelve` for heroes).
- **Night Watch Perks**: Cleric (`+2` HP & cures Poison/Disease), Fighter/Dwarf (`+1` HP), Magic-User (scribes 1 free Lv 1 scroll if Scroll Case has room), Thief/Elf/Halfling (`6%` base ambush instead of `16%`).

---

## Overworld Encounters & Skirmishes

- **Chance**: `TERRAIN_META[t].encounterChance` (`× 0.55` on `road` with any Stables Lv 2+; `× 0.85` with living Thief).
- **Friendly (25%)**: Smuggler Skiff (water), Elven Wardens (forest, free rations + 3-hex reveal), Peddler (supplies), or Pilgrims (free `1d6+2` heal + poison cure).
- **Hostile (75%)**: Scaled `clamp(ceil(partyAvgLv / 2), 1, 3)` by terrain. Choices: **Evade** (`50%` base, `25%` caravan ambush, `+22%` Thief, `+12%` Elf/Halfling, cap `92%`), **Bribe** (`25–45 GP`, intelligent foes only), or **Fight** (generates an ephemeral `17×13` `__wilderness__` tactical skirmish floor with a loot strongbox).

---

## Points of Interest & Caravan Contracts

- **16 Overworld POIs (`OVERWORLD_POIS`)**: Includes healing shrines/oases/hot springs/elven glades (full HP + rations), watchtowers/hermit huts (3-hex reveal + dungeon discovery), standing stones (spell restore), bandit/orc camps (tactical combat + threat reduction), river ferries/wrecks, and **4 Sea of Dread Sloop Atolls** (Smuggler Atoll, Wyrm Wreck, Storm Beacon charting rows 13–15, Coral Vault).
- **Hex Surveying & Uncharted Micro-Landmarks (`[V] Survey Hex`, `src/data/overworldSurveys.ts`)**: Spend `0.5` days on any non-town hex (once per hex) to map a `2–3` hex sweep and roll a seeded terrain-appropriate micro-landmark (Ruined Watch-Cairn, Hidden Trapper's Cache, Overgrown Wayshrine, Weathered Survey Obelisk, Sunken Frontier Barrow, Monster Spoor Tier-3 Bestiary unlock, Hidden Spring `+2` Hearty Rations, Coastal Flotsam, or Ranger Trail Blazes). Scouts (Thief/Elf/Halfling/`Frontier Poacher`/`Mountain Miner`) sharply reduce empty-vista odds.
- **Cartographer's Guild Milestones (`25% / 50% / 75% / 100%` Charted)**: Claimable from the Overworld sidebar or **Field Codex `[B]` → Atlas** for escalating GP (`150` → `1,200 GP`), per-hero XP (`100` → `800 XP`), and faction reputation.
- **Personal Atlas Map Pins (`[N] Pin Hex`)**: Drop custom labeled notes with icons (`☠`, `💎`, `🗝`, `🏕`, `★`) on any Overworld hex — drawn directly on the Hexcrawl Atlas with hover labels and listed in the Overworld sidebar with one-click `March`.
- **Caravan Escort Contracts**: Offered at towns to all other 6 towns (cargo rotates every 4 days). Pays `round(55 + dist * 16)` GP, `round(40 + dist * 14)` XP/hero, `+15` Merchants & `+5` Crown rep on reaching the destination town. Triggers `1` (or `2` if `dist >= 8`) ambushes at `34%`/hex along the route.

---

## Expedition Carts, Wagons & Raid Risk

- **Mule Cart** (`150 GP`, Stables Lv 1, `8,000 cn`, `24` supply cap) → **Ironbound Wagon** (`1,500 GP` / `1,350 GP` upgrade, Stables Lv 2, `25,000 cn`, `48` supply cap, **Lockbox** + **Camp Shelter**). Summoning a parked cart at any town Stables costs `25 GP` base (`stablesSummonParkedCart`).
- **Unattended Cart Raid Risk (`tickParkedCartWatch`)**:
  - While delving underground (`depth >= 1`) in an overland dungeon with loot/gold in an attached cart:
  - **With Cart Guard (`setCartGuard`)**: Assigned hireling/warhound stays on Floor 0 (`0%` raid risk; drives cart safely back to Town on party wipe).
  - **Unguarded**: Rolls every `20` dungeon exploration turns — **`18%`** chance (Mule Cart: steals `15–30%` GP up to `600 GP`, or 1 non-quest item) vs **`5%`** chance (Ironbound Wagon: steals `5–12%` GP up to `120 GP`; lockbox blocks item theft).

---

## Living World Roamers & Treasure Maps

- **Living Roamers (`src/data/livingWorld.ts`)**: Up to 3 active movers ticked daily:
  - **`tinker_wagon`** (1 always active, 7d): Sells rare arcane scrolls (`85 GP`) + 3 Rations.
  - **`monster_bounty`** (1 always active, 10d): 5 roaming beasts (Troll, Basilisk, Owlbear, Gargoyles, Werewolves; `240–340 GP`, `+10` Rangers / `+6` Crown rep, `35%` Treasure Map drop).
  - **`raider_warband`** (day ≥ 3, 8d): Marches toward a town; interception pays bounty, cuts connected dungeon Threat `-15%`, and awards `+10` Merchants / `+8` Crown rep.
  - **`rival_party`** (6d): 3 named bands (Silver Spurs, Kelven Freebooters, Lantern-Bearers) gifting `+2` Torches, `+2` Rations, and revealing 1 undiscovered dungeon hex.
- **6 Buried Treasure Maps (`src/data/treasureMaps.ts`)**: Dropped by Dungeon Lords (`45%`), Bounty/Raider victories (`35%`), and Tavern Rumors (`30%`). Standing on the riddled hex and digging (`digTreasureCache`) yields `185–365 GP` (split 1:1 as Treasure XP) plus a named magic relic (`boots_of_silence`, `sunblade_1`, `ring_prot_1`, `frostbrand_2`, `elven_bow_1`, or `invisibility` scroll).
