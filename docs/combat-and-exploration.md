# Dungeon Exploration, Tactical Combat & Ecology

> Back to **[Systems Hub](README.md)** · **[Project README](../README.md)**

## Source of Truth

| Subsystem | Files | Key Symbols |
|---|---|---|
| Floor Generation | `src/engine/dungeonGen.ts`, `src/data/blueprints.ts` | `generateDungeonFloor`, `generateExteriorClearingFloor`, `compileBlueprintFloor` |
| Visibility & Biomes | `src/engine/fov.ts`, `src/data/biomes.ts` | `computeVisibility`, `hasLineOfSight`, `isOpaqueTile`, `isWalkableTile`, `BIOMES`, `getFloorEnvironment` |
| Exploration & Combat | `src/engine/gameController.ts` | `moveInput`, `advanceExplorationTurn`, `searchArea`, `disarmAdjacentTrap`, `toggleThiefStealth`, `makeFieldCamp`, `campAtStagingClearing`, `startCombatRound`, `performWeaponAttack`, `damageMonster`, `damagePartyMember`, `checkMonsterMorale` |
| Bosses, Ecology & Lore | `src/data/bosses.ts`, `src/data/modules/classicBosses.ts`, `src/data/dungeonEcology.ts`, `src/data/wanderingTables.ts`, `src/data/roomNarrations.ts` | `NAMED_BOSSES`, `spawnNamedBoss`, `runDungeonEcologyOnEntry`, `rollInitialWanderingPool`, `getRoomNarration` |

---

## Floor Generation & Staging Clearings

### Procedural Dungeon Floors (`generateDungeonFloor`)
- **Layout**: `34×24` seeded grid (`hashSeed(dungeonSeed, "floor:${depth}")`) targeting `7` rooms (D1) or `8` rooms (D2+) joined by L-corridors plus 1–2 loops for Jaquaysed navigation.
- **Guaranteed Structure**:
  - Chokepoint doorways (`72%` `door_closed`), 1 upgraded to `door_secret`, 1 to `door_locked` with a BFS-verified reachable `key_cache`, and 1 verified redundant loop door converted to `gate_closed` (iron portcullis) linked to a `lever`.
  - `stairsUp` in Room 0, `stairsDown` in the last (Vault/Boss) room if `depth < maxDepth`, braziers, `2–3` corridor traps (`pit`, `gas_vent`, `poison_needle`), `1–2` volatile `oil_barrel`s, 1 `shrine`, 1 `note` with directional clue, and locked/trapped chests.

### Floor 0 Exterior Staging Clearings (`generateExteriorClearingFloor`)
- Overland dungeons (`DUNGEON_HEXES[dungeonId]`) open onto a handcrafted `15×11` sunlit Floor 0 clearing (`depth: 0`, `isExteriorClearing: true`, `openSky: true`, `explored: true`, zero monsters/traps/torch burn).
- Features north dungeon entrance (`stairsDown` at `7,1`), south overworld exit (`stairsUp` at `7,9`), and an eastern hitching post (`cartPad` at `10,5`) for managing attached Expedition Carts.
- Climbing Floor 1 stairs up in an overland dungeon exits to Floor 0 (`emergeToStagingClearing`) rather than teleporting to Town.
- Supports `campAtStagingClearing()` (`1d4+1` HP or `1d6+1` with Hearty Rations, `+1` with Wagon shelter, restores memorized spells, +1 Day, 0% ambush).

---

## FOV, Dynamic Light & Infravision

- **Line of Sight (`src/engine/fov.ts`)**: Bresenham raycast blocked by `isOpaqueTile` (`void`, `wall`, `rubble_wall`, closed/locked/false/secret/spiked doors). Iron portcullises (`gate_closed`) are **transparent**.
- **Sunlit Floors (`isFloorSunlit`)**: Wilderness skirmishes and `openSky` floors during Dawn/Day/Dusk burn **0 torch turns** (sight radius `8.2` Dawn/Day, `7.0` Dusk).
- **Underground Torchlight**:
  - Lit radius: `6.2` with a Torchbearer hireling, `4.8` without (`+ env.lightRadiusMod`, floored at `3.2`). Braziers add local `3.6`-tile glow.
  - Fuel: `60` turns/torch; `Light` spell grants `60` turns; `Continual Light` grants `999` turns. Shallow water has a `1-in-5` douse chance; Pit Traps have a `1-in-3` douse chance (prevented by Bakery Waterproof Pitch).
