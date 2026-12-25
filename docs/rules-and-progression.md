# 1981 B/X Rules, Classes, Magic & Progression

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)**

## Source of Truth

| Subsystem | Files | Key Symbols |
|---|---|---|
| Core B/X Rules | `src/engine/bxRules.ts`, `src/engine/types.ts` | `CLASS_META`, `WEAPONS`, `ARMORS`, `SPELLS`, `abilityMod`, `getClassAttackBonus`, `getSavingThrows`, `getThiefSkills`, `getTurnUndeadRequirement`, `canLevelUp`, `applyLevelUp`, `computePartyEncumbrance`, `getMasteryBonuses` |
| Progression & Gear Actions | `src/engine/gameController.ts` | `levelUpHero`, `applyLevelUpChoices`, `trainWeaponMastery`, `promoteHirelingToHero`, `scribeScroll`, `copyPackScrollToSpellbook`, `identifyPackItem`, `removeCurseInTown`, `damagePartyMember` |
| Items, Magic & Flavor | `src/data/items.ts`, `src/data/modules/classicItems.ts`, `src/data/trophyCrafting.ts`, `src/data/livingMagic.ts`, `src/data/personality.ts`, `src/data/namedAdventurers.ts` | `NAMED_ITEMS`, `BOSS_SPELLBOOK_DROPS`, `EMPORIUM_TIER_POOLS`, `TROPHY_DROP_RULES`, `TROPHY_RECIPES`, `SENTIENT_BLADES`, `NAMED_BORDERLAND_ADVENTURERS`, `rollBattleScar`, `pickBossEpithet` |

---

## The 7 B/X Hero Classes

- **Max Level**: **10** (`MAX_HERO_LEVEL = 10`; `canLevelUp` enforces `member.level < MAX_HERO_LEVEL`). Active party cap is **4 heroes** (+ up to 2 hirelings). Post-Name-Level (Lv 10) gains flat B/X HP (+2 for d8 classes, +1 for d6/d4 classes).
- **Generation (`createHero`)**: Abilities rolled `4d6DropLowest()`. Prime Requisite floored at `14` (`starterBoost=true`) or `11` (`starterBoost=false`). Racial floors: Dwarf `CON >= 9`, Elf `INT >= 9`, Halfling `DEX >= 9`. Starting HP: `max(2, rolledHp + conMod)`. Starting Weapon Mastery Points: `1`.

### Class Matrix (`CLASS_META`, Levels 1–10)

| Class | Short | HD | Prime | XP Table (Lv 2→10) | Shield | Infravision | Magic | Base MV |
|---|---|---|---|---|---|---|---|---|
| `fighter` | `FTR` | d8 | `str` | 2k / 4k / 8k / 16k / 32k / 64k / 120k / 240k / 360k | Yes | No | None | 4 (3 Plate) |
| `cleric` | `CLR` | d6 | `wis` | 1.5k / 3k / 6k / 12k / 25k / 50k / 100k / 200k / 300k | Yes | No | Divine (Circles 1–5) | 4 (3 Plate) |
| `thief` | `THF` | d4 | `dex` | 1.2k / 2.4k / 4.8k / 9.6k / 20k / 40k / 80k / 160k / 280k | No | No | None | 5 |
| `magic-user` | `M-U` | d4 | `int` | 2.5k / 5k / 10k / 20k / 40k / 80k / 150k / 300k / 450k | No | No | Arcane (Circles 1–5) | 4 |
| `dwarf` | `DWF` | d8 | `str` | 2.2k / 4.4k / 8.8k / 17k / 35k / 70k / 140k / 270k / 400k | Yes | Yes | None | 4 (3 Plate) |
| `elf` | `ELF` | d6 | `int` | 4k / 8k / 16k / 32k / 64k / 120k / 250k / 400k / 600k | Yes | Yes | Arcane (Circles 1–5) | 4 (3 Plate) |
| `halfling` | `HLF` | d6 | `dex` | 2k / 4k / 8k / 16k / 32k / 64k / 120k / 240k / 360k | Yes | No | None | 5 |

