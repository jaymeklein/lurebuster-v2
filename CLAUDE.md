# LureBuster v2 — Claude Development Guide

## What This Project Is

LureBuster v2 is a **desktop application for authorized phishing form flood testing**, built with Electron 31, React 18, and TypeScript 5. It generates synthetic fake data (via Faker.js), intelligently maps form fields to the right fake data using AI (local embeddings, Ollama, or Claude), and sends high-volume HTTP requests in parallel via Node.js Worker Threads.

**Target user:** Security researchers, penetration testers conducting authorized engagements.

Two advanced AI techniques from a post-grad course are embedded:
- **Module 10 — Semantic Field Mapping:** Uses sentence embeddings (all-MiniLM-L6-v2) to match form input names to the most appropriate Faker.js placeholder.
- **Module 05 — Genetic Algorithm:** Evolves the attack payload over generations, promoting placeholder combinations that produce the highest server response success rate.

## Build Commands

```bash
npm run dev       # Electron dev server with HMR
npm run build     # Production build → out/
npm run package   # Package with electron-builder
npm run typecheck # TypeScript check only
npm run test      # Vitest unit tests
```

## CRITICAL: Never Edit Build Artifacts

The `out/` directory is **auto-generated** by electron-vite on every build. The files inside (especially `out/main/index.js` and `out/main/worker.js`) are bundled, minified artifacts — not source code. They are intentionally dense and unreadable.

**Always work in `src/` only.**

If something looks wrong in `out/`, find the corresponding source file in `src/main/` and fix it there.

## Before Implementing Anything — Ask First

If a task is ambiguous, spans multiple subsystems, or would require creating new files, **ask before implementing.** One clarifying question is always better than a large incorrect implementation.

Specifically, ask when:
- The requirement touches both main process and renderer (IPC changes required)
- It would add a new npm package
- It would create a new service, store, or IPC channel
- The scope is unclear ("improve performance", "add AI feature", etc.)
- You're not sure which layer owns the logic (main vs renderer vs shared)

Do NOT implement entire features speculatively. Do NOT cram logic into `index.ts` or `App.tsx` that belongs in a dedicated service or component.

---

## Project Architecture

### Three-Process Model

```
Main Process (Node.js)          Renderer Process (React)
src/main/                       src/renderer/src/
  index.ts ──── IPC ────────── App.tsx + components
  services/                     stores/ (Zustand)
  ipc/                          hooks/

Worker Threads (Node.js)
src/main/services/attacker/request.worker.ts
  (one thread per configured concurrency level)
```

- **Main process** owns all Node.js APIs: file system, HTTP workers, AI inference, scraping, template storage.
- **Renderer process** is a pure React UI. It cannot call Node.js APIs directly.
- **Communication** always flows through IPC — channels defined in `src/shared/ipc-channels.ts`, exposed to renderer via `src/preload/index.ts`.
- **Worker threads** are spawned by `AttackerService` and communicate back via `postMessage`.

### Shared Boundary

`src/shared/` is imported by **both** main and renderer. Only put types and IPC channel constants here — no runtime logic, no Node.js imports, no React imports.

---

## Folder Reference

### `src/shared/`

| File | Purpose |
|---|---|
| `ipc-channels.ts` | String constants for every IPC event (`ATTACK_START`, `ATTACK_METRICS`, etc.) |
| `types/attack.types.ts` | `AttackConfig`, `AttackStatus`, `HttpMethod` |
| `types/metrics.types.ts` | `MetricsSnapshot`, `LogEntry` |
| `types/field.types.ts` | `FormField`, `FieldMapping` |
| `types/template.types.ts` | `Template` (named, saved attack config) |
| `types/ai.types.ts` | `AIProviderConfig`, `AIProviderStatus`, `AIProviderType` |

When adding a new shared data shape, add it here. Never duplicate types between main and renderer.

---

### `src/main/`

**`index.ts`** — App bootstrap. Creates the BrowserWindow, registers all IPC handlers, initializes the AI provider, precomputes field-mapping embeddings on startup. Window options live here (size, frame, titlebar). Keep this file as a coordinator — no business logic belongs here.

**`ipc/`** — One file per domain, each exporting a `register*IPC(...)` function called from `index.ts`.