- **Off-Hand Torch Invariant**: Without a Torchbearer, active `Light` spell, or `glowing_light`/`revealing` item, one living hero holds the torch—**disabling their shield** (0 shield AC, no splintering) and imposing **`-2 ATK`** on 2H weapons.
- **Pitch Darkness (`torchTurnsLeft <= 0 && lightSpellTurns <= 0`)**:
  - Sight shrinks to `2.2` tiles for Dwarves/Elves (**1981 B/X Thermal Infravision** renders warm living creatures in crimson/amber against cold blue stone) and `1.15` for others.
  - Penalties: **`-4 ATK`, `-2 AC`, `-2 Initiative`**, ranged attacks & `[F]` Search disabled.

---

## Biomes & Per-Floor Environments

14 biome themes in `src/data/biomes.ts` + 42 blueprint-specific overrides (`BLUEPRINT_ENVIRONMENT`), resolved via `getFloorEnvironment(floor, dungeonTheme)`:
- **`defaultOpenSky`**: Sunlit outdoors/courtyards (0 torch burn during daytime).
- **`lightRadiusMod: -1`**: Abyssal/eldritch sanctums (`pit` and deep boss vaults).
- **`echoNoise: true`**: Cavern acoustics (`cavern`, `quasqueton`, `caves_of_chaos`, `horror_hill`).
- **`harshSun: true`**: `lost_city` and B8 Barrens — costs **`+1` extra water ration** on Field Camp in Summer.

---

## Exploration Loop, Doors, Traps, Stealth & Parley

### Exploration Turn Sequence (`advanceExplorationTurn`)
Skipped on Floor 0 clearings. Step multiplier `turnStep = enc.torchMult` (`1`, or **`2` when Overloaded**):
1. `tickParkedCartWatch(floor)` — checks unattended overland cart raid risk every 20 turns.
2. Burns `turnStep` off `lightSpellTurns` / `torchTurnsLeft`.
3. Increments `floor.turnClock += turnStep`; ticks Poison (`1 dmg` / 6 ticks) & Disease (`1 dmg` / 14 ticks).
4. **Wandering Check**: Every `turnClock >= 15`, rolls `1d6` — spawns patrol on **`1`** (or **`1–2`** when Overloaded).
5. Plate Armor clank (`1-in-12` → noise radius `5` unless `silent_step`).
6. `tickDungeonEcology(floor)`.

