# LureBuster v2 — Detailed Implementation Plan

> **Context**: Complete rewrite of [LureBuster](https://github.com/jaymeklein/lurebuster) (Python/Tkinter phishing flood tool) as an Electron + React + TypeScript desktop application. Incorporates two AI techniques from the post-grad course: **Semantic Field Mapping via Embeddings** (Module 10) and **Genetic Algorithm payload evolution** (Module 05). No Python backend. No external AI API required (switchable).

---

## Table of Contents

1. [Technology Stack](#technology-stack)
2. [Project Bootstrap](#project-bootstrap)
3. [Monorepo Structure](#monorepo-structure)
4. [Shared Types Layer](#shared-types-layer)
5. [Main Process — Services](#main-process--services)
   - [Faker / Placeholder Engine](#51-faker--placeholder-engine)
   - [Scraper Service](#52-scraper-service)
   - [Attacker Service + Worker Thread](#53-attacker-service--worker-thread)
   - [Metrics Aggregator](#54-metrics-aggregator)
   - [Template Service](#55-template-service)
   - [AI Interface + Providers](#56-ai-interface--providers)
   - [Field Mapper](#57-field-mapper)
   - [Genetic Optimizer](#58-genetic-optimizer)
6. [IPC Layer](#ipc-layer)
7. [Renderer — React App](#renderer--react-app)
   - [Stores (Zustand)](#71-stores-zustand)
   - [IPC Hooks](#72-ipc-hooks)
   - [Components](#73-components)
8. [AI Integration Detail](#ai-integration-detail)
9. [Genetic Algorithm Detail](#genetic-algorithm-detail)
10. [Build & Packaging](#build--packaging)
11. [Implementation Phases](#implementation-phases)

---

## 1. Technology Stack

| Layer | Package | Version | Purpose |
|---|---|---|---|
| Desktop runtime | `electron` | `^31` | CEF/Chromium embed, Node.js main process |
| Build tool | `electron-vite` | `^2` | Vite for renderer + main, HMR |
| Language | `typescript` | `^5.4` | Strict types across all processes |
| UI framework | `react` | `^18` | Renderer UI |
| Styling | `tailwindcss` | `^3` | Utility CSS |
| Components | `shadcn/ui` | latest | Accessible component primitives |
| State | `zustand` | `^4` | Minimal stores (no Redux overhead) |
| Fake data | `@faker-js/faker` | `^8` | Replaces Python Faker 1:1 |
| Charts | `recharts` | `^2` | Live metrics, status pie |
| Persistence | `electron-store` | `^10` | JSON templates + settings |
| Schema validation | `zod` | `^3` | IPC payload + template validation |
| AI (offline) | `@xenova/transformers` | `^2` | Local embedding inference |
| AI (online) | `ollama` | `^0.5` | Local Ollama HTTP client |
| AI (cloud) | `@anthropic-ai/sdk` | `^0.27` | Claude API (optional) |
| HTTP client | `undici` | `^6` | Fast HTTP inside Worker Threads |
| Icons | `lucide-react` | latest | Icon set |

**Dev only:**

| Package | Purpose |
|---|---|
| `electron-builder` | Cross-platform packager |
| `@types/react`, `@types/node` | Type declarations |
| `eslint` + `prettier` | Code quality |
| `vitest` | Unit tests (services) |

---

## 2. Project Bootstrap

```bash
# Scaffold with electron-vite
npm create @quick-start/electron lurebuster-v2 -- --template react-ts
cd lurebuster-v2

# Install runtime deps
npm install zustand @faker-js/faker recharts electron-store zod \
  @xenova/transformers ollama @anthropic-ai/sdk undici lucide-react \
  tailwindcss @radix-ui/react-slot class-variance-authority clsx \
  tailwind-merge

# Init shadcn/ui
npx shadcn-ui@latest init

# Add shadcn components used
npx shadcn-ui@latest add button input label slider tabs card badge \
  progress select tooltip dialog switch separator scroll-area

# Dev deps
npm install -D @types/react @types/node vitest @vitejs/plugin-react \
  eslint prettier electron-builder
```

**`electron.vite.config.ts`:**

```typescript
import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias: { '@shared': resolve('src/shared') } }
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react()]
  }
})
```

**`tsconfig.json` path aliases:**
```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/renderer/src/*"],
      "@shared/*": ["./src/shared/*"]
    }
  }
}
```

---

## 3. Monorepo Structure

```
lurebuster-v2/
├── electron.vite.config.ts
├── electron-builder.yml
├── package.json
├── tsconfig.json
│
├── resources/                          # Static assets bundled by Electron
│   ├── icon.png
│   └── models/                         # Pre-downloaded Transformer.js models
│       └── all-MiniLM-L6-v2/          # ~23MB, sentence-transformers model
│
├── templates/                          # Shipped default attack templates
│   ├── generic-phishing.json
│   └── brazilian-bank-phishing.json
│
├── src/
│   ├── shared/                         # Imported by both main and renderer
│   │   ├── ipc-channels.ts             # All IPC channel name constants
│   │   └── types/
│   │       ├── attack.types.ts
│   │       ├── template.types.ts
│   │       ├── metrics.types.ts
│   │       ├── field.types.ts
│   │       └── ai.types.ts
│   │
│   ├── main/                           # Electron main process
│   │   ├── index.ts                    # BrowserWindow, app lifecycle
│   │   ├── preload.ts                  # contextBridge API exposure
│   │   │
│   │   ├── ipc/                        # IPC handler registration
│   │   │   ├── attack.ipc.ts
│   │   │   ├── template.ipc.ts
│   │   │   ├── scraper.ipc.ts
│   │   │   └── ai.ipc.ts
│   │   │
│   │   └── services/
│   │       ├── faker/
│   │       │   ├── provider.service.ts
│   │       │   └── placeholder.parser.ts
│   │       ├── scraper/
│   │       │   └── scraper.service.ts
│   │       ├── attacker/
│   │       │   ├── attacker.service.ts
│   │       │   ├── request.worker.ts
│   │       │   └── metrics.aggregator.ts
│   │       ├── template/
│   │       │   ├── template.service.ts
│   │       │   └── template.schema.ts
│   │       ├── ai/
│   │       │   ├── ai.interface.ts
│   │       │   ├── local.provider.ts
│   │       │   ├── ollama.provider.ts
│   │       │   ├── claude.provider.ts
│   │       │   └── field-mapper.ts
│   │       └── evolution/
│   │           └── genetic.optimizer.ts
│   │
│   └── renderer/
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           │
│           ├── stores/
│           │   ├── attack.store.ts
│           │   ├── template.store.ts
│           │   └── settings.store.ts
│           │
│           ├── hooks/
│           │   ├── useAttack.ts
│           │   ├── useMetrics.ts
│           │   ├── useFieldMapper.ts
│           │   └── useEvolution.ts
│           │
│           └── components/
│               ├── layout/
│               │   ├── Sidebar.tsx
│               │   └── AppShell.tsx
│               ├── attack/
│               │   ├── AttackPanel.tsx
│               │   ├── TargetForm.tsx
│               │   ├── AttackControls.tsx
│               │   └── ActivityLog.tsx
│               ├── field-mapper/
│               │   ├── FieldMapper.tsx
│               │   ├── FieldRow.tsx
│               │   └── ProviderPicker.tsx
│               ├── metrics/
│               │   ├── LiveMetrics.tsx
│               │   ├── RequestRateChart.tsx
│               │   └── StatusPieChart.tsx
│               ├── evolution/
│               │   ├── EvolutionPanel.tsx
│               │   ├── GenerationChart.tsx
│               │   └── PopulationTable.tsx
│               ├── templates/
│               │   ├── TemplateManager.tsx
│               │   └── TemplateEditor.tsx
│               └── settings/
│                   ├── Settings.tsx
│                   ├── AISettings.tsx
│                   └── ProxySettings.tsx
```

---

## 4. Shared Types Layer

**`src/shared/ipc-channels.ts`**

```typescript
export const IPC = {
  // Attack
  ATTACK_START:    'attack:start',
  ATTACK_STOP:     'attack:stop',
  ATTACK_METRICS:  'attack:metrics',   // main → renderer (stream)
  ATTACK_LOG:      'attack:log',       // main → renderer (stream)

  // Templates
  TEMPLATE_LIST:   'template:list',
  TEMPLATE_SAVE:   'template:save',
  TEMPLATE_DELETE: 'template:delete',
  TEMPLATE_LOAD:   'template:load',

  // Scraper
  SCRAPER_ANALYZE: 'scraper:analyze',

  // AI
  AI_MAP_FIELDS:      'ai:map-fields',
  AI_SET_PROVIDER:    'ai:set-provider',
  AI_PROVIDER_STATUS: 'ai:provider-status',

  // Evolution
  EVOLUTION_START:  'evolution:start',
  EVOLUTION_STOP:   'evolution:stop',
  EVOLUTION_UPDATE: 'evolution:update', // main → renderer (stream)
} as const
```

---

**`src/shared/types/attack.types.ts`**

```typescript
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH'

export interface AttackConfig {
  url: string
  method: HttpMethod
  headers: Record<string, string>
  body: string                  // JSON string with {{PLACEHOLDER}} syntax
  threads: number               // 1–50
  requestCount: number          // 0 = unlimited
  delayMs: number               // per-thread delay between requests
  proxyUrl?: string
  templateId?: string
}

export interface AttackStatus {
  running: boolean
  startedAt?: number            // unix ms
  stoppedAt?: number
}
```

**`src/shared/types/metrics.types.ts`**

```typescript
export interface MetricsSnapshot {
  timestamp: number             // unix ms
  totalRequests: number
  successCount: number          // 2xx
  clientErrorCount: number      // 4xx
  serverErrorCount: number      // 5xx
  networkErrorCount: number     // timeouts, DNS failures
  bytesSent: number
  bytesReceived: number
  rps: number                   // requests per second (rolling 5s window)
  meanResponseMs: number
  statusCodes: Record<number, number>  // e.g. { 200: 412, 404: 3 }
}

export interface LogEntry {
  timestamp: number
  status: number | 'ERR'
  responseMs: number
  bytesSent: number
  bytesReceived: number
  thread: number
}
```

**`src/shared/types/field.types.ts`**

```typescript
export interface FormField {
  name: string                  // input[name]
  id?: string
  type: string                  // 'text', 'email', 'password', 'tel', etc.
  placeholder?: string
  label?: string                // associated <label> text
  ariaLabel?: string
  required: boolean
}

export interface FieldMapping {
  field: FormField
  placeholder: string           // e.g. "{{PERSON_first_name}}"
  confidence: number            // 0.0 – 1.0
  alternatives: Array<{ placeholder: string; confidence: number }>
}
```

**`src/shared/types/template.types.ts`**

```typescript
export interface Template {
  id: string                    // uuid
  name: string
  description?: string
  url: string
  method: HttpMethod
  headers: Record<string, string>
  body: string                  // JSON string with placeholders
  locale: string                // 'pt_BR', 'en_US', etc.
  createdAt: number
  updatedAt: number
}
```

**`src/shared/types/ai.types.ts`**

```typescript
export type AIProviderType = 'local' | 'ollama' | 'claude'

export interface AIProviderConfig {
  type: AIProviderType
  ollamaUrl?: string            // default: http://localhost:11434
  ollamaModel?: string          // default: llama3
  claudeApiKey?: string
  claudeModel?: string          // default: claude-sonnet-4-6
}

export interface AIProviderStatus {
  type: AIProviderType
  ready: boolean
  modelLoaded?: boolean         // for local provider
  error?: string
}
```

---

## 5. Main Process — Services

### 5.1 Faker / Placeholder Engine

**`src/main/services/faker/placeholder.parser.ts`**

Parses `{{PROVIDER_method(args)}}` syntax — ported from Python `ProviderController`.

```typescript
import { faker } from '@faker-js/faker'

export const PLACEHOLDER_RE = /\{\{([^}]+)\}\}/g

interface ParsedPlaceholder {
  raw: string           // "{{PERSON_first_name_female}}"
  method: string        // "firstName" (camelCase converted)
  module: string        // "person"
  args: unknown[]
}

/**
 * Converts "PERSON_first_name_female" → { module: 'person', method: 'firstName', args: ['female'] }
 * Naming convention: MODULE_method_arg1_arg2
 * Module name is the first segment (case-insensitive mapped to faker module).
 */
export function parsePlaceholder(raw: string): ParsedPlaceholder {
  const inner = raw.slice(2, -2).trim()   // strip {{ }}
  const segments = inner.split('_')
  const module = segments[0].toLowerCase()
  const method = toCamelCase(segments.slice(1).join('_'))
  return { raw, module, method, args: [] }
}

function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
}

// Module → faker sub-object map
export const MODULE_MAP: Record<string, object> = {
  person:   faker.person,
  internet: faker.internet,
  phone:    faker.phone,
  location: faker.location,
  finance:  faker.finance,
  date:     faker.date,
  lorem:    faker.lorem,
  helpers:  faker.helpers,
  string:   faker.string,
  number:   faker.number,
  datatype: faker.datatype,
}
```

**`src/main/services/faker/provider.service.ts`**

```typescript
import { Faker } from '@faker-js/faker'
import { PLACEHOLDER_RE, parsePlaceholder, MODULE_MAP } from './placeholder.parser'

export class ProviderService {
  private faker: Faker

  constructor(locale = 'pt_BR') {
    this.faker = new Faker({ locale: locale as any })
  }

  setLocale(locale: string) {
    this.faker = new Faker({ locale: locale as any })
  }

  /**
   * Replaces all {{PLACEHOLDER}} tokens in a string.
   * repeat=true: same placeholder always produces the same value within one call.
   */
  replacePlaceholders(template: string, repeat = false): string {
    const cache = new Map<string, string>()

    return template.replace(PLACEHOLDER_RE, (match) => {
      if (repeat && cache.has(match)) return cache.get(match)!

      const value = this.resolve(match)
      if (repeat) cache.set(match, value)
      return value
    })
  }

  private resolve(raw: string): string {
    try {
      const { module, method } = parsePlaceholder(raw)
      const mod = MODULE_MAP[module] as Record<string, unknown>
      if (!mod) return raw

      const fn = mod[method]
      if (typeof fn !== 'function') return raw

      return String(fn.call(mod))
    } catch {
      return raw
    }
  }

  getAvailablePlaceholders(): string[] {
    const result: string[] = []
    for (const [module, obj] of Object.entries(MODULE_MAP)) {
      for (const key of Object.keys(obj as object)) {
        if (typeof (obj as Record<string, unknown>)[key] === 'function') {
          result.push(`{{${module.toUpperCase()}_${toSnakeCase(key)}}}`)
        }
      }
    }
    return result
  }
}

function toSnakeCase(str: string) {
  return str.replace(/([A-Z])/g, '_$1').toLowerCase()
}
```

---

### 5.2 Scraper Service

**`src/main/services/scraper/scraper.service.ts`**

```typescript
import { net } from 'electron'
import type { FormField } from '@shared/types/field.types'

const INPUT_RE = /<input([^>]*)>/gi
const ATTR_RE  = /(\w[\w-]*)=["']([^"']*)["']/gi
const LABEL_RE = /<label[^>]*for=["']([^"']*)["'][^>]*>([^<]+)<\/label>/gi

export async function scrapeFormFields(url: string): Promise<FormField[]> {
  const html = await fetchPage(url)
  const labels = extractLabels(html)
  const fields: FormField[] = []

  for (const match of html.matchAll(INPUT_RE)) {
    const attrs = parseAttrs(match[1])
    const type = attrs['type'] ?? 'text'

    if (['submit', 'button', 'reset', 'hidden', 'file', 'image'].includes(type)) continue

    const id = attrs['id']
    const name = attrs['name'] ?? id ?? ''
    if (!name) continue

    fields.push({
      name,
      id,
      type,
      placeholder: attrs['placeholder'],
      label: (id ? labels[id] : undefined) ?? attrs['aria-label'],
      ariaLabel: attrs['aria-label'],
      required: 'required' in attrs || attrs['required'] === 'required',
    })
  }

  return fields
}

async function fetchPage(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = net.request({ url, method: 'GET' })
    const chunks: Buffer[] = []
    request.on('response', (res) => {
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
      res.on('error', reject)
    })
    request.on('error', reject)
    request.end()
  })
}

function extractLabels(html: string): Record<string, string> {
  const map: Record<string, string> = {}
  for (const match of html.matchAll(LABEL_RE)) {
    map[match[1]] = match[2].trim()
  }
  return map
}

function parseAttrs(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  for (const match of attrString.matchAll(ATTR_RE)) {
    attrs[match[1].toLowerCase()] = match[2]
  }
  for (const bool of attrString.split(/\s+/)) {
    if (/^[a-z-]+$/.test(bool) && !attrs[bool]) attrs[bool] = bool
  }
  return attrs
}
```

---

### 5.3 Attacker Service + Worker Thread

**`src/main/services/attacker/request.worker.ts`**

Runs inside a Node.js `Worker`. Receives `AttackConfig`, loops requests, posts `LogEntry` back to parent.

```typescript
import { workerData, parentPort } from 'worker_threads'
import { fetch } from 'undici'
import { ProviderService } from '../faker/provider.service'
import type { AttackConfig } from '@shared/types/attack.types'
import type { LogEntry } from '@shared/types/metrics.types'

const config: AttackConfig & { threadId: number; locale: string } = workerData
const provider = new ProviderService(config.locale)
let running = true

parentPort!.on('message', (msg) => {
  if (msg === 'stop') running = false
})

async function run() {
  let count = 0
  const limit = config.requestCount   // 0 = unlimited

  while (running && (limit === 0 || count < limit)) {
    const start = Date.now()
    let status: number | 'ERR' = 'ERR'
    let bytesSent = 0
    let bytesReceived = 0

    try {
      const body = provider.replacePlaceholders(config.body)
      bytesSent = Buffer.byteLength(body)

      const res = await fetch(config.url, {
        method: config.method,
        headers: config.headers,
        body: config.method !== 'GET' ? body : undefined,
      })

      status = res.status
      const resText = await res.text()
      bytesReceived = Buffer.byteLength(resText)
    } catch {
      status = 'ERR'
    }

    const entry: LogEntry = {
      timestamp: Date.now(),
      status,
      responseMs: Date.now() - start,
      bytesSent,
      bytesReceived,
      thread: config.threadId,
    }

    parentPort!.postMessage(entry)
    count++

    if (config.delayMs > 0) await sleep(config.delayMs)
  }

  parentPort!.postMessage({ done: true, threadId: config.threadId })
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

run()
```

**`src/main/services/attacker/metrics.aggregator.ts`**

```typescript
import type { LogEntry, MetricsSnapshot } from '@shared/types/metrics.types'

const ROLLING_WINDOW_MS = 5000

export class MetricsAggregator {
  private entries: LogEntry[] = []

  ingest(entry: LogEntry) {
    this.entries.push(entry)
    const cutoff = Date.now() - ROLLING_WINDOW_MS * 2
    this.entries = this.entries.filter((e) => e.timestamp > cutoff)
  }

  snapshot(): MetricsSnapshot {
    const now = Date.now()
    const windowStart = now - ROLLING_WINDOW_MS
    const recent = this.entries.filter((e) => e.timestamp >= windowStart)
    const all = this.entries

    const success = all.filter((e) => typeof e.status === 'number' && e.status < 300).length
    const client  = all.filter((e) => typeof e.status === 'number' && e.status >= 400 && e.status < 500).length
    const server  = all.filter((e) => typeof e.status === 'number' && e.status >= 500).length
    const errors  = all.filter((e) => e.status === 'ERR').length

    const statusCodes: Record<number, number> = {}
    for (const e of all) {
      if (typeof e.status === 'number') statusCodes[e.status] = (statusCodes[e.status] ?? 0) + 1
    }

    return {
      timestamp: now,
      totalRequests: all.length,
      successCount: success,
      clientErrorCount: client,
      serverErrorCount: server,
      networkErrorCount: errors,
      bytesSent: all.reduce((s, e) => s + e.bytesSent, 0),
      bytesReceived: all.reduce((s, e) => s + e.bytesReceived, 0),
      rps: recent.length / (ROLLING_WINDOW_MS / 1000),
      meanResponseMs: all.length > 0
        ? all.reduce((s, e) => s + e.responseMs, 0) / all.length
        : 0,
      statusCodes,
    }
  }

  reset() { this.entries = [] }
}
```

**`src/main/services/attacker/attacker.service.ts`**

```typescript
import { Worker } from 'worker_threads'
import path from 'path'
import { BrowserWindow } from 'electron'
import { MetricsAggregator } from './metrics.aggregator'
import { IPC } from '@shared/ipc-channels'
import type { AttackConfig } from '@shared/types/attack.types'
import type { LogEntry } from '@shared/types/metrics.types'

const WORKER_PATH = path.join(__dirname, 'request.worker.js')
const METRICS_INTERVAL_MS = 500

export class AttackerService {
  private workers: Worker[] = []
  private aggregator = new MetricsAggregator()
  private metricsTimer?: NodeJS.Timeout
  private window: BrowserWindow

  constructor(win: BrowserWindow) {
    this.window = win
  }

  start(config: AttackConfig, locale: string) {
    this.stop()
    this.aggregator.reset()

    for (let i = 0; i < config.threads; i++) {
      const worker = new Worker(WORKER_PATH, {
        workerData: { ...config, threadId: i, locale },
      })

      worker.on('message', (msg: LogEntry | { done: boolean }) => {
        if ('done' in msg) return
        this.aggregator.ingest(msg)
        this.window.webContents.send(IPC.ATTACK_LOG, msg)
      })

      this.workers.push(worker)
    }

    this.metricsTimer = setInterval(() => {
      this.window.webContents.send(IPC.ATTACK_METRICS, this.aggregator.snapshot())
    }, METRICS_INTERVAL_MS)
  }

  stop() {
    clearInterval(this.metricsTimer)
    for (const w of this.workers) w.postMessage('stop')
    this.workers = []
  }
}
```

---

### 5.5 Template Service

**`src/main/services/template/template.schema.ts`**

```typescript
import { z } from 'zod'

export const TemplateSchema = z.object({
  id:          z.string().uuid(),
  name:        z.string().min(1).max(100),
  description: z.string().optional(),
  url:         z.string().url(),
  method:      z.enum(['GET', 'POST', 'PUT', 'PATCH']),
  headers:     z.record(z.string()),
  body:        z.string(),
  locale:      z.string().default('pt_BR'),
  createdAt:   z.number(),
  updatedAt:   z.number(),
})

export type Template = z.infer<typeof TemplateSchema>
```

**`src/main/services/template/template.service.ts`**

```typescript
import Store from 'electron-store'
import { randomUUID } from 'crypto'
import { TemplateSchema, type Template } from './template.schema'

const store = new Store<{ templates: Template[] }>({
  name: 'templates',
  defaults: { templates: [] },
})

export const templateService = {
  list: (): Template[] => store.get('templates'),

  save(data: Omit<Template, 'id' | 'createdAt' | 'updatedAt'>): Template {
    const now = Date.now()
    const template = TemplateSchema.parse({ ...data, id: randomUUID(), createdAt: now, updatedAt: now })
    store.set('templates', [...store.get('templates'), template])
    return template
  },

  update(id: string, data: Partial<Template>): Template {
    const templates = store.get('templates')
    const idx = templates.findIndex((t) => t.id === id)
    if (idx === -1) throw new Error(`Template ${id} not found`)
    const updated = TemplateSchema.parse({ ...templates[idx], ...data, updatedAt: Date.now() })
    templates[idx] = updated
    store.set('templates', templates)
    return updated
  },

  delete: (id: string) =>
    store.set('templates', store.get('templates').filter((t) => t.id !== id)),
}
```

---

### 5.6 AI Interface + Providers

**`src/main/services/ai/ai.interface.ts`**

```typescript
import type { FormField, FieldMapping } from '@shared/types/field.types'

export interface IAIProvider {
  readonly type: string
  isReady(): Promise<boolean>
  embed(text: string): Promise<number[]>
  mapFields(fields: FormField[]): Promise<FieldMapping[]>
}
```

**`src/main/services/ai/local.provider.ts`**

```typescript
import { pipeline, cos_sim } from '@xenova/transformers'
import type { IAIProvider } from './ai.interface'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { FAKER_CATEGORY_EMBEDDINGS } from './field-mapper'

type EmbedPipeline = Awaited<ReturnType<typeof pipeline>>

export class LocalProvider implements IAIProvider {
  readonly type = 'local'
  private embedder: EmbedPipeline | null = null

  async isReady(): Promise<boolean> {
    try { await this.getEmbedder(); return true }
    catch { return false }
  }

  async embed(text: string): Promise<number[]> {
    const embedder = await this.getEmbedder()
    const output = await embedder(text, { pooling: 'mean', normalize: true })
    return Array.from(output.data as Float32Array)
  }

  async mapFields(fields: FormField[]): Promise<FieldMapping[]> {
    return Promise.all(fields.map(async (field) => {
      const fieldVec = await this.embed(buildDescriptor(field))

      const scored = FAKER_CATEGORY_EMBEDDINGS
        .map(({ placeholder, vector }) => ({ placeholder, confidence: cos_sim(fieldVec, vector) }))
        .sort((a, b) => b.confidence - a.confidence)

      return {
        field,
        placeholder: scored[0].placeholder,
        confidence: scored[0].confidence,
        alternatives: scored.slice(1, 4),
      }
    }))
  }

  private async getEmbedder(): Promise<EmbedPipeline> {
    if (!this.embedder) {
      this.embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        localModelPath: './resources/models',
        cache_dir: false,
      })
    }
    return this.embedder
  }
}

function buildDescriptor(field: FormField): string {
  return [field.label, field.placeholder, field.ariaLabel, field.name, field.type !== 'text' ? field.type : null]
    .filter(Boolean).join(' ')
}
```

**`src/main/services/ai/ollama.provider.ts`**

```typescript
import { Ollama } from 'ollama'
import type { IAIProvider } from './ai.interface'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { FAKER_PLACEHOLDERS } from './field-mapper'

export class OllamaProvider implements IAIProvider {
  readonly type = 'ollama'
  private client: Ollama
  private model: string

  constructor(host = 'http://localhost:11434', model = 'llama3') {
    this.client = new Ollama({ host })
    this.model = model
  }

  async isReady(): Promise<boolean> {
    try { await this.client.list(); return true }
    catch { return false }
  }

  async embed(text: string): Promise<number[]> {
    const res = await this.client.embeddings({ model: this.model, prompt: text })
    return res.embedding
  }

  async mapFields(fields: FormField[]): Promise<FieldMapping[]> {
    const prompt = `Map these HTML form fields to the most appropriate fake data placeholder.
Available placeholders: ${FAKER_PLACEHOLDERS.join(', ')}
Fields: ${JSON.stringify(fields)}
Reply ONLY with JSON: [{ "fieldName": string, "placeholder": string, "confidence": number }]`

    const res = await this.client.generate({ model: this.model, prompt, stream: false })
    const parsed: Array<{ fieldName: string; placeholder: string; confidence: number }> = JSON.parse(res.response)

    return fields.map((field) => {
      const match = parsed.find((p) => p.fieldName === field.name)
      return { field, placeholder: match?.placeholder ?? '{{LOREM_word}}', confidence: match?.confidence ?? 0, alternatives: [] }
    })
  }
}
```

**`src/main/services/ai/claude.provider.ts`**

```typescript
import Anthropic from '@anthropic-ai/sdk'
import type { IAIProvider } from './ai.interface'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { FAKER_PLACEHOLDERS } from './field-mapper'

export class ClaudeProvider implements IAIProvider {
  readonly type = 'claude'
  private client: Anthropic
  private model: string

  constructor(apiKey: string, model = 'claude-sonnet-4-6') {
    this.client = new Anthropic({ apiKey })
    this.model = model
  }

  async isReady(): Promise<boolean> {
    try { await this.client.models.list(); return true }
    catch { return false }
  }

  async embed(_text: string): Promise<number[]> {
    throw new Error('Claude provider does not support raw embeddings — use local or ollama for embed()')
  }

  async mapFields(fields: FormField[]): Promise<FieldMapping[]> {
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: `Map these phishing form fields to faker placeholders.
Available: ${FAKER_PLACEHOLDERS.join(', ')}
Fields: ${JSON.stringify(fields)}
Reply ONLY with JSON: [{ "fieldName": string, "placeholder": string, "confidence": number }]`,
      }],
    })

    const text = res.content[0].type === 'text' ? res.content[0].text : '[]'
    const parsed: Array<{ fieldName: string; placeholder: string; confidence: number }> = JSON.parse(text)

    return fields.map((field) => {
      const match = parsed.find((p) => p.fieldName === field.name)
      return { field, placeholder: match?.placeholder ?? '{{LOREM_word}}', confidence: match?.confidence ?? 0, alternatives: [] }
    })
  }
}
```

---

### 5.7 Field Mapper

**`src/main/services/ai/field-mapper.ts`**

```typescript
/**
 * Static catalog of Faker placeholders with human-readable descriptions.
 * The description is what gets embedded — not the placeholder syntax itself.
 * Add more entries to improve mapping accuracy.
 */
export const FAKER_CATALOG: Array<{ placeholder: string; description: string }> = [
  { placeholder: '{{PERSON_first_name}}',         description: 'first name given name' },
  { placeholder: '{{PERSON_last_name}}',           description: 'last name family name surname' },
  { placeholder: '{{PERSON_full_name}}',           description: 'full name complete name nome completo' },
  { placeholder: '{{INTERNET_email}}',             description: 'email address electronic mail correio' },
  { placeholder: '{{PHONE_number}}',               description: 'phone number telephone mobile celular' },
  { placeholder: '{{LOCATION_street_address}}',    description: 'street address home address endereco' },
  { placeholder: '{{LOCATION_city}}',              description: 'city town municipality cidade' },
  { placeholder: '{{LOCATION_state}}',             description: 'state province region estado' },
  { placeholder: '{{LOCATION_zip_code}}',          description: 'zip code postal code CEP codigo postal' },
  { placeholder: '{{FINANCE_credit_card_number}}', description: 'credit card number cartao de credito' },
  { placeholder: '{{FINANCE_account_number}}',     description: 'bank account number conta bancaria agencia' },
  { placeholder: '{{INTERNET_password}}',          description: 'password secret senha credencial' },
  { placeholder: '{{INTERNET_user_name}}',         description: 'username login user handle usuario' },
  { placeholder: '{{DATE_birth_date}}',            description: 'date of birth birthday data nascimento' },
  { placeholder: '{{FINANCE_amount}}',             description: 'amount value money currency valor' },
  { placeholder: '{{LOREM_sentence}}',             description: 'message comment text observation mensagem' },
  { placeholder: '{{FINANCE_routing_number}}',     description: 'routing number swift code banco' },
  { placeholder: '{{PERSON_cpf}}',                 description: 'CPF documento brasileiro cadastro pessoa fisica' },
]

export const FAKER_PLACEHOLDERS = FAKER_CATALOG.map((c) => c.placeholder)

// Populated at runtime by precomputeEmbeddings() — called once on app startup
export let FAKER_CATEGORY_EMBEDDINGS: Array<{ placeholder: string; vector: number[] }> = []

export async function precomputeEmbeddings(embedFn: (text: string) => Promise<number[]>) {
  FAKER_CATEGORY_EMBEDDINGS = await Promise.all(
    FAKER_CATALOG.map(async ({ placeholder, description }) => ({
      placeholder,
      vector: await embedFn(description),
    }))
  )
}
```

**Startup in `src/main/index.ts`:**

```typescript
import { LocalProvider } from './services/ai/local.provider'
import { precomputeEmbeddings } from './services/ai/field-mapper'

const localProvider = new LocalProvider()

app.whenReady().then(async () => {
  const win = createWindow()
  // Precompute in background — does not block window creation
  precomputeEmbeddings((text) => localProvider.embed(text))
    .then(() => console.log('[AI] Embedding index ready'))
    .catch((e) => console.warn('[AI] Precompute failed:', e))
})
```

---

### 5.8 Genetic Optimizer

**`src/main/services/evolution/genetic.optimizer.ts`**

```typescript
import { BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc-channels'

export interface Individual {
  id: string
  genome: FieldGene[]
  fitness: number
  requestCount: number
  successCount: number
}

export interface FieldGene {
  fieldName: string
  placeholder: string
  alternatives: string[]
}

export interface GenerationReport {
  generation: number
  best: Individual
  worst: Individual
  meanFitness: number
  population: Individual[]
}

const POPULATION_SIZE = 8
const MUTATION_RATE = 0.15
const ELITE_COUNT = 2
const EVAL_REQUESTS_PER_INDIVIDUAL = 20

export class GeneticOptimizer {
  private population: Individual[] = []
  private generation = 0
  private running = false
  private currentIdx = 0
  private win: BrowserWindow

  constructor(win: BrowserWindow) {
    this.win = win
  }

  initialize(fieldAlternatives: Record<string, string[]>) {
    this.generation = 0
    this.currentIdx = 0
    this.population = Array.from({ length: POPULATION_SIZE }, (_, i) => ({
      id: crypto.randomUUID(),
      genome: buildGenome(fieldAlternatives, i),
      fitness: 0,
      requestCount: 0,
      successCount: 0,
    }))
  }

  start() { this.running = true }
  stop()  { this.running = false }

  /** Called by AttackerService per response when evolution is active */
  ingestResponse(status: number | 'ERR') {
    if (!this.running || this.population.length === 0) return

    const ind = this.population[this.currentIdx]
    ind.requestCount++
    if (typeof status === 'number' && status >= 200 && status < 300) ind.successCount++
    ind.fitness = ind.successCount / ind.requestCount

    if (ind.requestCount >= EVAL_REQUESTS_PER_INDIVIDUAL) {
      this.currentIdx++
      if (this.currentIdx >= POPULATION_SIZE) {
        this.evolve()
        this.currentIdx = 0
      }
    }
  }

  /** Returns placeholder map for the current individual — used by request.worker */
  currentGenome(): FieldGene[] {
    return this.population[this.currentIdx]?.genome ?? []
  }

  private evolve() {
    this.generation++
    const sorted = [...this.population].sort((a, b) => b.fitness - a.fitness)

    const report: GenerationReport = {
      generation: this.generation,
      best:  sorted[0],
      worst: sorted[sorted.length - 1],
      meanFitness: sorted.reduce((s, i) => s + i.fitness, 0) / sorted.length,
      population: sorted,
    }

    this.win.webContents.send(IPC.EVOLUTION_UPDATE, report)

    const elites = sorted.slice(0, ELITE_COUNT)
    const matingPool = sorted.slice(0, Math.ceil(POPULATION_SIZE / 2))
    const offspring: Individual[] = []

    while (offspring.length < POPULATION_SIZE - ELITE_COUNT) {
      const p1 = matingPool[Math.floor(Math.random() * matingPool.length)]
      const p2 = matingPool[Math.floor(Math.random() * matingPool.length)]
      offspring.push(mutate(crossover(p1, p2), MUTATION_RATE))
    }

    this.population = [
      ...elites.map((i) => ({ ...i, requestCount: 0, successCount: 0, fitness: 0 })),
      ...offspring,
    ]
  }
}

function buildGenome(alternatives: Record<string, string[]>, seed: number): FieldGene[] {
  return Object.entries(alternatives).map(([fieldName, opts]) => ({
    fieldName,
    placeholder: opts[seed % opts.length] ?? opts[0],
    alternatives: opts,
  }))
}

function crossover(a: Individual, b: Individual): Individual {
  return {
    id: crypto.randomUUID(),
    genome: a.genome.map((gene, i) => (Math.random() > 0.5 ? gene : b.genome[i] ?? gene)),
    fitness: 0, requestCount: 0, successCount: 0,
  }
}

function mutate(ind: Individual, rate: number): Individual {
  return {
    ...ind,
    genome: ind.genome.map((gene) => {
      if (Math.random() > rate || gene.alternatives.length <= 1) return gene
      return { ...gene, placeholder: gene.alternatives[Math.floor(Math.random() * gene.alternatives.length)] }
    }),
  }
}
```

---

## 6. IPC Layer

**`src/main/ipc/attack.ipc.ts`**

```typescript
import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { AttackerService } from '../services/attacker/attacker.service'
import { z } from 'zod'

const AttackConfigSchema = z.object({
  url:          z.string().url(),
  method:       z.enum(['GET', 'POST', 'PUT', 'PATCH']),
  headers:      z.record(z.string()),
  body:         z.string(),
  threads:      z.number().int().min(1).max(50),
  requestCount: z.number().int().min(0),
  delayMs:      z.number().int().min(0),
  proxyUrl:     z.string().optional(),
})

export function registerAttackIPC(attacker: AttackerService, getLocale: () => string) {
  ipcMain.handle(IPC.ATTACK_START, async (_, raw) => {
    attacker.start(AttackConfigSchema.parse(raw), getLocale())
  })
  ipcMain.handle(IPC.ATTACK_STOP, async () => attacker.stop())
}
```

**`src/main/ipc/scraper.ipc.ts`**

```typescript
import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { scrapeFormFields } from '../services/scraper/scraper.service'

export function registerScraperIPC() {
  ipcMain.handle(IPC.SCRAPER_ANALYZE, async (_, url: string) => scrapeFormFields(url))
}
```

**`src/main/ipc/ai.ipc.ts`**

```typescript
import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import type { IAIProvider } from '../services/ai/ai.interface'
import type { FormField } from '@shared/types/field.types'
import type { AIProviderConfig } from '@shared/types/ai.types'

export function registerAIIPC(getProvider: () => IAIProvider, setProvider: (c: AIProviderConfig) => void) {
  ipcMain.handle(IPC.AI_MAP_FIELDS, (_, fields: FormField[]) => getProvider().mapFields(fields))
  ipcMain.handle(IPC.AI_PROVIDER_STATUS, async () => {
    const p = getProvider()
    return { type: p.type, ready: await p.isReady() }
  })
  ipcMain.handle(IPC.AI_SET_PROVIDER, (_, config: AIProviderConfig) => setProvider(config))
}
```

**`src/main/ipc/template.ipc.ts`**

```typescript
import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { templateService } from '../services/template/template.service'

export function registerTemplateIPC() {
  ipcMain.handle(IPC.TEMPLATE_LIST,   () => templateService.list())
  ipcMain.handle(IPC.TEMPLATE_SAVE,   (_, data) => templateService.save(data))
  ipcMain.handle(IPC.TEMPLATE_DELETE, (_, id: string) => templateService.delete(id))
}
```

**`src/main/preload.ts`**

```typescript
import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc-channels'

contextBridge.exposeInMainWorld('api', {
  attack: {
    start: (config: unknown) => ipcRenderer.invoke(IPC.ATTACK_START, config),
    stop:  ()                 => ipcRenderer.invoke(IPC.ATTACK_STOP),
  },
  templates: {
    list:   ()             => ipcRenderer.invoke(IPC.TEMPLATE_LIST),
    save:   (t: unknown)   => ipcRenderer.invoke(IPC.TEMPLATE_SAVE, t),
    delete: (id: string)   => ipcRenderer.invoke(IPC.TEMPLATE_DELETE, id),
  },
  scraper: {
    analyze: (url: string) => ipcRenderer.invoke(IPC.SCRAPER_ANALYZE, url),
  },
  ai: {
    mapFields:   (fields: unknown)  => ipcRenderer.invoke(IPC.AI_MAP_FIELDS, fields),
    setProvider: (config: unknown)  => ipcRenderer.invoke(IPC.AI_SET_PROVIDER, config),
    status:      ()                 => ipcRenderer.invoke(IPC.AI_PROVIDER_STATUS),
  },
  on: {
    metrics: (cb: (s: unknown) => void) => {
      ipcRenderer.on(IPC.ATTACK_METRICS, (_, s) => cb(s))
      return () => ipcRenderer.removeAllListeners(IPC.ATTACK_METRICS)
    },
    log: (cb: (e: unknown) => void) => {
      ipcRenderer.on(IPC.ATTACK_LOG, (_, e) => cb(e))
      return () => ipcRenderer.removeAllListeners(IPC.ATTACK_LOG)
    },
    evolutionUpdate: (cb: (r: unknown) => void) => {
      ipcRenderer.on(IPC.EVOLUTION_UPDATE, (_, r) => cb(r))
      return () => ipcRenderer.removeAllListeners(IPC.EVOLUTION_UPDATE)
    },
  },
})
```

---

## 7. Renderer — React App

### 7.1 Stores (Zustand)

**`src/renderer/src/stores/attack.store.ts`**

```typescript
import { create } from 'zustand'
import type { AttackConfig, AttackStatus } from '@shared/types/attack.types'
import type { MetricsSnapshot, LogEntry } from '@shared/types/metrics.types'

const MAX_LOG = 200
const MAX_HISTORY = 120   // ~60s of 500ms snapshots

interface AttackStore {
  config: Partial<AttackConfig>
  status: AttackStatus
  metrics: MetricsSnapshot | null
  metricsHistory: MetricsSnapshot[]  // for chart
  log: LogEntry[]

  setConfig:    (patch: Partial<AttackConfig>) => void
  setStatus:    (s: AttackStatus) => void
  pushMetrics:  (snap: MetricsSnapshot) => void
  pushLog:      (entry: LogEntry) => void
  clearLog:     () => void
  reset:        () => void
}

export const useAttackStore = create<AttackStore>((set) => ({
  config: { method: 'POST', threads: 5, requestCount: 0, delayMs: 0, headers: {} },
  status: { running: false },
  metrics: null,
  metricsHistory: [],
  log: [],

  setConfig:   (patch)  => set((s) => ({ config: { ...s.config, ...patch } })),
  setStatus:   (status) => set({ status }),
  pushMetrics: (snap)   => set((s) => ({
    metrics: snap,
    metricsHistory: [...s.metricsHistory, snap].slice(-MAX_HISTORY),
  })),
  pushLog:     (entry)  => set((s) => ({ log: [entry, ...s.log].slice(0, MAX_LOG) })),
  clearLog:    ()       => set({ log: [] }),
  reset:       ()       => set({ metrics: null, metricsHistory: [], log: [] }),
}))
```

**`src/renderer/src/stores/settings.store.ts`**

```typescript
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AIProviderConfig } from '@shared/types/ai.types'

interface SettingsStore {
  aiProvider:       AIProviderConfig
  locale:           string
  evolutionEnabled: boolean

  setAIProvider:       (c: AIProviderConfig) => void
  setLocale:           (l: string) => void
  setEvolutionEnabled: (v: boolean) => void
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      aiProvider:       { type: 'local' },
      locale:           'pt_BR',
      evolutionEnabled: false,

      setAIProvider:       (aiProvider)       => set({ aiProvider }),
      setLocale:           (locale)           => set({ locale }),
      setEvolutionEnabled: (evolutionEnabled) => set({ evolutionEnabled }),
    }),
    { name: 'lurebuster-settings' }
  )
)
```

**`src/renderer/src/stores/template.store.ts`**

```typescript
import { create } from 'zustand'
import type { Template } from '@shared/types/template.types'

interface TemplateStore {
  templates:   Template[]
  selected:    Template | null
  setTemplates: (ts: Template[]) => void
  select:      (t: Template | null) => void
}

export const useTemplateStore = create<TemplateStore>((set) => ({
  templates: [],
  selected:  null,
  setTemplates: (templates) => set({ templates }),
  select:       (selected)  => set({ selected }),
}))
```

---

### 7.2 IPC Hooks

**`src/renderer/src/hooks/useAttack.ts`**

```typescript
import { useEffect } from 'react'
import { useAttackStore } from '../stores/attack.store'
import type { MetricsSnapshot, LogEntry } from '@shared/types/metrics.types'

export function useAttack() {
  const store = useAttackStore()

  useEffect(() => {
    const unMetrics = window.api.on.metrics((s) => store.pushMetrics(s as MetricsSnapshot))
    const unLog     = window.api.on.log((e) => store.pushLog(e as LogEntry))
    return () => { unMetrics(); unLog() }
  }, [])

  async function start() {
    store.reset()
    await window.api.attack.start(store.config)
    store.setStatus({ running: true, startedAt: Date.now() })
  }

  async function stop() {
    await window.api.attack.stop()
    store.setStatus({ ...store.status, running: false, stoppedAt: Date.now() })
  }

  return { start, stop, ...store }
}
```

**`src/renderer/src/hooks/useFieldMapper.ts`**

```typescript
import { useState } from 'react'
import type { FormField, FieldMapping } from '@shared/types/field.types'

export function useFieldMapper() {
  const [loading,  setLoading]  = useState(false)
  const [fields,   setFields]   = useState<FormField[]>([])
  const [mappings, setMappings] = useState<FieldMapping[]>([])
  const [error,    setError]    = useState<string | null>(null)

  async function analyze(url: string) {
    setLoading(true)
    setError(null)
    try {
      const f = await window.api.scraper.analyze(url)
      setFields(f as FormField[])
      const m = await window.api.ai.mapFields(f)
      setMappings(m as FieldMapping[])
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  function overrideMapping(fieldName: string, placeholder: string) {
    setMappings((ms) =>
      ms.map((m) => m.field.name === fieldName ? { ...m, placeholder, confidence: 1 } : m)
    )
  }

  return { analyze, loading, fields, mappings, error, overrideMapping }
}
```

**`src/renderer/src/hooks/useEvolution.ts`**

```typescript
import { useEffect, useState } from 'react'
import type { GenerationReport } from '../../../main/services/evolution/genetic.optimizer'

export function useEvolution() {
  const [reports, setReports] = useState<GenerationReport[]>([])
  const [latest,  setLatest]  = useState<GenerationReport | null>(null)

  useEffect(() => {
    return window.api.on.evolutionUpdate((r) => {
      const report = r as GenerationReport
      setLatest(report)
      setReports((rs) => [...rs, report].slice(-50))
    })
  }, [])

  return { reports, latest }
}
```

---

### 7.3 Components

#### `src/renderer/src/components/layout/AppShell.tsx`

```tsx
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AttackPanel }    from '../attack/AttackPanel'
import { FieldMapper }    from '../field-mapper/FieldMapper'
import { LiveMetrics }    from '../metrics/LiveMetrics'
import { EvolutionPanel } from '../evolution/EvolutionPanel'
import { TemplateManager }from '../templates/TemplateManager'
import { Settings }       from '../settings/Settings'

export function AppShell() {
  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 font-sans">
      <Tabs defaultValue="attack" className="flex flex-col w-full">
        <TabsList className="px-4 pt-3 border-b border-zinc-800 bg-zinc-900 rounded-none justify-start h-auto">
          {['attack','fields','metrics','evolution','templates','settings'].map((tab) => (
            <TabsTrigger key={tab} value={tab} className="capitalize">
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="flex-1 overflow-hidden">
          <TabsContent value="attack"    className="h-full p-4 m-0"><AttackPanel /></TabsContent>
          <TabsContent value="fields"    className="h-full p-4 m-0"><FieldMapper /></TabsContent>
          <TabsContent value="metrics"   className="h-full p-4 m-0"><LiveMetrics /></TabsContent>
          <TabsContent value="evolution" className="h-full p-4 m-0"><EvolutionPanel /></TabsContent>
          <TabsContent value="templates" className="h-full p-4 m-0"><TemplateManager /></TabsContent>
          <TabsContent value="settings"  className="h-full p-4 m-0"><Settings /></TabsContent>
        </div>
      </Tabs>
    </div>
  )
}
```

#### `src/renderer/src/components/attack/AttackControls.tsx`

```tsx
import { Button }  from '@/components/ui/button'
import { Slider }  from '@/components/ui/slider'
import { Label }   from '@/components/ui/label'
import { Input }   from '@/components/ui/input'
import { useAttackStore } from '@/stores/attack.store'

interface Props { running: boolean; onStart(): void; onStop(): void }

export function AttackControls({ running, onStart, onStop }: Props) {
  const { config, setConfig } = useAttackStore()

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 space-y-4">
      <div className="space-y-1">
        <Label>Threads: {config.threads}</Label>
        <Slider min={1} max={50} step={1}
          value={[config.threads ?? 5]}
          onValueChange={([v]) => setConfig({ threads: v })} />
      </div>
      <div className="space-y-1">
        <Label>Delay between requests (ms): {config.delayMs}</Label>
        <Slider min={0} max={5000} step={50}
          value={[config.delayMs ?? 0]}
          onValueChange={([v]) => setConfig({ delayMs: v })} />
      </div>
      <div className="space-y-1">
        <Label>Total requests (0 = unlimited)</Label>
        <Input type="number" min={0}
          value={config.requestCount ?? 0}
          onChange={(e) => setConfig({ requestCount: +e.target.value })}
          className="bg-zinc-800 border-zinc-700" />
      </div>
      {running
        ? <Button variant="destructive" className="w-full" onClick={onStop}>Stop Attack</Button>
        : <Button className="w-full bg-red-700 hover:bg-red-600 text-white" onClick={onStart}>Start Attack</Button>
      }
    </div>
  )
}
```

#### `src/renderer/src/components/metrics/LiveMetrics.tsx`

```tsx
import { useAttackStore } from '@/stores/attack.store'
import { RequestRateChart } from './RequestRateChart'
import { StatusPieChart }   from './StatusPieChart'

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-zinc-800 bg-zinc-900 p-3 text-center">
      <p className="text-2xl font-mono font-bold text-emerald-400">{value}</p>
      <p className="text-xs text-zinc-500 mt-1">{label}</p>
    </div>
  )
}

export function LiveMetrics() {
  const { metrics, metricsHistory } = useAttackStore()
  const s = metrics

  if (!s) return (
    <div className="h-full flex items-center justify-center text-zinc-600">
      Start an attack to see live metrics.
    </div>
  )

  const successRate = s.totalRequests > 0
    ? (s.successCount / s.totalRequests * 100).toFixed(1)
    : '0.0'

  return (
    <div className="space-y-4 h-full flex flex-col">
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="Req/s"   value={s.rps.toFixed(1)} />
        <StatCard label="Success" value={`${successRate}%`} />
        <StatCard label="Sent"    value={`${(s.bytesSent / 1024).toFixed(1)}KB`} />
        <StatCard label="Avg RTT" value={`${s.meanResponseMs.toFixed(0)}ms`} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="2xx OK"     value={String(s.successCount)} />
        <StatCard label="4xx Client" value={String(s.clientErrorCount)} />
        <StatCard label="5xx Server" value={String(s.serverErrorCount)} />
      </div>
      <div className="grid grid-cols-2 gap-3 flex-1">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-3">
          <p className="text-xs text-zinc-500 mb-2">Requests/sec over time</p>
          <RequestRateChart history={metricsHistory} />
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900 p-3">
          <p className="text-xs text-zinc-500 mb-2">Status distribution</p>
          <StatusPieChart snapshot={s} />
        </div>
      </div>
    </div>
  )
}
```

#### `src/renderer/src/components/metrics/RequestRateChart.tsx`

```tsx
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import type { MetricsSnapshot } from '@shared/types/metrics.types'

interface Props { history: MetricsSnapshot[] }

export function RequestRateChart({ history }: Props) {
  const data = history.map((s, i) => ({ t: i, rps: +s.rps.toFixed(1) }))

  return (
    <ResponsiveContainer width="100%" height={160}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
        <XAxis dataKey="t" tick={false} />
        <YAxis stroke="#52525b" width={30} />
        <Tooltip
          contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', fontSize: 12 }}
          formatter={(v: number) => [`${v} req/s`, 'Rate']}
        />
        <Line type="monotone" dataKey="rps" stroke="#10b981" dot={false} strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  )
}
```

#### `src/renderer/src/components/metrics/StatusPieChart.tsx`

```tsx
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import type { MetricsSnapshot } from '@shared/types/metrics.types'

const COLORS = { success: '#10b981', client: '#f59e0b', server: '#ef4444', network: '#6b7280' }

interface Props { snapshot: MetricsSnapshot }

export function StatusPieChart({ snapshot: s }: Props) {
  const data = [
    { name: '2xx', value: s.successCount,     color: COLORS.success },
    { name: '4xx', value: s.clientErrorCount,  color: COLORS.client },
    { name: '5xx', value: s.serverErrorCount,  color: COLORS.server },
    { name: 'ERR', value: s.networkErrorCount, color: COLORS.network },
  ].filter((d) => d.value > 0)

  return (
    <ResponsiveContainer width="100%" height={160}>
      <PieChart>
        <Pie data={data} dataKey="value" cx="50%" cy="50%" outerRadius={60}>
          {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
        </Pie>
        <Tooltip
          contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', fontSize: 12 }}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
```

#### `src/renderer/src/components/field-mapper/FieldMapper.tsx`

```tsx
import { useState } from 'react'
import { Button }    from '@/components/ui/button'
import { Input }     from '@/components/ui/input'
import { Loader2 }   from 'lucide-react'
import { useFieldMapper } from '@/hooks/useFieldMapper'
import { FieldRow }  from './FieldRow'

export function FieldMapper() {
  const [url, setUrl] = useState('')
  const { analyze, loading, mappings, error, overrideMapping } = useFieldMapper()

  return (
    <div className="space-y-4 h-full flex flex-col">
      <div className="flex gap-2">
        <Input
          placeholder="https://phishing-site.example/form"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="bg-zinc-900 border-zinc-700"
        />
        <Button onClick={() => analyze(url)} disabled={loading || !url}>
          {loading ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : null}
          Analyze
        </Button>
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <div className="flex-1 overflow-auto space-y-2">
        {mappings.map((m) => (
          <FieldRow key={m.field.name} mapping={m} onOverride={overrideMapping} />
        ))}
        {mappings.length === 0 && !loading && (
          <p className="text-zinc-600 text-sm">Enter a URL and click Analyze to detect form fields.</p>
        )}
      </div>

      {mappings.length > 0 && (
        <Button variant="outline" className="w-full">Apply to Template →</Button>
      )}
    </div>
  )
}
```

#### `src/renderer/src/components/field-mapper/FieldRow.tsx`

```tsx
import { Badge }         from '@/components/ui/badge'
import { ProviderPicker } from './ProviderPicker'
import type { FieldMapping } from '@shared/types/field.types'

interface Props {
  mapping: FieldMapping
  onOverride: (fieldName: string, placeholder: string) => void
}

export function FieldRow({ mapping, onOverride }: Props) {
  const pct = Math.round(mapping.confidence * 100)
  const color = pct >= 80 ? 'text-emerald-400' : pct >= 50 ? 'text-yellow-400' : 'text-red-400'

  return (
    <div className="flex items-center gap-3 rounded border border-zinc-800 bg-zinc-900 px-3 py-2">
      <div className="w-36 shrink-0">
        <p className="text-sm font-medium truncate">{mapping.field.label ?? mapping.field.name}</p>
        <p className="text-xs text-zinc-500">{mapping.field.type}{mapping.field.required ? ' · required' : ''}</p>
      </div>
      <div className="flex-1">
        <ProviderPicker
          value={mapping.placeholder}
          alternatives={mapping.alternatives.map((a) => a.placeholder)}
          onChange={(v) => onOverride(mapping.field.name, v)}
        />
      </div>
      <span className={`text-xs font-mono w-10 text-right shrink-0 ${color}`}>{pct}%</span>
    </div>
  )
}
```

#### `src/renderer/src/components/evolution/EvolutionPanel.tsx`

```tsx
import { useEvolution }     from '@/hooks/useEvolution'
import { GenerationChart }  from './GenerationChart'
import { PopulationTable }  from './PopulationTable'
import { Badge }            from '@/components/ui/badge'

export function EvolutionPanel() {
  const { latest, reports } = useEvolution()

  return (
    <div className="space-y-4 h-full flex flex-col">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-lg font-semibold">Genetic Optimizer</h2>
        {latest ? (
          <>
            <Badge variant="outline">Generation {latest.generation}</Badge>
            <span className="text-sm text-zinc-400">
              Best: <span className="text-emerald-400 font-mono">{(latest.best.fitness * 100).toFixed(1)}%</span>
            </span>
            <span className="text-sm text-zinc-400">
              Mean: <span className="font-mono">{(latest.meanFitness * 100).toFixed(1)}%</span>
            </span>
            <span className="text-sm text-zinc-400">
              Worst: <span className="text-red-400 font-mono">{(latest.worst.fitness * 100).toFixed(1)}%</span>
            </span>
          </>
        ) : (
          <span className="text-sm text-zinc-600">Waiting for first generation…</span>
        )}
      </div>

      <GenerationChart reports={reports} />

      {latest
        ? <PopulationTable individuals={latest.population} />
        : (
          <div className="flex-1 flex items-center justify-center text-zinc-600 text-sm">
            Enable Evolution in Settings, then start an attack.
          </div>
        )
      }
    </div>
  )
}
```

#### `src/renderer/src/components/evolution/GenerationChart.tsx`

```tsx
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts'
import type { GenerationReport } from '../../../../main/services/evolution/genetic.optimizer'

interface Props { reports: GenerationReport[] }

export function GenerationChart({ reports }: Props) {
  const data = reports.map((r) => ({
    gen:   r.generation,
    best:  +(r.best.fitness  * 100).toFixed(1),
    mean:  +(r.meanFitness   * 100).toFixed(1),
    worst: +(r.worst.fitness * 100).toFixed(1),
  }))

  return (
    <div className="rounded border border-zinc-800 bg-zinc-900 p-3">
      <p className="text-xs text-zinc-500 mb-2">Bypass Rate per Generation (%)</p>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis dataKey="gen" stroke="#52525b" label={{ value: 'Generation', position: 'insideBottom', offset: -2, fill: '#71717a' }} />
          <YAxis domain={[0, 100]} stroke="#52525b" unit="%" />
          <Tooltip
            contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', fontSize: 12 }}
            formatter={(v: number) => [`${v}%`]}
          />
          <Legend />
          <Line type="monotone" dataKey="best"  name="Best"  stroke="#10b981" dot={false} strokeWidth={2} />
          <Line type="monotone" dataKey="mean"  name="Mean"  stroke="#f59e0b" dot={false} strokeWidth={2} />
          <Line type="monotone" dataKey="worst" name="Worst" stroke="#ef4444" dot={false} strokeWidth={1} strokeDasharray="4 2" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
```

#### `src/renderer/src/components/evolution/PopulationTable.tsx`

```tsx
import type { Individual } from '../../../../main/services/evolution/genetic.optimizer'

interface Props { individuals: Individual[] }

export function PopulationTable({ individuals }: Props) {
  return (
    <div className="rounded border border-zinc-800 bg-zinc-900 overflow-auto flex-1">
      <table className="w-full text-xs font-mono">
        <thead className="border-b border-zinc-800 text-zinc-500 sticky top-0 bg-zinc-900">
          <tr>
            <th className="px-3 py-2 text-left">Rank</th>
            <th className="px-3 py-2 text-left">ID</th>
            <th className="px-3 py-2 text-left">Fitness</th>
            <th className="px-3 py-2 text-left">Req</th>
            <th className="px-3 py-2 text-left">Genome (first 3 genes)</th>
          </tr>
        </thead>
        <tbody>
          {individuals.map((ind, i) => (
            <tr key={ind.id}
              className={`border-t border-zinc-800 ${i === 0 ? 'bg-emerald-950/40' : ''}`}>
              <td className="px-3 py-1.5 text-zinc-500">#{i + 1}</td>
              <td className="px-3 py-1.5 text-zinc-500">{ind.id.slice(-6)}</td>
              <td className="px-3 py-1.5">
                <span className={
                  ind.fitness >= 0.8 ? 'text-emerald-400' :
                  ind.fitness >= 0.5 ? 'text-yellow-400' :
                  'text-red-400'
                }>
                  {(ind.fitness * 100).toFixed(1)}%
                </span>
              </td>
              <td className="px-3 py-1.5 text-zinc-500">{ind.requestCount}</td>
              <td className="px-3 py-1.5 text-zinc-400 truncate max-w-xs">
                {ind.genome.slice(0, 3).map((g) => g.placeholder).join(' · ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

#### `src/renderer/src/components/settings/AISettings.tsx`

```tsx
import { useSettingsStore }  from '@/stores/settings.store'
import { Label }             from '@/components/ui/label'
import { Input }             from '@/components/ui/input'
import { Switch }            from '@/components/ui/switch'
import type { AIProviderType } from '@shared/types/ai.types'

const PROVIDERS: Array<{ value: AIProviderType; label: string; description: string }> = [
  { value: 'local',  label: 'Offline — Transformer.js', description: 'No internet required. 23MB model bundled. Uses all-MiniLM-L6-v2.' },
  { value: 'ollama', label: 'Ollama (local LLM)',        description: 'Requires a running Ollama instance on your machine.' },
  { value: 'claude', label: 'Claude API',                description: 'Best mapping quality. Requires Anthropic API key.' },
]

export function AISettings() {
  const { aiProvider, setAIProvider, evolutionEnabled, setEvolutionEnabled } = useSettingsStore()

  return (
    <div className="space-y-6 max-w-lg">
      <div>
        <h3 className="text-sm font-semibold mb-3 text-zinc-300">AI Provider for Field Mapping</h3>
        <div className="space-y-2">
          {PROVIDERS.map((p) => (
            <label key={p.value}
              className={`flex items-start gap-3 rounded border p-3 cursor-pointer transition-colors
                ${aiProvider.type === p.value
                  ? 'border-emerald-600 bg-emerald-950/30'
                  : 'border-zinc-800 hover:border-zinc-600'
                }`}
            >
              <input type="radio" value={p.value}
                checked={aiProvider.type === p.value}
                onChange={() => setAIProvider({ ...aiProvider, type: p.value })}
                className="mt-0.5 accent-emerald-500"
              />
              <div>
                <p className="text-sm font-medium">{p.label}</p>
                <p className="text-xs text-zinc-500">{p.description}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {aiProvider.type === 'ollama' && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Ollama URL</Label>
            <Input value={aiProvider.ollamaUrl ?? 'http://localhost:11434'}
              onChange={(e) => setAIProvider({ ...aiProvider, ollamaUrl: e.target.value })}
              className="bg-zinc-900 border-zinc-700" />
          </div>
          <div className="space-y-1">
            <Label>Model name</Label>
            <Input value={aiProvider.ollamaModel ?? 'llama3'}
              onChange={(e) => setAIProvider({ ...aiProvider, ollamaModel: e.target.value })}
              className="bg-zinc-900 border-zinc-700" />
          </div>
        </div>
      )}

      {aiProvider.type === 'claude' && (
        <div className="space-y-1">
          <Label>Anthropic API Key</Label>
          <Input type="password" value={aiProvider.claudeApiKey ?? ''}
            onChange={(e) => setAIProvider({ ...aiProvider, claudeApiKey: e.target.value })}
            className="bg-zinc-900 border-zinc-700" />
        </div>
      )}

      <div className="flex items-start gap-3 rounded border border-zinc-800 p-3">
        <Switch checked={evolutionEnabled} onCheckedChange={setEvolutionEnabled} className="mt-0.5" />
        <div>
          <p className="text-sm font-medium">Genetic Evolution</p>
          <p className="text-xs text-zinc-500 mt-0.5">
            Automatically evolves payload variations over generations to maximize the bypass rate (2xx responses).
            Uses Module 05 — Genetic Algorithms.
          </p>
        </div>
      </div>
    </div>
  )
}
```

---

## 8. AI Integration Detail

### Step-by-step: Semantic Field Mapping

```
1. User enters URL → clicks "Analyze"

2. scraper.service.ts
   ├── net.request() fetches raw HTML
   ├── Regex extracts all <input> elements
   ├── Parses: name, id, type, placeholder, aria-label
   └── Correlates <label for="X"> text → field.label

3. App startup (one-time, background)
   └── precomputeEmbeddings():
       For each of 18 FAKER_CATALOG entries:
         embed("first name given name") → float32[384]
       Stored in FAKER_CATEGORY_EMBEDDINGS[]

4. local.provider.ts → mapFields(fields)
   For each form field:
   ├── buildDescriptor(field):
   │     "Nome Completo nome completo text"
   │     (label + placeholder + ariaLabel + name + type)
   ├── embed(descriptor) → float32[384] via all-MiniLM-L6-v2
   ├── cos_sim(fieldVec, each categoryVec) → scored list
   └── Returns: { placeholder, confidence, alternatives[3] }

5. FieldMapper UI
   ├── Each field shown with: label, type, AI suggestion, confidence %
   ├── Green ≥80%, Yellow 50–79%, Red <50%
   ├── Click to open ProviderPicker with top-4 alternatives
   └── "Apply to Template" → builds template body JSON

6. Why this works on Portuguese pages:
   The model is multilingual — "Nome Completo" and "full name"
   produce vectors close enough for correct matching.
   FAKER_CATALOG descriptions include Portuguese terms for this reason.
```

### Model: `all-MiniLM-L6-v2`

| Property | Value |
|---|---|
| Size | ~22.7MB |
| Embedding dim | 384 |
| Languages | Multilingual (incl. Portuguese) |
| CPU inference (short string) | <100ms |
| Used in course | Module 10 — RAG & Embeddings |
| Bundled? | Yes — `resources/models/all-MiniLM-L6-v2/` |

---

## 9. Genetic Algorithm Detail

### Full Lifecycle

```
INITIALIZATION (once per attack with evolution enabled)
  For each ambiguous field (confidence < 0.85):
    gene pool = top-4 AI alternatives
  Build N=8 individuals with different placeholder combos:
    Individual 0: [pool[0], pool[0], pool[0], ...]
    Individual 1: [pool[1], pool[0], pool[1], ...]
    ...seeded by index mod pool size

EVALUATION PHASE (interleaved with flood)
  Current individual used for all requests
  After 20 requests → fitness = (2xx count) / 20
  Advance to next individual
  After all 8 evaluated → trigger evolve()

EVOLUTION (per generation)
  1. Sort population by fitness descending
  2. Emit GenerationReport via IPC → chart updates
  3. Elite (top 2): survive unchanged, reset counters
  4. Mating pool: top 4
  5. Breed 6 offspring:
     crossover(parent1, parent2): each gene randomly from p1 or p2
     mutate(child, 0.15): 15% chance each gene → random from alternatives
  6. New population = elites + offspring → repeat evaluation

CONVERGENCE
  Population converges when best fitness stabilizes across generations.
  User sees in chart: best/mean/worst lines flatten → optimal payload found.
```

### Fitness Function

```
fitness = (2xx responses) / (total responses in evaluation window)

Signal semantics:
  2xx → server accepted the payload (fake data was plausible)
  4xx → server rejected payload (validation failed — bad fake data)
  5xx → server error (not about data quality)
  ERR → network error (excluded from fitness calculation)

Evolutionary pressure:
  Individuals whose placeholders generate more plausible data
  (matching expected format, locale, length) → higher fitness → survive.
  GA learns, e.g., that {{PERSON_cpf}} passes a Brazilian CPF validator
  while {{LOREM_word}} would return 422.
```

---

## 10. Build & Packaging

**`electron-builder.yml`**

```yaml
appId: com.lurebuster.v2
productName: LureBuster
copyright: Apache 2.0

directories:
  output: dist-electron

files:
  - '!src/**'
  - '!*.config.*'
  - '!.eslintrc*'
  - '!README*'

extraResources:
  - from: resources/models
    to: models
  - from: templates
    to: templates

win:
  target: nsis
  icon: resources/icon.ico
  artifactName: LureBuster-${version}-setup.exe

mac:
  target: dmg
  icon: resources/icon.icns
  artifactName: LureBuster-${version}.dmg

linux:
  target: AppImage
  icon: resources/icon.png
  artifactName: LureBuster-${version}.AppImage
```

**`package.json` scripts**

```json
{
  "scripts": {
    "dev":        "electron-vite dev",
    "build":      "electron-vite build",
    "package":    "electron-vite build && electron-builder",
    "test":       "vitest run src/main/services",
    "test:watch": "vitest src/main/services",
    "lint":       "eslint src --ext .ts,.tsx",
    "typecheck":  "tsc --noEmit"
  }
}
```

---

## 11. Implementation Phases

### Phase 1 — Scaffold (Days 1–2)
- [ ] `npm create @quick-start/electron lurebuster-v2 -- --template react-ts`
- [ ] Configure `electron.vite.config.ts` with path aliases
- [ ] Install all dependencies (see Section 1)
- [ ] Configure Tailwind CSS + shadcn/ui init
- [ ] Add all shadcn components
- [ ] Write `src/shared/ipc-channels.ts` and all `shared/types/*.ts`
- [ ] Implement `preload.ts` with full `contextBridge` API
- [ ] Implement all 3 Zustand stores (attack, template, settings)
- [ ] Implement `AppShell` with 6 tabs (empty content)
- [ ] Verify: app opens, tabs switch, HMR works, IPC calls don't throw

### Phase 2 — Core Flood Engine (Days 3–5)
- [ ] `placeholder.parser.ts` — regex + `parsePlaceholder()` + `MODULE_MAP`
- [ ] `provider.service.ts` — `replacePlaceholders()`, `getAvailablePlaceholders()`
- [ ] `request.worker.ts` — Worker Thread loop with undici fetch
- [ ] `metrics.aggregator.ts` — rolling window stats, `snapshot()`
- [ ] `attacker.service.ts` — spawn workers, aggregate, stream via IPC
- [ ] `attack.ipc.ts` — register start/stop handlers with Zod validation
- [ ] `template.schema.ts` + `template.service.ts` — CRUD with electron-store
- [ ] `template.ipc.ts`
- [ ] Verify: start attack against test API → see log entries in console → stop

### Phase 3 — UI (Days 6–8)
- [ ] `AttackPanel`, `TargetForm`, `AttackControls`, `ActivityLog`
- [ ] `LiveMetrics` — 6 stat cards
- [ ] `RequestRateChart` — recharts line from `metricsHistory`
- [ ] `StatusPieChart` — recharts pie for 2xx/4xx/5xx/ERR
- [ ] `TemplateManager` — list, select, delete
- [ ] `TemplateEditor` — JSON textarea + form fields for metadata
- [ ] `useAttack` hook — wire IPC events to store
- [ ] Verify: full attack visible in UI, charts update in real-time

### Phase 4 — AI Layer (Days 9–12)
- [ ] Download `all-MiniLM-L6-v2` into `resources/models/` (from HuggingFace)
- [ ] `ai.interface.ts` — `IAIProvider` contract
- [ ] `field-mapper.ts` — `FAKER_CATALOG` (18+ entries with PT-BR terms)
- [ ] `local.provider.ts` — Transformer.js embed + cosine similarity mapping
- [ ] Wire `precomputeEmbeddings()` call in `src/main/index.ts`
- [ ] `scraper.service.ts` — fetch + regex HTML parser
- [ ] `scraper.ipc.ts` + `ai.ipc.ts`
- [ ] `FieldMapper`, `FieldRow`, `ProviderPicker` components
- [ ] `useFieldMapper` hook
- [ ] `AISettings` component (provider toggle + config inputs)
- [ ] `ollama.provider.ts`
- [ ] `claude.provider.ts`
- [ ] Verify: enter a URL → fields detected → AI confidence scores visible → override works

### Phase 5 — Genetic Algorithm (Days 13–16)
- [ ] `genetic.optimizer.ts` — full GA: initialize, ingestResponse, evolve, crossover, mutate
- [ ] Wire `GeneticOptimizer` into `attacker.service.ts` when `evolutionEnabled`
- [ ] IPC channels for evolution start/stop/update
- [ ] `EvolutionPanel`, `GenerationChart`, `PopulationTable` components
- [ ] `useEvolution` hook
- [ ] `Switch` in AISettings to enable evolution
- [ ] Verify: start attack with evolution → generation chart updates → population table shows fitness ranking

### Phase 6 — Polish & Package (Days 17–20)
- [ ] Proxy support via undici `ProxyAgent` in `request.worker.ts`
- [ ] `ProxySettings` component
- [ ] Locale selector dropdown (pt_BR / en_US / es_ES / de_DE)
- [ ] Default template JSON files (generic + BR bank phishing)
- [ ] `electron-builder.yml` with model + templates bundled
- [ ] App icon (`.ico`, `.icns`, `.png`)
- [ ] `npm run package` → verify `.exe` / `.dmg` includes bundled model
- [ ] README with ethical use disclaimer
- [ ] Final: clean install test on fresh machine

---

## Design Principles Applied

| Principle | Concrete implementation |
|---|---|
| **KISS** | Each file does one thing. No God classes. `attacker.service.ts` orchestrates but does not generate data. `provider.service.ts` generates data but does not send requests. |
| **DRY** | `ipc-channels.ts` = single source of truth for all channel strings. `IAIProvider` = one interface, zero duplicated mapping logic. `FAKER_CATALOG` = one place to add/remove placeholder options. |
| **Strategy Pattern** | `IAIProvider` — swap `LocalProvider` / `OllamaProvider` / `ClaudeProvider` at runtime with zero changes to callers. |
| **Separation of Concerns** | Main process: I/O, computation, persistence. Renderer: UI, state. Worker threads: network. IPC: the only bridge between them. |
| **Single Source of Truth** | Zustand stores own all UI state. IPC events only invoke store actions — never touch DOM directly. |
| **Fail Fast** | Zod validates every IPC payload at the boundary. Invalid `AttackConfig` throws before a single worker is spawned. |
| **No premature abstraction** | No `BaseProvider<T>`, no generic repositories. Each service is concrete. Three providers share an interface, not a base class. |
| **Open/Closed** | Adding a 4th AI provider (e.g. `OpenAIProvider`) requires implementing `IAIProvider` and registering it in `AISettings` — nothing else changes. |
