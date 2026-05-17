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
  isRunning() { return this.running }

  ingestResponse(status: number | 'ERR') {
    if (!this.running || this.population.length === 0) return

    const ind = this.population[this.currentIdx]
    if (!ind) return

    ind.requestCount++
    if (typeof status === 'number' && status >= 200 && status < 300) {
      ind.successCount++
    }
    ind.fitness = ind.successCount / ind.requestCount

    if (ind.requestCount >= EVAL_REQUESTS_PER_INDIVIDUAL) {
      this.currentIdx++
      if (this.currentIdx >= POPULATION_SIZE) {
        this.evolve()
        this.currentIdx = 0
      }
    }
  }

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

    if (!this.win.isDestroyed()) {
      this.win.webContents.send(IPC.EVOLUTION_UPDATE, report)
    }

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
    genome: a.genome.map((gene, i) => (Math.random() > 0.5 ? gene : (b.genome[i] ?? gene))),
    fitness: 0,
    requestCount: 0,
    successCount: 0,
  }
}

function mutate(ind: Individual, rate: number): Individual {
  return {
    ...ind,
    genome: ind.genome.map((gene) => {
      if (Math.random() > rate || gene.alternatives.length <= 1) return gene
      return {
        ...gene,
        placeholder: gene.alternatives[Math.floor(Math.random() * gene.alternatives.length)],
      }
    }),
  }
}