| File | Handles |
|---|---|
| `attack.ipc.ts` | `ATTACK_START` / `ATTACK_STOP` — validates config, delegates to AttackerService |
| `template.ipc.ts` | `TEMPLATE_LIST/SAVE/DELETE/LOAD` — delegates to TemplateService |
| `scraper.ipc.ts` | `SCRAPER_ANALYZE` — delegates to scraper service |
| `ai.ipc.ts` | `AI_MAP_FIELDS`, `AI_SET_PROVIDER`, `AI_PROVIDER_STATUS` |

Adding a new IPC domain: create a new `*.ipc.ts` file, export `registerXIPC()`, register it in `index.ts`.

**`services/attacker/`**

| File | Purpose |
|---|---|
| `attacker.service.ts` | Spawns Worker threads, aggregates metrics every 500 ms, drives GeneticOptimizer in evolution mode, sends metrics/log events to renderer |
| `metrics.aggregator.ts` | Rolling 5-second window of `LogEntry` objects; computes RPS, mean RTT, status distribution |
| `request.worker.ts` | **Worker thread entry.** Receives `AttackConfig` via `workerData`, replaces `{{PLACEHOLDERS}}` via `ProviderService`, sends HTTP via `undici`, returns `LogEntry` per request. Listens for `stop` / `setBody` messages from parent. |

`request.worker.ts` **must stay standalone** — it cannot import from the main thread's module graph. Only import from `src/shared/` and its own local dependencies.

**`services/faker/`**

| File | Purpose |
|---|---|
| `placeholder.parser.ts` | Parses `{{MODULE_method}}` syntax, converts to camelCase Faker paths |
| `provider.service.ts` | Wraps Faker.js; `replacePlaceholders(template, locale)` is the primary API |

Faker placeholder format: `{{person_firstName}}`, `{{internet_email}}`, `{{finance_creditCardNumber}}`, etc.

**`services/template/`**

| File | Purpose |
|---|---|
| `template.schema.ts` | Zod schema — source of truth for `Template` shape validation |
| `template.service.ts` | `electron-store` backed CRUD (list, save, update, delete by UUID) |

**`services/ai/`**

All providers implement `IAIProvider` (`ai.interface.ts`): `embed(text)`, `mapFields(fields)`, `isReady()`.

| File | Purpose |
|---|---|
| `ai.interface.ts` | Provider interface + `FieldSuggestion` type |
| `field-mapper.ts` | `FAKER_CATALOG` (24 entries with descriptions), `precomputeEmbeddings()`, catalog vector cache |
| `local.provider.ts` | Xenova `all-MiniLM-L6-v2` (384-dim), cosine similarity, top-3 alternatives, HuggingFace fallback |
| `ollama.provider.ts` | HTTP to local Ollama; LLM prompt → JSON field mappings |
| `claude.provider.ts` | Anthropic SDK (`claude-sonnet-4-6`), JSON parse with regex fallback |

To add a new AI provider: implement `IAIProvider`, add a case to `buildProvider()` in `index.ts`, add the config type to `ai.types.ts`.

**`services/scraper/`**

`scraper.service.ts` — Spawns a hidden sandboxed `BrowserWindow`, loads the target URL, runs injected JS to extract `<input>` elements (polling up to 10 times / 300 ms intervals). Returns `FormField[]`. Skips: submit, button, reset, hidden, file, image types. 15 s timeout.

**`services/evolution/`**

`genetic.optimizer.ts` — Maintains a population of `Individual` objects (genomes are arrays of selected placeholder alternatives). Fitness = success-rate computed from 20 HTTP responses per individual. Elite count = 2 (preserved each generation). Mutation rate = 15%. Emits `EVOLUTION_UPDATE` IPC after each generation with a `GenerationReport`.

---

### `src/preload/`

**`index.ts`** — The only file. Uses `contextBridge.exposeInMainWorld('api', ...)` to expose typed IPC helpers to the renderer. **Do not add logic here.** Only map function calls to `ipcRenderer.invoke/send/on`.

If you add a new IPC channel:
1. Add the constant to `src/shared/ipc-channels.ts`
2. Register the handler in the appropriate `src/main/ipc/*.ipc.ts`
3. Expose the call in `src/preload/index.ts`
4. Add the TypeScript signature to `src/renderer/src/types/electron.d.ts`

---

### `src/renderer/src/`

**`main.tsx`** — React root, mounts `<App />`.

**`App.tsx`** — `ErrorBoundary` + `ThemeApplicator` (watches `uiZoom`, calls `window.api.window.setZoom()`) + `TooltipProvider` + `AppShell`.

**`types/electron.d.ts`** — TypeScript declarations for `window.api`. Must be kept in sync with `src/preload/index.ts`.