- **4th & 5th Circle Spells (Lv 7–10)**: Arcane (`ice-storm`, `dimension-door`, `cloudkill`, `cone-of-cold`) and Divine (`cure-serious-wounds`, `neutralize-poison`, `flame-strike`, `raise-dead`).
- **Delving Tools**: Outfitters also stock **Mason’s Sledgehammers** (5 GP, 35 cn — smashes Bricked-Up Walls & Sealed Barrow coverstones) and **Iron-Shod Shovels** (4 GP, 25 cn — excavates earth-Covered Barrow Mounds in half time).

### Base Attack Bonus (`getClassAttackBonus`)
- **Fighter / Dwarf / Elf**: `level` (`+1` at Lv 1 → `+6` at Lv 6)
- **Cleric / Thief / Halfling**: `max(0, level - 1)` (`+0` at Lv 1 → `+5` at Lv 6)
- **Magic-User**: `floor((level - 1) / 2)` (`+0` Lv 1–2, `+1` Lv 3–4, `+2` Lv 5–6)

### Saving Throws (`getSavingThrows` — roll `d20 >= target`)

| Class / Kind | Lv 1–3 (D/P · Wands · Para/Stone · Breath · Spells) | Lv 4–6 (D/P · Wands · Para/Stone · Breath · Spells) |
|---|---|---|
| **Dwarf / Halfling** | 8 / 9 / 10 / 13 / 12 | 6 / 7 / 8 / 10 / 10 |
| **Elf** | 12 / 13 / 13 / 15 / 15 | 10 / 11 / 11 / 13 / 12 |
| **Cleric** | 11 / 12 / 14 / 16 / 15 | 9 / 10 / 12 / 14 / 12 |
| **Magic-User** | 13 / 14 / 13 / 16 / 15 | 11 / 12 / 11 / 14 / 12 |
| **Thief** | 13 / 14 / 13 / 16 / 15 | 12 / 13 / 11 / 14 / 13 |
| **Fighter** | 12 / 13 / 14 / 15 / 16 | 10 / 11 / 12 / 13 / 14 |
| **Hireling** | 14 / 15 / 16 / 17 / 18 | 14 / 15 / 16 / 17 / 18 |

### Armor & Weapon Restrictions
- **Armor (Ascending Base AC)**: `unarmored` (AC 10, 0 cn, all), `leather` (AC 12, 150 cn, all except MU), `chain` (AC 14, 300 cn, FTR/CLR/DWF/ELF), `plate` (AC 16, 450 cn, 3 MV, FTR/CLR/DWF/ELF).
- **Weapons** (`range === 1` uses STR mod; `range > 1` uses DEX mod):
  - **Fighter**: All 19 weapons · **Elf**: All except `warhammer` · **Dwarf**: All except `staff`, `polearm`, `two_handed_sword`, `longbow`
  - **Cleric**: Blunt only (`club`, `staff`, `mace`, `silver_mace`, `warhammer`, `sling`)
  - **Magic-User**: `dagger`, `silver_dagger`, `staff`
  - **Thief**: Light/medium blades & bows (`dagger`, `club`, `hand_axe`, `spear`, `shortsword`, `longsword`, `sling`, `javelin`, `shortbow`, `light_crossbow`)
  - **Halfling**: Small/medium only (no `longsword`, `battleaxe`, `polearm`, `two_handed_sword`, `longbow`, `mace`, `warhammer`)

