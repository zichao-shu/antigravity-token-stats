# Antigravity Token Stats

<p align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="Antigravity Token Stats Logo" />
</p>

<p align="center">
  <strong>Zero-invasive, zero-dependency native MCP App dashboard for Google Antigravity.</strong><br/>
  Live context occupancy, annual activity heatmap, monthly bars, 24-hour drill-down, model breakdown, and local usage archiving — in milliseconds, with 0 LLM tokens when opened or refreshed from the sidebar.
</p>

<p align="center">
  <strong>English</strong> · <a href="README_CN.md">简体中文</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Antigravity-Native%20MCP%20App-2563EB?style=flat-square" alt="Native MCP App" />
  <img src="https://img.shields.io/badge/Python-3.8%2B%20Stdlib%20Only-10B981?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Local%20%26%20Read--Only-6366F1?style=flat-square" alt="100% Local" />
  <img src="https://img.shields.io/badge/Built%20with-Google%20Antigravity-0EA5E9?style=flat-square" alt="Built with Google Antigravity" />
  <img src="https://img.shields.io/badge/License-MIT-6B7280?style=flat-square" alt="MIT License" />
</p>

---

## Preview

<p align="center">
  <img src="docs/screenshots/overview-light.png" alt="Token Stats Overview — Light Mode" width="100%" />
</p>

<details>
<summary>More screenshots (Dark Mode + 24-Hour Line View · Session Details & Context Jumps · Chinese UI)</summary>
<br/>

**Dark Mode + Inline 24-Hour Line Curve View**
<p align="center">
  <img src="docs/screenshots/overview-dark-hourly.png" alt="Dark Mode with 24-Hour Line View" width="100%" />
</p>

**Details Tab — Active Sessions, Context Growth Curve & Top 5 Jumps**
<p align="center">
  <img src="docs/screenshots/details-sessions.png" alt="Session Details & Context Growth" width="100%" />
</p>

**Chinese UI (`万 / 亿` Units, One-Click `EN / 中` Toggle)**
<p align="center">
  <img src="docs/screenshots/overview-zh.png" alt="Chinese UI Overview" width="100%" />
</p>

</details>

---

## Why This Plugin?

Most community Antigravity monitoring tools either patch Electron's `app.asar` (breaking on every client update) or run as a separate browser/menu-bar app outside Antigravity.

**Antigravity Token Stats** is built strictly on Antigravity's official **MCP App (SEP-1865)** plugin specification:

| Feature | `app.asar` Patch Tools | External Web / Tray Apps | **Antigravity Token Stats** |
| :--- | :---: | :---: | :---: |
| **Zero client modification** (survives updates) | ❌ | ✅ | ✅ |
| **Native sidebar & side-pane integration** | ✅ | ❌ | ✅ |
| **0 LLM token overhead** (direct MCP UI) | ✅ | ✅ | ✅ |
| **Zero runtime dependencies** (Python stdlib only) | ❌ | Varies | ✅ |
| **Preserves totals after deleting chats** | ❌ | Varies | ✅ (1 tiny JSON file) |
| **Auto Light/Dark theme + EN/中文 toggle** | Partial | Manual | ✅ |

---

## Highlights

- **Instant & 0-Token from Desktop Menus**: Opening and refreshing from Antigravity's left sidebar (`global`) or right side-pane `+` menu (`aux_pane`) never calls an LLM. Typical cold load is ~40 ms; warm refresh is **< 6 ms**, with zero-flicker silent auto-refresh every 15s while open.
- **Clean, Calm Overview**:
  - **Top KPI Strip**: Live **Current Context** meter (auto-scaled per model family, with a custom conversation switcher), **Total Tokens**, and **Peak Day**.
  - **Token Activity**: Annual rounded-dot **Daily Heatmap** (click any active day to expand an inline **24-hour Bar / Line chart**), **Monthly** bar chart, and **Cumulative** growth curve.
  - **Model Breakdown**: Compact multi-segment proportion bar with hover breakdowns (`Input / Cache Read / Output`).