**`lib/utils.ts`** — `cn()` helper (clsx + tailwind-merge). Nothing else should live here.

**`stores/`** — Zustand stores. No side effects, no IPC calls inside stores.

| File | State |
|---|---|
| `attack.store.ts` | `config`, `status`, `metrics` (rolling history), `log` (max 200 entries) |
| `template.store.ts` | Template list, selected template |
| `settings.store.ts` | AI config, locale, theme, zoom, visual effects — **persisted to localStorage** |

**`hooks/`** — Side-effectful logic that bridges IPC ↔ store.

| File | Purpose |
|---|---|
| `useAttack.ts` | Subscribes to `metrics`/`log` IPC events, exposes `start`/`stop` |
| `useFieldMapper.ts` | `analyze(url)` → scrape + AI map sequence, override/reset |
| `useEvolution.ts` | Listens to `EVOLUTION_UPDATE` IPC, stores generation reports (max 50) |

**`components/`** — React UI. Each subdirectory maps to one tab or UI concern.

---

## Tab Knowledge Base

### Attack Tab (`components/attack/`)

The primary tab. Users configure and launch HTTP flood attacks.

- **`AttackPanel.tsx`** — Orchestrates the tab. Renders `TargetForm` + `AttackControls`. Also shows live metric pills (RPS, success %, total requests) inline.
- **`TargetForm.tsx`** — HTTP method selector (`GET/POST/PUT/PATCH`), target URL input, headers JSON textarea, request body textarea. Body supports `{{PLACEHOLDERS}}` — values are replaced per-request by the worker.
- **`AttackControls.tsx`** — Thread slider (1–50), delay-per-thread slider (0–5000 ms), total request count input (0 = unlimited), Launch / Stop button.
- **`ActivityLog.tsx`** — Per-request log. Filterable by status category (200, 4xx, ERR, TO = timeout). Auto-scrolls. Shows: timestamp, status code, RTT, bytes, thread ID. Max 200 entries kept in store.

**Data flow:** `useAttack(fieldMappings?)` hook → `window.api.attack.start(config)` → main process → `AttackerService` → Worker threads.

---

### Fields Tab (`components/field-mapper/`)

AI-assisted form field discovery and placeholder assignment.

- **`FieldMapper.tsx`** — URL input + "Analyze" button. Calls scraper then AI mapper in sequence. Renders `FieldRow` for each discovered field. "Apply to Body" button injects placeholder mappings into the attack body JSON.
- **`FieldRow.tsx`** — One row per form field. Shows field name/type, confidence badge (color-coded by score), a dropdown to pick from AI-suggested alternatives, and the current selected placeholder.
- **`ProviderPicker.tsx`** — Inline provider selector (local / ollama / claude) that calls `window.api.ai.setProvider()`.

**Confidence color coding:** green ≥ 0.8, yellow ≥ 0.6, red < 0.6.

---

### Metrics Tab (`components/metrics/`)

Real-time attack performance visualization. Only meaningful during or after an attack run.

- **`LiveMetrics.tsx`** — Grid of stat cards: RPS (current + peak), total requests, success %, mean RTT (ms), 4xx count, 5xx count, error count, data sent/received (MB).
- **`RequestRateChart.tsx`** — Recharts `LineChart` of RPS over time (rolling history from store, max 120 snapshots).
- **`StatusPieChart.tsx`** — Recharts `PieChart` of 2xx / 4xx / 5xx / ERR distribution with color coding.

**Data source:** `attack.store.ts` → `metrics` and `metricsHistory` arrays, updated every 500 ms by `useAttack`.

---

### Evolution Tab (`components/evolution/`)

Genetic algorithm monitoring. Only active when "Enable Evolution" is turned on in Settings.

- **`EvolutionPanel.tsx`** — Shows current generation number, best/mean/worst fitness percentages, toggle to enable/disable evolution, and renders `GenerationChart` + `PopulationTable`.
- **`GenerationChart.tsx`** — Recharts `LineChart` tracking best, mean, worst fitness across generations.
- **`PopulationTable.tsx`** — Table of all individuals in the current population, sorted by fitness descending. Shows genome (selected placeholders per field) and fitness %.

**Data source:** `useEvolution` hook → `EVOLUTION_UPDATE` IPC events → `GenerationReport[]` (max 50 stored).

**How evolution works:** GeneticOptimizer scores each genome by success rate over 20 requests. After full population evaluation, it breeds the next generation via crossover (top 50% parents) + 15% mutation. Winning genomes are injected into worker threads via `postMessage({ type: 'setBody', body })`.

