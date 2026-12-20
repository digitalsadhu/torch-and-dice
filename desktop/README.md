# Torch & Dice — Desktop Wrapper (Electron)

An isolated Electron wrapper so the root web build and GitHub Pages CI remain zero-dependency and fast.

## Quick Start

1. Build the game in the repository root:
   ```bash
   npm run build
   ```
2. Install Electron dependencies once inside `desktop/`:
   ```bash
   cd desktop
   npm install
   ```
3. Launch the desktop app:
   ```bash
   npm start
   ```
   - Press **F11** to toggle fullscreen.
   - For live-reload desktop development, run `npm run dev` in the repo root and `npm run dev` in `desktop/`.

## Packaging Standalone Builds

Build the root app first (`npm run build`), then inside `desktop/`:
- Unpacked test directory: `npm run pack`
- Distributable installers (`.dmg`/`.zip` on macOS, `.exe` on Windows, `AppImage` on Linux): `npm run dist`
- Outputs land in `desktop/release/`.

## File-Backed Saves (Steam Cloud Ready)

When running inside Electron, campaign slots (`slot_1.json`–`slot_3.json`) and Safe-Town Rollback snapshots (`backup_1.json`–`backup_3.json`) are saved atomically as JSON files in the OS user-data directory:

- **macOS:** `~/Library/Application Support/Torch & Dice/saves/`
- **Windows:** `%APPDATA%\Torch & Dice\saves\`
- **Linux:** `~/.config/Torch & Dice/saves/`

Click **Save Slot -> Open Saves Folder** in-game to inspect or back up the folder directly. When configuring **Steam Auto-Cloud**, point it at that `saves/` directory with pattern `*.json`.