- **On-Demand Details**: Separate **Details** tab showing **Active Sessions** by default (with one-click toggles for **Archived** sessions and **Subagents**), monthly summary table, and lazy-loaded **Context Growth Sparkline + Top 5 Context Jumps** per session.
- **Deletion-Safe Local Archive**: Keeps a compact `history.json` (~1 KB per session, ~1 MB/year) inside Antigravity's isolated plugin data directory (`${PLUGIN_DATA}`), so previously archived usage stays intact even after deleting old conversations. Uses cross-process file locking and automatic retry on write errors; a 30-second background `stat()` check (~0.2 ms CPU) performs **0 disk writes when idle**. *(Known preview limitation: mid-hour log rotation/truncation of an active file may undercount newly appended steps within that same hour.)*
- **Bilingual (`EN` / `中文`)**: Auto-detects host locale (`K/M/B` in English, `万/亿` in Chinese) with a one-click `EN / 中` toggle in the top bar.

---

## Supported Environments

- **Antigravity Desktop (2.x) & VS Code Extension** — verified on Linux with Antigravity Desktop 2.x and the Antigravity VS Code extension; integrates natively into the sidebar / auxiliary pane and automatically merges local session logs across both.
- **Platform Status** — **Linux** verified (Python 3.8+ stdlib only, zero `pip`/`npm` dependencies); **macOS & Windows** are not yet tested on hardware (feedback & PRs welcome; on Windows change `python3` to `python` in `mcp_config.json` if needed).
- **Log Format Resilience** — reads Antigravity's local `transcript.jsonl` format; if a future client update changes log fields so files exist but no tokens parse, the dashboard displays an explicit warning banner instead of silently reporting zero.

---

## Installation

> **Prerequisite**: Python 3.8+ available in your `PATH`. No `pip install` or `npm install` needed — the pre-built UI bundle (`ui/app.html`) is included and `server.py` uses only the Python standard library.

### Option 1: One-Line Install via Antigravity CLI (Recommended)

```bash
agy plugin install https://github.com/zichao-shu/antigravity-token-stats
```

### Option 2: Direct Git Clone (Works Without CLI)

**macOS / Linux:**
```bash
git clone https://github.com/zichao-shu/antigravity-token-stats.git ~/.gemini/config/plugins/antigravity-token-stats
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/zichao-shu/antigravity-token-stats.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-token-stats"
```

> **First-Time Tip**: Antigravity discovers new plugins automatically on the backend, but the left sidebar and right `+` menu UI cache may not refresh immediately. If **Token Stats** does not appear right after installation, **restart Antigravity once** (or toggle **Token Stats** off and back on under **Customizations → Plugins**).
>
> **Windows Note**: If your system exposes `python` instead of `python3`, change `"command": "python3"` to `"command": "python"` in `mcp_config.json`.

---

## Usage

1. **Full-Page Annual View**: Click **Token Stats** in Antigravity Desktop's **left sidebar**.
2. **Side-by-Side Live Context**: Open any conversation → click **`+`** in the **right auxiliary pane** → select **Token Stats**. Click the top-right **↻** button anytime for an instant ~6 ms refresh.
3. **Inspect Any Day**: Click any blue dot on the heatmap to expand that day's **24-hour Bar / Line breakdown** right below the calendar.
4. **Uninstall**: Remove the plugin from Antigravity's **Customizations / Plugins** page, or simply delete `~/.gemini/config/plugins/antigravity-token-stats` (and optionally `~/.gemini/antigravity/plugin_data/antigravity-token-stats`).

---

## Privacy, Security & Architecture

- **100% Local & Offline**: Zero network requests, zero telemetry, default CSP `default-src 'none'`.
- **Strictly Read-Only on Client Files**: Reads `~/.gemini/antigravity/brain/*/transcript.jsonl` and `conversation_summaries.db` (`?mode=ro`) without ever modifying Antigravity files or databases.
- **Single Isolated Archive File**: Only writes `~/.gemini/antigravity/plugin_data/antigravity-token-stats/history.json` (numeric aggregates & titles only — **never** stores conversation text or code).
- **Minimal Model-Facing Output**: If invoked through a chat/CLI tool call instead of the Desktop menu, the plain-text response only returns aggregate numbers (no conversation titles or local file paths).
- **Auditable Source**: Full unminified UI source lives in [`ui-src/`](ui-src/).

### Rebuild UI from Source (Optional, for Contributors)

```bash
cd ui-src
npm install
npm run build
# Outputs self-contained ../ui/app.html
```

---

## Feedback & Contributing

This is an early open-source preview. If you run into a bug, notice a log-format change after an Antigravity update, or have ideas for improving the UI or metrics, **Issues and Pull Requests are warmly welcome**!

---

## License

[MIT](LICENSE)

<sub>Built with Google Antigravity.</sub>