---

### Templates Tab (`components/templates/`)

Save and reload named attack configurations for reuse.

- **`TemplateManager.tsx`** — List of saved templates with create/edit/delete buttons. "Apply" loads a template into the attack store.
- **`TemplateEditor.tsx`** — Form to create or edit a template (name, description, and all `AttackConfig` fields). Validates before saving.

**Persistence:** electron-store (JSON file on disk, not localStorage). API: `window.api.templates.list/save/delete/load`.

---

### Settings Tab (`components/settings/`)

Four sub-sections (sidebar nav inside the tab):

- **General** (`Settings.tsx`) — Faker.js locale selector (affects all generated fake data: names, addresses, phones). App version info. Ethical use disclaimer.
- **Appearance** (`VisualSettings.tsx`) — Theme selector (Phosphor / Matrix / Arctic / Sakura / Ghost), UI zoom (LG/XL/2X/3X via `webContents.setZoomFactor`), dot grid background toggle, CRT scanlines overlay toggle.
- **AI / Evolution** (`AISettings.tsx`) — Provider type selector (local / ollama / claude). Provider-specific config: Ollama base URL + model name; Claude API key + model. Evolution enable/disable toggle.
- **Proxy** (`ProxySettings.tsx`) — Proxy URL input (passed to undici in worker threads). Supports `http://`, `https://`, `socks5://`.

---

## Design System

All styling uses the custom "PHOSPHOR" Tailwind theme (`tailwind.config.js`).

**Key tokens:**
- `bg-surface-base` / `bg-surface-panel` / `bg-surface-card` — dark background hierarchy
- `text-ink-primary` / `text-ink-secondary` / `text-ink-muted` / `text-ink-dim` — text hierarchy
- `border-surface-border` / `border-surface-border-bright` — border hierarchy
- `var(--accent)` / `var(--accent-bright)` / `var(--accent-dim)` — theme color (changes with selected theme)
- `text-danger-bright` / `text-success-bright` / `text-warn-bright` — semantic colors
- Font `font-mono` or `font-display` for UI chrome; `font-mono` for data/values

CSS variables are set by `data-theme` attribute on `<html>`, managed in `globals.css`.

**Component style pattern:** border over shadow, minimal radius (1–4 px), amber accent for active/selected states, `uppercase tracking-widest text-[10px]` for section labels.

Do not use arbitrary Tailwind values when a design token exists. Do not introduce inline styles except for dynamic CSS variables.

---

## IPC Channel Map

```
ATTACK_START     → attack.ipc.ts    → AttackerService.start()
ATTACK_STOP      → attack.ipc.ts    → AttackerService.stop()
ATTACK_METRICS   ← attacker.service.ts (emitted every 500 ms)
ATTACK_LOG       ← request.worker.ts (per request)
EVOLUTION_UPDATE ← genetic.optimizer.ts (per generation)

TEMPLATE_LIST    → template.ipc.ts  → TemplateService.list()
TEMPLATE_SAVE    → template.ipc.ts  → TemplateService.save()
TEMPLATE_DELETE  → template.ipc.ts  → TemplateService.delete()
TEMPLATE_LOAD    → template.ipc.ts  → TemplateService.load()

SCRAPER_ANALYZE  → scraper.ipc.ts   → scrapeFormFields()

AI_MAP_FIELDS      → ai.ipc.ts → provider.mapFields()
AI_SET_PROVIDER    → ai.ipc.ts → buildProvider() in index.ts
AI_PROVIDER_STATUS → ai.ipc.ts → provider.isReady()

window:minimize    → index.ts
window:maximize    → index.ts
window:close       → index.ts
window:set-zoom    → index.ts → webContents.setZoomFactor()
```

---

## Common Pitfalls

- **Never import Node.js modules in renderer.** `fs`, `path`, `worker_threads`, `undici`, etc. are main-process only.
- **Never import React/DOM in main process.** The main process has no DOM.
- **`request.worker.ts` has no shared module scope with main.** Keep its imports minimal and self-contained.
- **Zustand stores are renderer-only.** Main process does not know about them.
- **IPC channels are strings.** Always use the constants from `src/shared/ipc-channels.ts`, never hardcode strings.
- **The `out/` directory is ephemeral.** It is rebuilt on every `npm run build`. Never edit files there.
- **`window.api` is typed by `electron.d.ts`.** If you add an IPC call to preload, update the type too.
