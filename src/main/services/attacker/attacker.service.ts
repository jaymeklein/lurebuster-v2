import { Worker } from 'worker_threads'
import path from 'path'
import { BrowserWindow } from 'electron'
import { MetricsAggregator } from './metrics.aggregator'
import { GeneticOptimizer } from '../evolution/genetic.optimizer'
import { IPC } from '@shared/ipc-channels'
import type { AttackConfig } from '@shared/types/attack.types'
import type { LogEntry } from '@shared/types/metrics.types'
import type { FieldMapping } from '@shared/types/field.types'

const WORKER_PATH = path.join(__dirname, 'worker.js')
const METRICS_INTERVAL_MS = 500

export class AttackerService {
  private workers: Worker[] = []
  private aggregator = new MetricsAggregator()
  private metricsTimer?: NodeJS.Timeout
  private optimizer: GeneticOptimizer | null = null
  private window: BrowserWindow

  constructor(win: BrowserWindow) {
    this.window = win
    this.optimizer = new GeneticOptimizer(win)
  }

  start(config: AttackConfig, locale: string, evolutionOpts?: {
    enabled: boolean
    mappings: FieldMapping[]
  }) {
    this.stop()
    this.aggregator.reset()

    if (evolutionOpts?.enabled && this.optimizer) {
      const alternatives: Record<string, string[]> = {}
      for (const m of evolutionOpts.mappings) {
        alternatives[m.field.name] = [m.placeholder, ...m.alternatives.map((a) => a.placeholder)]
      }
      this.optimizer.initialize(alternatives)
      this.optimizer.start()
    }

    for (let i = 0; i < config.threads; i++) {
      const worker = new Worker(WORKER_PATH, {
        workerData: { ...config, threadId: i, locale },
      })

      worker.on('message', (msg: LogEntry | { done: boolean; threadId: number } | { type: 'proxyDead' }) => {
        if ('type' in msg && msg.type === 'proxyDead') {
          this.stop()
          if (!this.window.isDestroyed()) {
            this.window.webContents.send(IPC.ATTACK_PROXY_DEAD)
          }
          return
        }
        if ('done' in msg) return
        const entry = msg as LogEntry

        this.aggregator.ingest(entry)
        this.window.webContents.send(IPC.ATTACK_LOG, entry)

        if (evolutionOpts?.enabled && this.optimizer?.isRunning()) {
          const prevGenome = this.optimizer.currentGenome()
          this.optimizer.ingestResponse(entry.status)
          const nextGenome = this.optimizer.currentGenome()
          if (nextGenome !== prevGenome && nextGenome.length > 0) {
            const updatedBody = applyGenomeToBody(config.body, nextGenome.map((g) => ({
              name: g.fieldName,
              placeholder: g.placeholder,
            })))
            for (const w of this.workers) {
              w.postMessage({ type: 'setBody', body: updatedBody })
            }
          }
        }
      })

      worker.on('error', (err) => {
        console.error(`[Worker ${i}] Error:`, err)
      })

      this.workers.push(worker)
    }

    this.metricsTimer = setInterval(() => {
      if (!this.window.isDestroyed()) {
        this.window.webContents.send(IPC.ATTACK_METRICS, this.aggregator.snapshot())
      }
    }, METRICS_INTERVAL_MS)
  }

  stop() {
    clearInterval(this.metricsTimer)
    this.optimizer?.stop()
    for (const w of this.workers) {
      w.postMessage('stop')
    }
    this.workers = []
  }
}

function applyGenomeToBody(body: string, genes: Array<{ name: string; placeholder: string }>): string {
  try {
    const obj = JSON.parse(body)
    for (const gene of genes) {
      if (gene.name in obj) {
        obj[gene.name] = gene.placeholder
      }
    }
    return JSON.stringify(obj)
  } catch {
    return body
  }
}
