# Playtest Feedback & Agentic Triage Pipeline

Torch & Dice includes a zero-dependency in-app bug reporter (`src/ui/feedbackReporter.ts`) backed by a lightweight Cloudflare Worker relay (`workers/issue-relay/`) that turns playtester reports directly into structured GitHub Issues.

## How It Works

1. **In-App Capture (`🐞` button in Top Bar, `☰` Menu, or Title Screen)**
   - Automatically captures a snapshot of the live game canvas (including WebGL2 post-processing), and lets testers also **Capture Full Window (HUD + Menus)** on desktop or **Attach / Paste** any screenshot on mobile/desktop.
   - Automatically bundles structured diagnostics: Build SHA (`VITE_GIT_SHA`), viewport/device dimensions, active location/floor/coordinates, combat state, party summary, last 25 event log lines, captured JS/console errors, and an optional compressed save snapshot (`TD1:...`).
2. **Cloudflare Worker Relay (`workers/issue-relay/`)**
   - Validates origin (`ALLOWED_ORIGINS`), payload size, and per-IP rate limits.
   - Uploads screenshots (and large save snapshots) to the orphan **`playtest-assets`** branch so `main` stays completely clean and never triggers GitHub Pages rebuilds.
   - Opens a GitHub Issue with the inline screenshot, structured tables, and labels: `playtest`, `needs-triage`, plus a category label (`bug`, `ux`, `mobile`, or `enhancement`).
3. **Human Gate → Agentic Pickup**
   - Incoming issues are **never** automatically executed by an agent (protecting against prompt injection from untrusted public input).
   - Review the issue, verify it is legitimate and actionable, and apply the **`agent-ready`** label.
   - An AI coding agent can then pick up queued work safely:
     ```bash
     gh issue list --repo digitalsadhu/torch-and-dice --label agent-ready --state open
     ```
     Load the attached save code via **Title → Import Save / Code** to reproduce the exact state, fix the bug, run `npm run build`, and open a PR (`Fixes #<number>`).

## Configuration

- **Frontend build variables** (injected in `.github/workflows/deploy-pages.yml`):
  - `VITE_FEEDBACK_ENDPOINT` — GitHub Actions repository variable pointing to `https://<worker>.workers.dev/report`.
  - `VITE_GIT_SHA` — automatically set to `${{ github.sha }}` on deploy.
- **Worker secret** (stored only in Cloudflare, never committed):
  - `GITHUB_TOKEN` — Fine-grained Personal Access Token scoped strictly to this repository with **Issues: Read and write** and **Contents: Read and write**.