### Doors, Locks, Chests & Fieldcraft
- **Lock & Chest Action Card (`buildLockInteractionInfo` / `resolveLockAction`)**: Bumping a `door_locked` or a locked / detected-trapped chest opens a compact choice card (`[1]`–`[6]` / `[Esc]`) displaying live odds, active warnings (jammed lock, armed trap, missing Thieves' Tools), and exact consequences for every available method:
  - **Use Key**: `100%` silent unlock, zero loot damage — strictly scoped by key origin (`getMatchingKeyForLock`): procedural/blueprint floor keys (e.g., `Rusted Iron Key`) fit **locked iron doors on that specific floor only**, dungeon NPC keys fit doors in their own dungeon, and only Master Keys also unlock dungeon chests.
  - **Cast `Knock`** (memorized or scroll): `100%` silent magical unlock — opens even **jammed** locks with zero loot damage.
  - **Pick Lock (Thief, 1 silent attempt per lock)**: Rolls `1d100` vs `openLocksPct` with **zero noise** (`+15 XP` on success). Three outcomes:
    1. `roll <= pct`: Clean silent unlock.
    2. `pct < roll < 95`: **Jams the lock** (`floor.jammedDoors` / `chest.jammed = true`) — cannot be picked again (must use Key, `Knock`, or Pry/Smash).
    3. `roll >= 95` (Catastrophic Fail): **Jams the lock AND snaps `hasThievesTools`** (silent; Thief drops `-15%` until buying a replacement kit at a Town Outfitter).
  - **Pry with Crowbar vs. Bash/Smash Open (Any Party)**: Strongest hero rolls `1d20 + strMod + (crowbar ? 4 : 0) >= 13`.
    - **Crowbar Pry**: Radius `6` noise (`emitDungeonNoise` with patrol mobilization), `+3` `turnClock`, `1-in-6` wandering patrol risk. On chests, **`20%`** chance to ruin each fragile item (`potion`, `scroll`, `wand`, bonus oil); Quest Relics, keys, and magic gear (`weapon`, `armor`, `shield`, `ring`, `trinket`) are **never destroyed**.
    - **Brute Bash/Smash**: Radius `9` loud crash (alerts nearby rooms & draws up to 4 patrols via `patrolTarget`), `+5` `turnClock`, `1-in-6` wandering patrol check. On chests, **`50%`** fragile item ruin chance and **`15%`** gold scatter loss (Quest Relics & magic gear remain safe).
    - **Armed Chest Traps**: Picking, opening, or smashing a chest with an armed trap detonates it immediately; smashing imposes **`-2` Save** on the smasher.
- **Listen & Crack-Door Peek `[L]`**: Scans monsters `<= 6.5` tiles beyond an adjacent closed/locked door or portcullis (`6-in-6` at portcullis; Thief `hearNoiseIn6`; Elf/Dwarf/Halfling `3-in-6`; others `2-in-6`). On success, cracks the door open a sliver to **peek `5.5` tiles into the chamber** (revealing layout, traps, chests, and sleeping/off-duty guards with their detection rings *without* triggering combat; clears on next move).
- **Close Door `[O]`**: Shuts adjacent empty open door to block LOS / prep spikes.
- **Spike Door `[K]`**: Consumes 1 Iron Spike → `door_spiked` (grants **0% ambush risk** for Field Camp within 4 tiles).
- **10-Foot Pole `[P]`**: If standing adjacent to a detected armed floor trap, safely springs it from 1 tile away (`0` damage, noise radius `6` with patrol mobilization); otherwise probes flagstones ahead to auto-detect floor traps within Manhattan `<= 3` with LOS.
- **Search `[F]`**: Requires light & clear **Line of Sight** (cannot discover traps or secrets behind closed doors/walls in rooms you aren't in). Traps radius `4–5` (`96%` Thief on point / `86%` Thief / `78%` Dwarf / `45%` other); Secret doors radius `3` (`90%` Thief on point / `88%` Elf / `76%` Thief / `40%` other); Weakened Cracked Masonry (`wall_cracked`) radius `3` (`92%` Dwarf / `78%` Thief / `52%` other, plus `+17%` for `Mountain Miner`).
- **Passive Senses**: All passive senses require unobstructed **Line of Sight**. Thieves spot traps/secrets passively (`<= 2` tiles), Elves spot secrets (`50%`), Dwarves spot floor traps (`55%`) and **Cracked Masonry (`78%` within 3 tiles, shared by `Mountain Miner` Origin)**, and `revealing`/`divination_wand` items auto-expose traps, secrets, and cracked walls within `3` tiles.
- **Disarm `[R]` (1 attempt per trap)**: Adjacent living Thief rolls `1d100` vs `findRemoveTrapsPct`: `<= chance` disarms cleanly (`+25–35 XP`, `+15 GP` salvage), `chance < roll <= chance + 15` **jams the trap armed** (`disarmFailed` / `trapDisarmFailed = true` — no retry; use `[P] 10' Pole` on floor traps or brace for detonation on chests), and `> chance + 15` springs the trap immediately.
- **Pushable & Pullable Dungeon Props + Blast-Breaching**: Bumping (WASD/Arrows) a **Volatile Oil Cask** (`oil_barrel`) or **Iron Coal Brazier** (`floor.braziers`) pushes/rolls it `1` tile forward if unobstructed (both in exploration and in combat for `1 MV`). Holding **`Shift` + moving away** (or clicking the **Pull** button on the Dungeon Action Bar) drags an adjacent Oil Cask or Brazier behind you out of any corner or recess (`1 MV` in combat, undoable via `[Z]`). Pushing/pulling an Oil Cask into active flames detonates it; moving a Brazier shifts its dynamic light source and ignites spiderwebs. Detonating an Oil Cask (`detonateOilBarrel`) blows any adjacent wooden/locked/spiked doors (`door_closed`, `door_locked`, `door_spiked`, `door_open`) clean off their hinges into open `floor`, shatters `door_false` to `wall`, and blasts open `rubble_wall` / `wall_cracked`.
- **Pre-Combat Spellcasting**: Arcane & Cleric spells (both buffs like `Shield` / `Protection from Evil` / `Bless` / `Invisibility` / `Haste` / `Striking` and offensive openers like `Sleep` / `Magic Missile` / `Web` / `Fireball` / `Lightning Bolt` / `Hold Person` / `Charm Person`) can be cast out of combat from the Dungeon Action Bar or the Character Sheet `Spells` tab — offensive spells enter targeted aim mode (`exploreSpellAim`, measuring range `<= 7` & LOS from either the caster or party leader so back-row Wizards can open fights over the vanguard's shoulder).

### Interactive Dungeon Architecture & Multi-Step Secret Vaults
- **Hidden Cracked Masonry (`wall_cracked` → `rubble_wall` → `floor`)**: Procedural floors carve a hidden `3×2` secret alcove sealed by weakened brickwork. Once spotted (by Dwarf Stonecunning, `Mountain Miner`, Revealing relic, or `[F] Search`), bumping the exposed `rubble_wall` breaches it — **Iron Crowbar** opens cleanly (radius `5` noise, `+2T`), while bare-hands/weapon bashing rolls `1d6 + STR mod >= 4` (radius `8` loud crash mobilizing patrols, `+4T`), awarding **`+35 Delve XP`**.
- **Clue-Linked Sealed Reliquary Vaults (`vault_seal`)**: Procedural floors with 4+ rooms carve a barred treasure alcove linked to **2 Runic Plinths** in separate rooms plus a **Carved Vault Relief (`note`)** giving compass clues to both seals. Activating both seals opens the vault portcullis with **`+50 Delve XP`** and records the feat in the Field Codex.
- **Unlockable Vertical Rope-Shafts (`shortcut_shaft`)**: On Depth 2+ floors, unbolting a floor's iron service grate awards **`+35 Delve XP`** and permanently unlocks `dungeon.unlockedShortcutDepths` — adding a **`⛓ Rappel → Fl N`** fast-descent button on Floor 0 (Staging Clearing) and Floor 1 (`-5T` torchlight, bypassing already-cleared upper floors).
- **12 Classic 1981 B/X Non-Combat Dungeon Oddities (`src/data/dungeonOddities.ts`)**: Procedural floors seed 2–3 biome-matched interactive oddities (`dungeonGen.ts`), and handcrafted/existing floors receive 1–2 via `runDungeonEcologyOnEntry()`. Includes **Shimmering Alchemical Pools**, **Whispering Stone Visages**, **Sealed Reliquary Sarcophagi**, **Echoing Underground Wells**, **Tarnished Clairvoyant Mirrors**, **Abandoned Alchemist Workbenches**, **Fallen Delver Camps**, **Moth-Eaten Tapestries**, **Bronze Incense Braziers**, **Iron Ventilation Grates**, **Brass Wayfinder Orreries**, and **Luminous Mushroom Grottos**. Each rolls a hidden variant (`0` benign, `1` quirky/mixed, `2` hazardous) that can be safely tested first using OSR tools/spells (`10' Pole`, `Detect Magic`, dropping a spare `Torch`) before committing — rewarding class, origin, and gear synergy with Delve XP, floor mapping, Bestiary Tier 3 unlocks, supplies, relics, and Field Codex entries.

### Expedition Field Codex & Bestiary (`[B]`)
- **Bestiary Progression (`codex.bestiary`)**: Every creature kind progresses organically through 3 tiers:
  - **Tier 1 (★☆☆ Sighted)**: Recorded automatically on LOS contact (sprite, faction, approximate HD, first-seen day/location).
  - **Tier 2 (★★☆ Studied)**: Unlocked on first kill or parley (reveals exact HD, AC, Attack/Damage, Morale, and XP).
  - **Tier 3 (★★★ Mastered)**: Unlocked at 3 kills (or 1 kill for Bosses / 5+ HD foes), upon triggering a resistance/weakness in combat (e.g., `resistMundane`, `bluntVulnerable`, `weakFire`, regeneration), by studying an **Ancient Dungeon Library** (works for non-arcane parties too!), or via **Town Scholar Research (`30 GP`)** inside the Codex. Awards **`+25 Delve XP`** per newly mastered species and displays full tactical tags & advice.
- **Field Notes & Exploration Atlas**: Automatically archives every read dungeon clue/note, vault relief, library study, shrine, and visited overworld landmark, plus live Overworld Cartography `%`, discovered biomes & rules, and Dungeon Architecture feats.

### Stealth / Party Creep `[X]`, Distractions `[G]`/`[Y]`, Pick Pocket `[V]` & 2d6 Reaction Parley
- **Solo Scouting (`🗡 Scout Solo` / `soloScoutId`) & Hard 150% Carry Cap**: Any living hero can detach out of combat (`🗡 Scout` on their portrait card or `🗡 Scout Solo` on the action bar, defaulting to your Thief) while the rest of the party holds position with the party torch (`HOLD`). While scouting solo, detection evaluates **only the scout's own** armor, stealth, invisibility, and local light (braziers / torchlight), and humans/halflings without a light source rely on strict `1.15`-tile tactile darkness (feeling adjacent walls, chests, and hoards by touch; Dwarves & Elves use `2.2`-tile Infravision). Bumping a waiting ally or clicking `🔗 Regroup` reunites the band. Both solo scouts and full parties obey a **150% Hard Carry Cap (`hardCapCn`)** when looting chests and `2×2` Treasure Hoards (plus `10,000 cn` storage per Bag of Holding, weighing `60 cn` empty → `600 cn` full): magic items are pocketed first (with **Smart Coin-for-Item Swap** automatically trading loose GP back into the chest/hoard if pockets are full of coins so valuable magic items can always be taken!), leftover gold/items stay safely behind, and **`💰 Stash Coins`** (Action Bar / `[I] Pack → Supplies`) sets carried coins down on the current dungeon tile as a pickupable floor **Coin Stash** (nothing lost).
- **Party Creep & Thief Stealth `[X]`**: Any party can toggle **Party-Wide Stealth** out of combat — turning **every living party member translucent**, halving passive Plate Armor clank checks (`1-in-24`), and drawing **LOS-clipped enemy sight outlines** (solid crimson for instant-spot tiles, dashed amber for the outer `? SUS` warning rim, cyan for `ZzZ` sleepers, warm amber for `FEED` baited foes) that stop cleanly at walls and closed doors. If a living Thief is present, `[X]` also rolls `1d100 <= stealthPct` for deep Thief shadow-meld (extra `-1.8` sight shrink for the whole band, Pick Pocket, and opening Backstab). In combat, `[X]` remains Thief Hide in Shadows (`+4 ATK`, `×2`/`×3` dmg).
- **Dynamic Detection, Torchlight, Keen Senses, `Invisibility` & Darkness**: Detection radius (`getMonsterDetectionRadius`) scales dynamically with Thief stealth (`-1.8`), Thief/Halfling/Elf on point (`-0.8`), `silent_step` relics (`-1.0`), pitch darkness / **Dim Torch** (`-1.3`, ideal for Dwarf/Elf Infravision parties), **open underground torchlight** (`+0.9`, or `+1.3` with a bright Torchbearer / glowing weapon), **Keen Senses** (`keenSenses: true` on Dragons: `+1.4` sneaking / `3.8` base vs Invisible for smell & hearing), Plate (`+1.4`) / Chain (`+0.5`), and Overload (`+1.2`). Even while **Invisible**, clanking Plate (`+1.4`), Chain (`+0.5`), Overload (`+1.0`), and lit underground torches (`+1.6` / `+2.0`) still widen the ring unless mitigated by **Dim Torch** and `silent_step` (`-0.8`) + Thief Shadow-Meld (`-0.5`). Brushing the outer rim (`detectRange .. detectRange + 1.35`) triggers a **two-stage `? SUS` Suspicious warning** for 2 turns instead of instant combat so you can duck back, shut a door, or toss a distraction.
- **Natural Sleeping & Off-Duty Guards**: On floor entry (`runDungeonEcologyOnEntry`), up to 2–4 non-boss, non-undead room groups may start **Slumbering (`ZzZ`, `1.45`-tile detection)** or **Distracted / Off-Duty (`IDLE`, `-1.6` detection)**—discoverable via `[L]` Listen/Peek. Loud noise (`radius >= 7`) or adjacent bumping wakes natural sleepers.
- **Toss Stone `[G]` & Ration Bait `[Y]`**:
  - **Toss Stone `[G]` (Free, range `6`)**: Clatters a pebble on any visible walkable tile, luring up to 3 nearby unaware non-boss foes within `7.2` tiles toward the target tile (can pull guards off chests/chokepoints, into rival factions, or straight onto spotted floor traps!).
  - **Toss Ration Bait `[Y]` (1 Ration, range `5`)**: Drops a ration parcel lasting 8 turns that lures up to 3 nearby beasts or hungry humanoids within `7.2` tiles; upon arrival they enter `FEED` state for 6 turns (`1.45`-tile detection).
- **Ghosting / Shadow Heist Rewards**: Plundering a chest within `7.5` tiles (or same room) of unaware/sleeping/baited hostiles without raising the alarm awards **`+30 Delve XP` & `+1 Delve Streak`** (`GHOSTED!`). Descending stairs while bypassing `>= 2` living hostiles awards **`+40 Delve XP` & `+1 Delve Streak`** (`SHADOW DELVER!`), tracked in the Field Codex.
- **Pick Pocket `[V]`**: While Stealthed or near Truce/Surrendered living humanoids (`<= 2` tiles), roll `pickPocketsPct` for `15–85 GP`, `+25 XP`, and a chance at a Heal Potion or Oil Flask; failure alerts nearby same-faction foes.
- **2d6 Parley**: First contact with intelligent non-boss factions rolls `2d6 + leader CHA mod`: `<= 5` Hostile, `6–8` Wary, `9+` Friendly (`-50%` bribe, `+2` negotiate). Options: Bribe, Offer Rations, Negotiate (`8+` Truce + floor hint), Incite vs rival faction (`20 GP`), Pick Pocket, or Attack. Disguises & `animal_control` rings auto-set Truce.

### In-Dungeon Field Camp `[C]` (`makeFieldCamp`)
- Costs `1` Ration (or Hearty Ration) per living hero + `10` torch turns (`0` if sunlit).
- **Ambush**: `0%` if a nearby door is spiked (or floor is 100% cleared); otherwise `1-in-6` with Warhound or `2-in-6` without (ambush bandages `+1 HP` before combat).
- **Healing**: **`1d3` HP** each (standard) or **`1d6 + 1` HP** each (Hearty Rations). Preserves `delveStreak` (does not restore memorized spells).

---

## Tactical Grid Combat

### Initiative & Turn Flow (`startCombatRound`)
- Underground rounds burn `1` turn of torchlight.
- **Side Initiative**: Party `clamp(1..6, 1d6 + thiefOnPointR1 + silentStepR1 - enc.initPenalty - darkPenalty(2))` vs Monsters `1d6`. Ties go to **Party**.
- **Act-and-Move**: Acting ends movement for all classes **except Thieves** (who may strike and reposition with leftover MV).
- **Outnumbered**: If `engaged >= livingParty + 2`, enemies gain **`+1 ATK` & `+2 Morale`**.
- **Combat Movement & Ally Swapping**: Arrow keys / WASD move `1` tile (`1 MV`). Bumping an immediately adjacent party ally or Truce/Surrendered unit strictly **swaps places with that single adjacent unit** (`1 MV`, no multi-character leapfrogging). Bumping an adjacent Oil Cask or Iron Brazier rolls/slides it `1` tile forward (`1 MV`).
- **Undo `[Z]`**: `combatUndoStack` tracks both combat **movement steps** (click-to-move, arrow steps, adjacent ally swaps, and prop pushes) and prematurely ended/guarded turns in reverse chronological order during the current party phase. Irreversible actions (attacking, casting, opening doors/chests, triggering traps, or igniting explosions) clear pending move-undo entries; ending the final hero's turn with unused actions asks for confirmation.

### Attack, AC, Damage & Tactical Maneuvers
- **Hit Check**: `d20 + bonus >= target.ac` (Nat `1` misses; Nat `20`, Mastery Rank 2+ `19–20`, Asleep, or Held auto-hit).
- **Key Tactical Modifiers**:
  - **Rear Attack**: `+2 ATK` · **Flanking**: `+1 ATK` per extra adjacent living ally
  - **Charge `[H]`**: Straight line `>= 2` tiles → `+2 ATK`, `+2 DMG`, `-2 AC` until next round
  - **Backstab (Thief)**: Adjacent melee while Stealthed/Invisible/Rear/Flanking → `+4 ATK` (stealthed) or `+2 ATK`, **`×2` (Lv 1–4) / `×3` (Lv 5+)** damage
  - **Cleave**: Sharp melee kills (`range <= 2`) carry overflow damage (`dmg - targetHpBefore`) into adjacent foes beaten by the same attack roll, chaining until depleted
  - **Guard `[4]`**: `+2 AC` until next round
  - **Taunt `[T]`** (Fighter/Elf/Dwarf): `+2 AC` and forces enemies within `4.5` tiles + LOS to target the hero for 2 rounds (Bosses/Undead save)
  - **Subdue Mode `[U]`**: Non-lethal melee toggle (`range <= 1`) that captures living foes alive (`captured = true`) — required for `charmedInnocent` NPCs (B7/B9) to avoid XP penalties
  - **Contested B/X Retreat `[R]`**: Opens the **Retreat Briefing** modal showing live escape odds (`75%` Light / `55%` Heavy / `35%` Overloaded, `-10%` per adjacent foe up to `-40%`, `-15%` Boss/Elite, `-10%` Outnumbered, `+15%` Thief/Halfling on point or Stealthed hero; clamped `15%–90%`, or `100%` if all engaged foes are asleep/held/fleeing). Adjacent conscious foes always swing `+2 ATK` parting blows that **ignore Shield AC & Shield Splintering**. **Failure** forfeits the rest of the round (enemies act immediately). **Success** drops distraction loot (`20%` / `30%` Overloaded `carriedGp` vs intelligent foes, or `1d3` / `1d4` Rations vs beasts/others), burns `10T` underground torchlight, breaks `delveStreak`, drops non-hound hireling morale `-1`, advances `turnClock +5`, and falls back `~6–8` tiles along the explored route toward `stairsUp` (surviving foes remain **alert**). Standing directly on `stairsUp` still allows **Fighting Stair Retreat `[E]`**.
- **Throw Oil / Holy Water**: `d20 + dexMod >= 10` → `1d8` primary + `1d4` orthogonal splash. Oil doubles vs `weakFire`, halts regeneration for 2r, leaves a 3-round fire tile, and chain-detonates Oil Casks & Webs.

---

## Monster AI, Morale & Bosses

- **Huge `2×2` (4-Square) Monsters (`size: 2`)**: Truly colossal creatures (Red/Green/Black Dragons, Zargon, the Devil-Toad, Ular-Taman the Titan, and the Animated King Statue) occupy a full **`2×2` (4-tile)** grid footprint anchored at `(x, y)` through `(x+1, y+1)` (`getMonsterSize`, `getMonsterCells`, `monsterOccupies`, `fitMonsterFootprint` in `src/engine/bxRules.ts`). Melee adjacency, flanking, rear attacks, ranged distances, AoE/line spells (hit once if any occupied square overlaps), hover tooltips, minimap markers, and AI pathfinding all evaluate the full 4-square footprint; `fitMonsterFootprint` ensures 2×2 spawns never clip into walls (gracefully clamping to `1×1` in 1-tile corridors). Normal Large creatures (Ogres, Trolls, Minotaurs, etc.) remain `1×1` so they navigate standard dungeon doorways.
- **AI Archetypes**: `mindless` (nearest target), `skirmisher` (`range >= 3`, kites away when adjacent and targets casters/wounded), `tactician` (bosses/humanoids/goblinoids — evaluates flanks & rear tiles).
- **Morale Checks (`2d6 > effectiveMorale`, skipped for undead/asleep/`morale >= 12`)**: Triggered on (1) first monster slain, (2) half remaining, (3) `<= 25%` HP, (4) leader/boss death within `8.5` tiles (`-2` penalty), and (5) surrounded by `>= 2` heroes (intelligent non-bosses auto-surrender at `<= 35%` HP). Hirelings check morale when a hero falls.
- **127 Named Bosses (`src/data/bosses.ts`, `src/data/modules/classicBosses.ts`)**:
  - **20 Dungeon Lords** (`boss: true`): Pacify the dungeon (`bossDefeated = true`), grant `+2 delveStreak`, slash regional Threat, and trigger a 5-day `-15%` local Town Festival.
  - **Special Boss Traits**: `resistMundane` (`half` / `immune`, bypassed by Silvered/Magic/`Striking`/`pit_bane`), `bluntVulnerable`, `magicImmune`, `fireImmune`, `crownKnockout` (B8), `charmedInnocent`, `spawnOnDeath`, regeneration (`fireSuppressedRounds`), breath weapons, gazes, wails, and curses.

---

## Death's Door vs. B/X Permadeath

Toggled via `state.world.forgivingMode`:
- **Classic 1981 B/X (OFF)**: `0 HP` is permanent death (after checking Shield Splintering). Fallen heroes enter `state.fallen` and their gear is recovered into `state.pack`.
- **Learning Mode / Death's Door (ON)**: Downed heroes fall `unconscious` (`alive = false, unconscious = true`) if at least one hero still stands, reviving at `1 HP` upon returning to Town (or full HP on Inn/Home rest). A full party wipe converts unconscious heroes to permanent deaths.

---

## Delve Streak Momentum

Push-your-luck multiplier (`getDelveMomentum`) accumulated during a delve and paid out on returning to Town:

| Streak | Tier | XP & Gold Mult | Bonus Chest Item Chance |
|---|---|---|---|
| 0–1 | 1 | `1.00×` | +0% |
| 2–3 | 2 | `1.15×` | +12% |
| 4–5 | 3 | `1.30×` | +25% |
| 6+ | 4 | `1.50×` | +40% (25% rare) |

Gained via: Combat win (`+1`), Chest (`+1`), Portal (`+1`), Deeper floor descent (`+2`), Dungeon Lord kill (`+2`). Preserved by Field Camp; reset on Town return.

---

## Living Ecology, Wandering Reserves & Room Narrations

- **On Floor Entry (`runDungeonEcologyOnEntry`)**:
  1. Seeds 1 environmental chalk/delver note hinting at actual floor secrets/traps/boss/factions, plus **1–2 classic B/X Dungeon Oddities** if the floor has none yet.
  2. **Environmental Storytelling, Tracks & Telegraphed Clues (`floor.clues`)**: Seeds 1–2 **Telegraphed Weakness / Boss Clues** along the approach to special monsters (`resistMundane` → snapped iron blade, `bluntVulnerable` → notched sabers, `weakFire`/regeneration → charred oil rag, `fireImmune` → cinder archway, `magicImmune` → shattered scroll case, Boss → dread omen) that unlock **Tier 3 Bestiary Mastery** (+15 Delve XP & Codex note) *before* combat, plus 2–3 directional **Denizen Tracks** (bone dust, slime trails, bootprints, cracked flagstones) that log Bestiary sightings.
  3. **Fallen Comrade Memorial Sites (`kind: 'fallen_hero'`)**: Heroes who perish in a dungeon leave a glowing memorial candle & crossed blade at their exact death tile on return delves — stepping onto it pays respects for **`+15 Delve XP`** and steady nerves (`fearWardRounds = 10`).
  4. **Gygaxian Restocking**: Returning after `>= 7` days to an un-pacified floor with surviving intelligent defenders re-locks up to 2 doors and sets 1 fresh `poison_needle` snare.
  5. **Rival Faction Skirmishes**: `30%` chance to start live fights between rival factions (`areFactionsRival`), wounding participants to `65%` HP.
- **Noise Propagation (`emitDungeonNoise`)**: Loud forcing, rubble smashing, Plate clanks, and Shriekers pull nearby conscious hostiles closer.
- **Finite Wandering Reserves (`src/data/wanderingTables.ts`, `classicWandering.ts`)**: 64 blueprint-specific tables + 14 biome fallbacks. Pool size is finite by floor area (`<900`: 3 groups, `900–1499`: 4, `>=1500`: 5). Once depleted, patrols mobilize unalerted room guards until the floor is truly empty. Clearing 100% of a floor drops dungeon Threat by `-5%`.
- **DM Room Narrator (`src/data/roomNarrations.ts`)**: Boxed-text descriptions fire once per visited room (when lit), prioritized: Boss Sanctum (Gold-Box modal) → Entry → Curated Module Chambers → Feature Detection (library/shrine/NPC/stairs/vault) → Biome Fallback.
