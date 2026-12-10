<div align="center">

![NeatTier — Modern Client-Side Tier List Studio](./public/og-image.png)

# NeatTier

**An open-source, ad-free, 100% client-side Tier List & 2D Alignment Studio — paired with interactive CS Algorithm & Data-Viz Labs.**

Built with love by **ASAGI-Dev** · Zero backend · Zero tracking · Instant IndexedDB auto-save

![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-2.x-764ABC?style=flat-square&logo=redux&logoColor=white)
![ECharts](https://img.shields.io/badge/ECharts-Tree--Shaken-AA344D?style=flat-square&logo=apacheecharts&logoColor=white)

</div>

---

## Why NeatTier?

Most online tier list makers are slow, cluttered with ads, lose your uploaded images on refresh, and stop at manual drag-and-drop.

**NeatTier** reimagines the tier list maker as a crisp, responsive **client-side studio** that runs 100% in your browser (`$0` backend) while embracing **ASAGI-Dev's** mission of blending **entertainment with interactive computer-science & visualization labs**:

- **Zero accounts, zero server uploads:** Uploaded or pasted images are automatically normalized and persisted locally as `Blob`s in **IndexedDB** alongside multi-project auto-save.
- **Beyond manual drag-and-drop:** Rank cards via an interactive **Merge-Sort Duel Engine**, duel endlessly on a live **Swiss-matched Elo Ladder**, test your nerve in a **3D Blind Mystery Deck**, toggle into a **2D Alignment Compass**, or inspect your ranking personality in the **ECharts Taste DNA Lab**.
- **Built as a clean learning reference:** Pure, readable TypeScript engines for bottom-up Merge Sort, Elo matchmaking, trait co-occurrence graphs, procedural Web Audio synthesis, and high-DPI Canvas 2D rendering.

---

## Studio Previews

| Classic 1D Tier Studio + Dockable Right Sidebar | 2D Alignment Matrix (Compass View) |
| :---: | :---: |
| ![NeatTier 1D Studio](./docs/preview-studio.png) | ![NeatTier 2D Compass](./docs/preview-compass.png) |

---

## Core Features

### 1. Tactile Tier Studio & Dockable Workspace
- **Smooth Drag-and-Drop (`@dnd-kit/react`):** Cross-container sorting between the Card Pool and Tier Rows plus drag-handle row reordering with a tactile `DragOverlay`.
- **Drag-to-Dock Card Pool (`Left` / `Right` / `Bottom`):** Grab the Card Pool grip handle to reveal VS Code–style skeleton dropzones—pin the pool as a sticky, independently scrollable sidebar right beside Tiers `S–D` on desktop (or toggle in 1 click).
- **Customizable Rows:** Add, delete, clear, reorder, and customize row labels & hex colors via portal-mounted **Floating UI** popovers with automatic WCAG contrast ink.
- **Multi-Project Switcher & Undo/Redo:** Create projects from starter templates (`Classic S–D`, `Extended S–F`, `Quick 3-Tier`, `GOAT to Meh`), duplicate/switch projects, and step through 40 levels of Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z`).

### 2. "Double-Weaponized" Card System & Tag Painter
- **Instant Image Ingestion:** Multi-file upload, drag-and-drop files onto the pool, or global **`Ctrl+V` clipboard image paste** (auto-downscaled to crisp WebP/PNG blobs in IndexedDB).
- **Blog-Card External Title + Overlay Caption:** Image cards support both an optional external footer title (blog-card style, expanding card height only when filled) *and* a subtle frosted caption overlay inside the image banner—plus styled **Text-Only Cards**.
- **Flexible Card Controls:** Aspect ratios (`1:1`, `3:4`, `16:10`), `Cover` vs `Contain` image fit, card sizes, corner styles, and live pool search.
- **Traits & 1-Click Tag Painter:** Tag cards with traits/genres (`#Kind`, `#Chaos`, `#Cozy`), filter the pool by trait, or enable **Tag Painter** to stamp/unstamp a trait across cards with a single click.
- **Pop-Out Card Stamps & Stickers:** Add more fun through live interactive stamp placer, drag, reposition, tilt, with curated presets (`👑`, `🔥`, `⭐`, `💎`, `❤️`, `💀`, `⚡`, `👀`, `GOAT`, `HOT`, `PEAK`, `MVP`, `MID`) or even build your own custom stamps text.

  ![Pop-Out Card Stamps & Stickers](./docs/preview-popout-card-stamps.png)

### 3. 2D Alignment Matrix (Compass View)
- Flip seamlessly between **`Tiers`** and **`2D`** in the top bar without losing either layout.
- Edit all 4 edge axis pills inline or load curated presets (*Overrated / Hardcore*, *Lawful / Good RPG*, *Peak / Cozy*, *Mainstream / Retro*).
- **Project from Tiers:** Auto-maps your ranked `S–D` tier cards onto the 2D coordinate plane.
- Smooth 60fps freeform XY dragging, drag-from-pool onto exact drop coordinates, click-to-place accessibility, and full 2×/3× Canvas PNG export.

### 4. Interactive Play & CS Lab Modes
- **Duel Mode + Live Bottom-Up Merge Sort Lab** ([`src/utils/playEngines.ts`](src/utils/playEngines.ts))
  - Human-as-a-comparator `O(N log N)` merge sort with **Tie** support, Undo (`Z`), keyboard play (`←`/`→`/`Space`), and live **Bell Curve / Even Split / Strict S** tier previews.
  - Toggle **`Lab: Merge Sort`** to watch the live two-pointer `L→` / `R→` merge, output buffer, pass queues, and exact comparison savings vs naive `O(N²)` all-pairs!
- **Endless Elo Arena** ([`src/utils/eloEngine.ts`](src/utils/eloEngine.ts))
  - Live Swiss-matched Elo ladder (`1000` base, `K = 32`) with dynamic rating deltas, win streaks, **🔥 UPSET!** callouts when underdogs beat favorites, confidence gauge (`Warmup → Settling → High Confidence`), and stop-anytime **Elo Score Bands** mapping.
- **Blind Ranking (3D Mystery Deck)** ([`src/components/BlindRankModal.tsx`](src/components/BlindRankModal.tsx))
  - Fisher-Yates shuffled mystery deck with true 3D `rotateY(180deg)` spring card flips and an optional **Strict Slots (1 card per row)** challenge.
- **Taste DNA — ECharts Analytics Lab** ([`src/utils/traitAnalytics.ts`](src/utils/traitAnalytics.ts), [`src/components/TasteLabModal.tsx`](src/components/TasteLabModal.tsx))
  - Lazy-loaded via `React.lazy()` + tree-shaken `echarts/core` (`0 KB` on initial page load):
    - **Taste Radar:** Top 8 ranked traits plotted by average tier affinity (`0–100%`).
    - **Tier Breakdown:** Horizontal stacked bar showing exact counts per tier using your board's row colors.
    - **Trait Web:** Circular co-occurrence network graph connecting traits shared on the same cards with adjacency highlight on hover.

### 5. Themes, Web Audio SFX & Crisp High-Res Export
- **4 Built-In Themes + Custom Surfaces:** `Studio Dark`, `Studio Light`, `Midnight Ink`, and `Tactile Pop` (playful physical depth & bouncy hover feel), plus Dot Grid, Line Grid, Gradient presets, and custom hex backgrounds.
- **Procedural Web Audio SFX** ([`src/utils/sfx.ts`](src/utils/sfx.ts)): Zero external audio assets—synthesized pick, drop, pop, click, delete, and chime tones with a persistent mute toggle.
- **Canvas 2D High-Res PNG Exporter** ([`src/utils/exportPng.ts`](src/utils/exportPng.ts)):
  - Immune to Tailwind v4 `oklch()` DOM-capture quirks; renders crisp **2× / 3× Retina PNGs** for both **1D Tiers** and **2D Compass**.
  - Supports **Auto Fit**, **16:9** (Discord/YouTube), **4:5** (Instagram), and **1:1** frames, **Studio Frame** (padded) vs **Floating Rows** (borderless), title/watermark toggles, **1-click Copy PNG to Clipboard**, and self-contained **`.neattier.json`** backups.

---

## Keyboard Shortcuts

Press **`?`** anywhere in the studio to open the built-in **Shortcuts & Studio Guide**.

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + V` | Paste image(s) from clipboard directly into the Card Pool |
| `1–9` or `S–D` | Quick-Rank the selected card into a tier row |
| `Backspace` / `0` | Return selected card to pool (or unplace from 2D Compass) |
| `Delete` | Delete the selected card |
| `Ctrl + Z` / `Ctrl + Shift + Z` | Undo / Redo (40-step history per project) |
| `←` / `→` / `Space` | Pick Left / Right / Tie in Duel Mode & Endless Elo Arena |
| `Space` | Flip the next mystery card in 3D during Blind Ranking |
| `Esc` | Deselect card, close modal, or exit Tag Painter mode |
| `?` | Open Shortcuts & Studio Guide |

---

## Project Architecture

```text
src/
├── components/
│   ├── TopBar.tsx               # Navigation, Tiers|2D toggle, Play menu, Shortcuts
│   ├── TierRowItem.tsx          # Sortable row + Floating UI portal label/color popover
│   ├── TierCardItem.tsx         # Image (hero + blog footer + caption) & Text cards
│   ├── CardPool.tsx             # Dropzone, clipboard paste, tag filter & Tag Painter
│   ├── CompassBoard.tsx         # Interactive 2D Alignment Matrix plane
│   ├── DockDropZonesOverlay.tsx # Drag-to-dock skeleton wireframe dropzones
│   ├── DuelModeModal.tsx        # 1v1 Merge-Sort Duel Arena
│   ├── MergeSortVisualizer.tsx  # Live two-pointer Merge-Sort CS Lab panel
│   ├── EloArenaModal.tsx        # Endless Swiss-matched Elo Arena + Live Ladder
│   ├── BlindRankModal.tsx       # 3D flip-card Mystery Deck challenge
│   ├── TasteLabModal.tsx        # Lazy-loaded ECharts Taste DNA Lab (Radar/Bar/Web)
│   ├── EChartCanvas.tsx         # Tree-shaken echarts/core React 19 wrapper
│   ├── ExportModal.tsx          # Live 2x/3x PNG preview, Copy PNG & JSON backup
│   └── HelpModal.tsx            # Shortcuts & Studio Guide modal
├── store/
│   ├── store.ts                 # Redux Toolkit store configuration
│   ├── hooks.ts                 # Official RTK .withTypes() typed hooks
│   ├── tierSlice.ts             # Projects, rows, cards, tags, compass & Undo/Redo
│   ├── selectors.ts             # Memoized selectors
│   └── persistenceMiddleware.ts # Debounced IndexedDB auto-save & orphan blob GC
├── storage/
│   ├── db.ts                    # Typed idb schema (projects, images, meta)
│   ├── imageCache.ts            # Blob downscaling & ObjectURL cache hook
│   └── jsonBackup.ts            # Self-contained .neattier.json export/import
└── utils/
    ├── playEngines.ts           # Pure bottom-up Merge Sort state machine & curves
    ├── eloEngine.ts             # Pure Elo rating math, Swiss matchmaking & bands
    ├── traitAnalytics.ts        # Trait affinity, std-dev & co-occurrence graph math
    ├── exportPng.ts             # High-DPI Canvas 2D renderer (1D Tiers & 2D Compass)
    ├── sfx.ts                   # Procedural Web Audio synthesizer
    ├── dockGeometry.ts          # Viewport edge hit-testing for Drag-to-Dock
    ├── color.ts                 # WCAG luminance contrast & alpha utilities
    └── cn.ts                    # clsx + tailwind-merge helper
```

---

## Local Development

Requires **Node.js 20+** and **Yarn** (or npm/pnpm).

```bash
# 1. Install dependencies
yarn install

# 2. Start Vite dev server
yarn dev

# 3. Lint with oxlint
yarn lint

# 4. Type-check & build for production
yarn build

# 5. Preview production bundle locally
yarn preview
```

---

## Deploy to Vercel

NeatTier is configured out-of-the-box for **Vercel's free tier** via [`vercel.json`](./vercel.json) (SPA rewrites, immutable `/assets/*` caching, security headers, and vendor-chunked Vite 8 output):

1. Push your repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the detected **Vite** preset (`Build Command: yarn build`, `Output Directory: dist`).
4. Click **Deploy** — zero environment variables or backend services needed!

---

## License

Open-source under the **ASAGI-Dev** organization — built for fun, creativity, and transparent learning. Feel free to fork, study the lab engines, or open PRs!