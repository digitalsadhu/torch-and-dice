# The Shifting Sands (Custom Desert Campaign)

A Bronze-Age Conan & Mesopotamian desert campaign built on the Torch & Dice `CampaignPack` architecture.

## Current Contents
- **Regional Map** (`overworld.ts`): `32×22` hex map featuring the **Shadowed Spires**, **Cedar Forest**, **Great River**, **Mists of Dur-Kur** delta marshes, **Scorched Sands**, and **Sinhah Desert / Aššuru Shu**. Currently populated with **Mari** at `(13, 8)` — ready to populate additional settlements and dungeons site-by-site.
- **The City of Mari** (`mariMap.ts`): Seamless `168×124` tile pre-built Mesopotamian metropolis (`theme: 'mesopotamian'`, `noConstruction: true`) with:
  - **South Stone Bridge**, **The Docks** (4 piers + river barges), **Octagonal Mudbrick Walls & 12 Watchtowers**, and 3 World-Map exit gates (South Bridge, NW River Gate, SE Caravan Gate)
  - **Temple of Shamash** (4-tier stepped solar ziggurat), **The Palace & Canal Lagoon**, **Ur-Nammu Battle Hall**, **The Grand Bazaar** (striped awnings & perimeter guild shops), **Sun-Wheel Plaza**, **Western Granaries & Palm Gardens**, and 200+ mudbrick houses separated by narrow dark alleys
  - **Dynamic Dark Alley Encounters** in shady/cutthroat districts (Kiln Warrens, Shadow-Alley, Old Tannery Backstreets, and the Docks)
- **NPCs & World** (`npcs.ts`, `world.ts`, `items.ts`, `factions.ts`, `backstories.ts`): Mari street NPCs, pre-built city shops, desert items, and campaign factions.