### Class Signatures, Thief Skills & Turn Undead
- **Halfling**: `+1` missile ATK, `+2 AC` vs `large` monsters, 5 MV, Dwarf-tier saves.
- **Elf**: Fighter/Mage hybrid, Infravision, passive secret door detection, immune to Ghoul paralysis.
- **Dwarf**: Infravision, passive stonework trap detection, best saves.
- **Thief (`getThiefSkills`)**: With `dexBonus = max(0, dexMod) * 5`, `toolsBonus = +15%` (Thieves' Tools), `pointBonus = +10%` (leading party):
  - `openLocksPct`: `min(95, 50 + (lv-1)*9 + dexBonus + toolsBonus)`
  - `findRemoveTrapsPct`: `min(95, 50 + (lv-1)*9 + dexBonus + toolsBonus + pointBonus)`
  - `stealthPct`: `min(95, 48 + (lv-1)*9 + dexBonus + (onPoint ? 5 : 0))`
  - `pickPocketsPct`: `min(95, 42 + (lv-1)*9 + dexBonus)`
  - `hearNoiseIn6`: `min(5, (lv>=5 ? 5 : lv>=2 ? 4 : 3) + (onPoint ? 1 : 0))`
  - `backstabMult`: **`×2`** (Lv 1–4) / **`×3`** (Lv 5+)
- **Cleric Turn Undead (`getTurnUndeadRequirement`)**: **Limited to 1x per combat encounter** (`combat.turnUndeadUsed`, reset at the start/end of each combat). Targets `undead` and `unholy` creatures (Tiers 1–5 by type/HD). Tier 1 Skeletons: `7+` at Lv 1, `T` (auto-turn) at Lv 2–3, `D` (auto-destroy) at Lv 4+. Tiers 2–5 by `delta = clericLv - tier`: `<= -2` Immune, `-1` → `11+`, `0` → `9+`, `+1` → `7+`, `+2` → `T`, `>= +3` → `D` (bosses cap at `T`).

---

## Ability Modifiers & Prime Requisite XP

- **`abilityMod(score)`**: `<=3: -3` · `4–5: -2` · `6–8: -1` · `9–12: 0` · `13–15: +1` · `16–17: +2` · `18+: +3`.
- **`getEffectiveStr(member)`**: Floors STR at `18` (`+3`) when equipping a trinket with `ogre_strength`.
- **`getPrimeReqXpMultiplier(member)`**: Prime Requisite `>= 16` → **`1.10×`** (+10% XP); `13–15` → **`1.05×`** (+5% XP); else `1.00×`.

---

## Level-Up Ceremony & Spell-Hunter Rules

> **Invariant**: Leveling up is strictly **Town-only**. `GameController.levelUpHero()` rejects calls outside `currentLocation.kind === 'town'`.

- **Immediate Lock-In (`applyLevelUp`)**: Runs as soon as the ceremony opens so HP rolls cannot be save-scummed:
  - `level += 1`, rolls `hpGained = max(1, rollDie(hitDie) + conMod)`, adds to `maxHp` and heals `hp = maxHp`.
  - Updates `baseAttackBonus`, `nextLevelXp`, and awards **`+1` Weapon Mastery Point**.
- **Spell Slot Progression (`getSpellSlotLevels`)**:
  - **Magic-User / Elf**: Lv1 `[1]` · Lv2 `[1,1]` · Lv3 `[1,1,2]` · Lv4 `[1,1,2,2]` · Lv5 `[1,1,2,2,3]` · Lv6 `[1,1,2,2,3,3]`
  - **Cleric**: Lv1 `[]` · Lv2 `[1]` · Lv3 `[1,1]` · Lv4 `[1,1,2]` · Lv5 `[1,1,2,2]` · Lv6 `[1,1,2,2,3]`
- **Strict B/X Spell-Hunter Rule**:
  - Arcane casters (`magic-user`, `elf`) begin with 2 Level 1 spells and **never** auto-learn higher-circle spells on level-up. New slots fill only from spells already in `member.spellbook`.
  - New arcane spells must be acquired by copying scrolls, studying captured enemy spellbooks (`BOSS_SPELLBOOK_DROPS`), researching Ancient Dungeon Libraries, transcribing at a Mage's Tower, or learning from NPCs.
  - Clerics have all `DIVINE_SPELLS` available automatically. Memorized spells can only be swapped in Town (`setMemorizedSpell`).
- **Scroll Case Capacity (`getScrollCaseCapacity`)**: Arcane casters hold **3** (Lv 1–2), **4** (Lv 3–4), or **5** (Lv 5+) scrolls.

---

## BECMI Weapon Mastery

Heroes start with `1` Mastery Point and earn `+1` per level (`trainWeaponMastery`). Weapon keys unify silver variants (`silver_dagger → dagger`, `silver_mace → mace`).

| Rank | Title | ATK Bonus | DMG Bonus | Crit Range | AC Parry |
|---|---|---|---|---|---|
| 0 | Basic | +0 | +0 | 20 | +0 |
| 1 | Skilled | +1 | +1 | 20 | +0 |
| 2 | Expert | +2 | +2 | **19–20** | +0 |
| 3 | Master | +3 | +3 | **19–20** | **+1 AC** |

---

## Hirelings & Veteran Promotion

Up to **2** living hirelings may accompany the party (hired at Tavern; `-20%` wages at Tavern Lv 2+).

| Role | HP | BAB | Weapon / Armor | Carry Cap | Torch Cap | Morale | Base Wage |
|---|---|---|---|---|---|---|---|
| `torchbearer` | 3 | +0 | Club / Unarmored | +350 cn | +4 | 7 | 10 GP |
| `porter` | 4 | +0 | Club / Unarmored | +800 cn | +4 | 7 | 15 GP |
| `warhound` | 9 | +1 | Bite (1d6) / Leather | +100 cn | +4 | 10 | 35 GP |

- **Veteran Promotion (`promoteHirelingToHero`)**: Humanoid hirelings (`torchbearer` / `porter`) surviving **`delvesSurvived >= 3`** can be promoted in Town into a Level 1 Hero of any class (`starterBoost=true`), keeping their name, scars, and epithet (`the Steadfast`), and earning the **`Promoted Retainer`** Origin (`+1` Save vs. Death & Paralysis).
- **Fellow-Retainer Panic (In-Dungeon Consequence)**: When any hireling dies in the dungeon, every other living, non-fleeing hireling in the party immediately suffers **`-1` Morale** (floor `4`) and must pass a **Morale check at `-2`** (`2d6 <= Morale + rallyBonus - 2`) or panic and flee.
- **Employer Reputation & Wergild (`employerRep`, `getEmployerReputation`, `payRetainerWergild`)**: Every slain humanoid retainer (`torchbearer` / `porter`) stains the party’s Employer Standing and records an unpaid funeral stipend (**Wergild**: `50 GP` for a Torchbearer, `60 GP` for a Porter) payable to their kin at the **Chapel** or **Graveyard**:
  - **Fair Captain** (`0` unpaid deaths and `>= 3` safe retainer delves returned): **`-15%` wages** and **`+1` starting Morale** on newly hired humanoid retainers (warhounds are unaffected).
  - **Standard Standing** (`0` unpaid deaths, `< 3` safe delves): normal wages & Morale.
  - **Grim Reputation** (`1` unpaid death): **`+30%` Hazard Pay** and **`-1` starting Morale**.
  - **Notorious Employer** (`2` unpaid deaths): **`+60%` Hazard Pay** and **`-2` starting Morale**.
  - **Blacklisted** (`3+` unpaid deaths): Tavern retainers **refuse to sign on** until Wergild is paid at the Chapel or Graveyard.
  - Townsfolk street barks dynamically react to your Employer Standing (praising a Fair Captain or calling out unpaid wergild).

---

## PC Origins, Backstories, Personal Ambitions & Living Chronicle (`src/engine/backstoryRegistry.ts`, `src/data/backstories.ts`)

PC Origins and Personal Ambitions are **campaign-provided**: the engine defines the generic `BackstoryRegistry` contract (`src/engine/backstoryRegistry.ts`), and each campaign world pack supplies its own world-specific origins, keepsakes, ambitions, starter presets, and banter via `setCampaignBackstoryRegistry()` (or `NewCampaignOptions.backstoryRegistry`). Every hero carries an **OSR Origin**, an editable **Backstory Bio**, a **"Why They Delve" Personal Ambition**, and an auto-recorded **Personal Chronicle** (preserved in the **Fallen Memorial Ledger** if they perish).

- **12 OSR Origins** (11 selectable during New Campaign setup + `Promoted Retainer` earned on hireling promotion; Tavern recruits also roll Origins & Ambitions):
  - **Grave-Digger** (`+1` Save vs. Death & Paralysis · Keepsake: `+1` Holy Water)
  - **Disgraced Militia** (`+1` Hireling Morale aura · Keepsake: `+2` Iron Spikes)
  - **Abbey Scribe** (`-25%` Spell Transcription ink & Mage's Tower learn cost · Keepsake: `+15 GP`)
  - **Rat-Catcher** (`+1` Save vs. Poison & Disease · Keepsake: `+1` Oil Flask)
  - **Frontier Poacher** (`+1` Ration on Overworld Forage · Keepsake: `+2` Iron Rations)
  - **Caravan Guard** (`-10%` camp & wilderness ambush chance · Keepsake: `+2` Torches)
  - **Dockside Smuggler** (`+10%` loot sell value · Keepsake: `+15 GP`)
  - **Debt-Ridden Noble** (`+1` Monster Reaction & Parley rolls · Keepsake: `+20 GP`)
  - **Mountain Miner** (`+1`-in-6 Search for secret doors & traps · Keepsake: `+2` Iron Spikes)
  - **Runaway Apprentice** (`+5%` XP earned from delves, idols & ambitions · Keepsake: `+1` Torch & `+10 GP`)
  - **Herb-Gatherer** (`+1 HP` healed per hero when Camping · Keepsake: `+1` Potion of Healing)
  - **Promoted Retainer** *(earned)* (`+1` Save vs. Death & Paralysis)
- **8 Personal Ambitions (`DELVE_BONDS`)**: Each hero chooses or rolls a goal (*Pay the Family Debt* 500 GP, *Fell a Dungeon Lord*, *Prove Your Mettle* 5 delves, *Lay the Restless to Peace* 6 undead, *Recover Lost Lore* 2 spells/Lv 3, *Earn a Hero's Name* Lv 3, *Pacify a Monster Lair* clear a floor, *Claim a Legend's Haul* 1,000 GP). Fulfilling an ambition awards a **one-time `+250`–`+400` XP milestone**, logs a chronicle entry, and unlocks completed Campfire/Tavern banter.
- **Editable Bio & Living Chronicle**: Players can customize or reroll any hero's backstory during **New Campaign** setup or anytime on the **Character Sheet (`[I]`)**. Key life events (origin, recruitment/promotion, battle scars, boss kills/epithets, spell transcriptions, level-ups, and fulfilled ambitions) are automatically recorded into each hero's Personal Chronicle and carried into `state.fallen` upon permanent death.

---

## Encumbrance & Cart Capacities (Authentic BECMI Scale)

- **Party Physical Capacity (`computePartyEncumbrance`)**:
  - Per Hero: **`1,600 cn`** normal capacity (`+ max(0, strMod * 100) + (ogre_strength ? 600 : 0)`), with an absolute BECMI hard lift ceiling (`hardCapCn`, `150%`) of **`2,400 cn`** per hero.
  - Per Hireling: Porter **`+2,400 cn`**, Torchbearer **`+1,200 cn`**, Warhound **`+200 cn`**.
  - Global Bonus: Master Outfitter (Lv 3 in any town) `+400 cn` ergonomic packs.
- **Auxiliary Weight Carriers (Offloaded Before Threshold Checks)**:
  - Storable weight (`Pack items + Supplies + Unbanked Gold`, excluding equipped weapons/armor/shields) fills auxiliary carriers automatically in optimal order so carried haul does **not** push the party across encumbrance thresholds:
    1. **`Floating Disc` spell**: carries up to **`5,000 cn`** at **`0 cn`** physical weight on the party.
    2. **Stables Pack Mule**: carries up to **`2,000 cn`** at **`0 cn`** physical weight on the party (plus `+2` torch cap).
    3. **Bag of Holding**: stores up to **`10,000 cn`** per bag while physically weighing `60 cn` empty → `600 cn` when full.
- **Multi-Denomination Delve Purse (`TreasureHaul`: `cp / sp / ep / gp / pp / gems / jewelry`)**:
  - **Weights & Values**: Every coin (`cp`, `sp`, `ep`, `gp`, `pp`) weighs **`1 cn`** (`100 cp = 1 GP`, `10 sp = 1 GP`, `2 ep = 1 GP`, `1 gp = 1 GP`, `1 pp = 5 GP`). **Gems** weigh **`1 cn`** each (`10–1,000 GP` each); **Jewelry** weighs **`10 cn`** each (`3d6 × 100 GP`).
  - **Density-First Looting & Smart Upgrade Swaps**: Opening chests and `2×2` BECMI Hoards automatically collects highest value-per-weight first (**Magic Items → Gems → Jewelry → PP → GP → EP → SP → CP**). If pockets are full of bulky low-density coins (`cp`/`sp`/`ep`/`gp`), Smart Swap automatically sets bulky coins back into the chest/hoard to pocket denser gems, jewelry, platinum, or magic items (nothing lost!).
  - **Denomination Drops & Skip CP/SP**: In `[I] Pack → Supplies`, drop individual coin types (`Drop CP`, `Drop SP`, `Drop EP`, `Drop CP/SP/EP`) or shed excess weight (`cp → sp → ep → gp`) onto a pickupable floor **Coin Stash**, or toggle **`Skip CP/SP`** to leave bulky copper & silver behind automatically.
  - **Smart Cart Loading & Clean Town Exchange**: Stashing haul into an Expedition Cart loads bulkiest coins first (`cp → sp → ep → gp`) so lightweight gems & platinum remain safely on heroes; returning to Town automatically exchanges all hauled coins, gems, and jewelry into single-currency **`GP` + 1:1 B/X Treasure XP**.
- **Party Load (`loadCn`)**: Equipped gear + any overflow storable weight not absorbed by auxiliary carriers + Bag of Holding physical weight (`60–600 cn`). Unbanked delve coins/gems (`getHaulWeightCn(carriedHaul)`) and town purse coins (`treasuryGp` at `1 cn/GP`) count toward load; Bank Vault gold, Expedition Cart cargo, and House Stash items weigh **`0 cn`**.
- **Encumbrance Tiers (`loadCn / capacityCn` — BECMI Bands)**:

| Tier | Per-Hero Band | Load Ratio | Move Pen. | AC Pen. | Init Pen. | Torch & Clock |
|---|---|---|---|---|---|---|
| `light` | `0–800 cn` | `<= 50%` | 0 | 0 | 0 | 1× |
| `heavy` | `801–1,600 cn` | `50%–100%` | -1 MV | 0 | 0 | 1× |
| `overloaded` | `1,601–2,400 cn` | `100%–150%` | -2 MV | -1 AC | -1 Init | **2×** (+ 2-in-6 wandering) |
| **Hard Cap** | `> 2,400 cn` | `> 150%` | — | — | — | Cannot lift more; excess stays behind in chests/hoards |

- **Expedition Carts (`CART_TIER_META`)**:
  - **Mule Cart** (`150 GP`, Stables Lv 1): `8,000 cn` cargo, `24` supply units.
  - **Ironbound Wagon** (`1,500 GP` / `1,350 GP` upgrade, Stables Lv 2): `25,000 cn` 4-horse wagon cargo, `48` supply units, storm/camp shelter (`+1` camp HP, `-50%` night ambush), ironbound lockbox (resists raids).

---

## Magic, Scrolls & Sentient Blades

### Spell Catalog (`SPELLS` in `src/engine/bxRules.ts`, Circles 1–9 · Character Cap Lv 18)
- **Arcane (37 — MU/Elf unlocks Circles 1–9 at Hero Lv 1 / 3 / 5 / 7 / 9 / 11 / 13 / 15 / 17)**:
  - *Lv 1*: `sleep`, `magic-missile`, `shield`, `light`, `charm-person`, `floating-disc`, `protection-from-evil`, `detect-magic`
  - *Lv 2*: `web`, `knock`, `mirror-image`, `invisibility`
  - *Lv 3*: `fireball`, `lightning-bolt`, `haste`, `prot-normal-missiles`, `dispel-magic`
  - *Lv 4*: `ice-storm`, `dimension-door`, `wall-of-fire`, `confusion`
  - *Lv 5*: `cloudkill`, `cone-of-cold`, `hold-monster`, `stoneskin`
  - *Lv 6*: `chain-lightning`, `disintegrate`, `death-spell`
  - *Lv 7*: `delayed-blast-fireball`, `power-word-stun`, `prismatic-spray`
  - *Lv 8*: `horrid-wilting`, `mind-blank`, `power-word-blind`
  - *Lv 9*: `meteor-swarm`, `time-stop`, `power-word-kill`
- **Divine (37 — Cleric unlocks Circles 1–9 at Hero Lv 2 / 4 / 6 / 8 / 10 / 12 / 14 / 16 / 18)**:
  - *Lv 1*: `cure-light-wounds`, `light`, `protection-from-evil`, `detect-magic`, `remove-fear`
  - *Lv 2*: `hold-person`, `bless`, `find-traps`, `silence-15`, `resist-fire`
  - *Lv 3*: `striking`, `cure-disease`, `continual-light`, `remove-curse`, `dispel-magic`, `prayer`, `cure-blindness`
  - *Lv 4*: `cure-serious-wounds`, `neutralize-poison`, `prot-evil-10`, `cure-critical-wounds`
  - *Lv 5*: `flame-strike`, `raise-dead`, `dispel-evil`, `insect-plague`
  - *Lv 6*: `heal`, `blade-barrier`, `harm`
  - *Lv 7*: `resurrection`, `holy-word`, `destruction`
  - *Lv 8*: `sunburst`, `mass-heal`, `fire-storm`
  - *Lv 9*: `miracle`, `storm-of-vengeance`, `true-resurrection`

### Scroll Casting, Scribing & Transcription
- **Strict Spell Knowledge & Circle Gating (`canHeroCastSpell`)**:
  - Magic-Users, Elves, and Clerics can **only** cast a spell—whether from a memorized slot **or** from a Scroll—if they **know the spell** (in their Spellbook / Divine Prayer list) **AND** have unlocked spell slots of that spell's circle (`Lv 2*circle - 1` for MU/Elf, `Lv 2*circle` for Cleric).
  - Higher-circle or unknown looted scrolls can still be stored in the Pack / Scroll Case and transcribed into a Spellbook once the caster reaches the required hero level.
  - Fighters, Dwarves, Halflings, Thieves, and Hirelings cannot read arcane or divine scrolls.
- **Circle-Gated Transcription & Scribing**:
  - Copying spells into a Spellbook (`copyPackScrollToSpellbook`, `copyCaseScrollToSpellbook`, `copyEnemySpellbookSpell`, `mageTowerLearnSpell`) and scribing new scroll copies (`scribeScroll`) require the caster to have unlocked slots of that spell circle (`Lv 2*circle - 1` for MU/Elf, `Lv 2*circle` for Cleric). Higher-circle looted scrolls can still be kept to cast once or saved until reaching the required hero level.
- **Copy Scroll / Enemy Spellbook (`getSpellCopyCost`)**: `50 * spellLv` GP in rare inks, or **0 GP (Free)** in any town with a built Mage's Tower (Lv 1+). Enemy grimoires (`BOSS_SPELLBOOK_DROPS`, 10 books) are non-consumptive.
- **Scribe Scroll (`scribeScroll` at Arcane Emporium Lv 1+)**: Base `100 / 75 / 60 GP × spellLv` (Emporium Lv 1/2/3), discounted by Collegium reputation. Magic-Users on overworld night watch can also scribe 1 free Lv 1 scroll.
- **Mage's Tower Archive (`mageTowerLearnSpell` / `mageTowerBuyScroll`)**: Tower Lv 1 unlocks Circle 1, Lv 2 unlocks Circle 2, and Lv 3 Grand Academy unlocks Circles 3–9 (`60–2,200 GP` learn; `35–1,500 GP` scroll).

### Sentient / Intelligent Swords (`src/data/livingMagic.ts`)
Three Ego blades stocked in Tier 3 Arcane Emporiums that whisper on crits and secret door detections:
1. **`Dawnkeeper +2`** (Longsword, `silvered`, Ego 9 · Lawful, 5,200 GP)
2. **`Whisperfang +2`** (Shortsword, `silent_step`, Ego 8 · Neutral, 4,800 GP)
3. **`Wyrmsong +2`** (Longsword, `dragon_bane`, Ego 10 · Chaotic, 5,800 GP)

---

## Equipment, Traits, Curses & Shield Splintering

- **6 Equipment Slots**: `weapon`, `backup` (swappable via `[Q]`), `armor`, `shield`, `ring`, `trinket` (Boots/Lantern/Wand/Cloak — separate from Ring). Hirelings cannot equip magic items.
- **26 Item Traits (`ItemTrait`)**: Includes weapon banes (`silvered`, `pit_bane`, `dragon_bane`, `undead_bane`, `life_drain`, `snake_coil`, `rock_sword`), defensive/utility traits (`venomward`, `silent_step`, `revealing`, `divination_wand`, `prot_good`, `silver_honor`, `fire_ward`, `ogre_strength`, `glowing_light`, `animal_control`, `spell_storing`), charged relics (`paralyze_wand`, `healing_staff`, `enemy_detect`, `fire_gland`, `rahasia_ward`), and treasure/cursed traits (`heavy_idol` sells 100% GP + 1:1 Treasure XP; `fake_magic`; `devouring`).
- **Unidentified & Cursed Gear**:
  - Unidentified relics sell capped at `min(50, floor(valueGp * 0.5))`. Identify via Chapel Sage (`25/15/10 GP` by Temple Lv, halved at Mage Tower Lv 2+), `Detect Magic`, or risky equipping.
  - Cursed weapons lock in hand (`weaponCursed`) and backfire `-2 HP` on a natural `1`. Cleared via `Remove Curse` spell or Chapel service (`150 GP` Lv 1 / `100 GP` Lv 2+).
- **Shields Shall Be Splintered (`damagePartyMember`)**: When a lethal blow (`hp - dmg <= 0`) hits a hero with a raised shield (no 2H weapon, no off-hand torch), the blow is **completely canceled**: mundane shields shatter (`hasShield = false`); magic shields discharge `-1` bonus (re-temperable at Blacksmith Lv 2+).

---

## Trophy Crafting, Scars & Named Adventurers

- **Monster Trophy Crafting (`src/data/trophyCrafting.ts`)**: 6 harvestable monster trophies (`trophy_venom_gland`, `trophy_troll_blood`, `trophy_basilisk_eye`, `trophy_dragon_scale`, `trophy_gargoyle_horn`, `trophy_wight_essence`) dropped on non-subdue kills (35%–100%) fuel **4 Apothecary elixirs** (40–70 GP) and **5 Blacksmith weapons/armor** (95–380 GP, up to `+2` Wyrmscale Plate/Shield).
- **Battle Scars & Boss Epithets (`src/data/personality.ts`)**: Surviving a `>= 4` dmg blow at `1–2 HP` gives a `45%` chance for a themed permanent scar (max 3). Boss kills award vanguard heroes epithets (e.g., `the Dragonslayer`, `Bane of Zargon`, `Barrow-Breaker`).
- **Named Borderland Adventurers (`src/data/namedAdventurers.ts`)**: 8 hand-crafted tavern recruits with custom bios/scars (Torin Ironbeard, Vespera Vance, Brother Corvus, Sylvaria Windbow, Mordecai Ash, Bramwell Oakfoot, Ser Helena Thorne, Rurik Wolfhelm) appear in town taverns (1 slot at Lv 1, 2 at Lv 2+).
