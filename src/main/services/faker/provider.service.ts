import { Faker, allLocales } from '@faker-js/faker'
import { PLACEHOLDER_RE, parsePlaceholder, ALLOWED_MODULES } from './placeholder.parser'

export interface PlaceholderEntry {
  key: string
  preview: string
}

export interface PlaceholderGroup {
  module: string
  entries: PlaceholderEntry[]
}

export class ProviderService {
  private faker: Faker

  constructor(locale = 'pt_BR') {
    this.faker = this.buildFaker(locale)
  }

  setLocale(locale: string) {
    this.faker = this.buildFaker(locale)
  }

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
      const inner = raw.slice(2, -2).trim()

      // Locale-specific identifiers not covered by faker
      if (inner === 'PERSON_cpf')  return this.generateCPF()
      if (inner === 'PERSON_cnpj') return this.generateCNPJ()

      // SELECT_RANDOM:opt1|opt2|opt3 — pick a random option from the pipe-separated list
      if (inner.startsWith('SELECT_RANDOM:')) {
        const opts = inner.slice('SELECT_RANDOM:'.length).split('|').filter(Boolean)
        if (opts.length > 0) return opts[Math.floor(Math.random() * opts.length)]
        return raw
      }

      // NUMBER_int:min,max — integer with optional bounds
      if (inner.startsWith('NUMBER_int:')) {
        const [minStr, maxStr] = inner.slice('NUMBER_int:'.length).split(',')
        const min = parseInt(minStr, 10)
        const max = parseInt(maxStr, 10)
        return String(this.faker.number.int({ min: isNaN(min) ? 1 : min, max: isNaN(max) ? 99999 : max }))
      }

      // NUMBER_float:decimals — float with optional decimal places
      if (inner.startsWith('NUMBER_float:')) {
        const dec = parseInt(inner.slice('NUMBER_float:'.length), 10)
        return String(this.faker.number.float({ fractionDigits: isNaN(dec) ? 2 : dec }))
      }

      const { module, method } = parsePlaceholder(raw)
      if (!ALLOWED_MODULES.has(module)) return raw
      const fakerAny = this.faker as unknown as Record<string, Record<string, unknown>>
      const mod = fakerAny[module]
      if (!mod) return raw
      const fn = mod[method]
      if (typeof fn !== 'function') return raw
      return String((fn as Function).call(mod))
    } catch {
      return raw
    }
  }

  listPlaceholders(): PlaceholderGroup[] {
    const groups: PlaceholderGroup[] = []
    const fakerAny = this.faker as unknown as Record<string, Record<string, unknown>>

    for (const module of ALLOWED_MODULES) {
      const obj = fakerAny[module]
      if (!obj) continue
      const entries: PlaceholderEntry[] = []
      for (const key of Object.keys(obj)) {
        if (typeof obj[key] !== 'function') continue
        const placeholder = `{{${module.toUpperCase()}_${toSnakeCase(key)}}}`
        let preview = ''
        try { preview = String((obj[key] as (...args: unknown[]) => unknown).call(obj)) } catch { preview = '—' }
        entries.push({ key: placeholder, preview })
      }
      if (entries.length > 0) groups.push({ module, entries })
    }

    // Special / custom generators
    groups.push({
      module: 'special',
      entries: [
        { key: '{{PERSON_cpf}}',               preview: this.generateCPF() },
        { key: '{{PERSON_cnpj}}',              preview: this.generateCNPJ() },
        { key: '{{SELECT_RANDOM:opt1|opt2}}',  preview: 'opt1 or opt2  (edit options after :)' },
        { key: '{{NUMBER_int:1,100}}',         preview: String(this.faker.number.int({ min: 1, max: 100 })) },
        { key: '{{NUMBER_float:2}}',           preview: String(this.faker.number.float({ fractionDigits: 2 })) },
      ],
    })

    return groups
  }

  getAvailablePlaceholders(): string[] {
    const result: string[] = []
    const fakerAny = this.faker as unknown as Record<string, Record<string, unknown>>
    for (const module of ALLOWED_MODULES) {
      const obj = fakerAny[module]
      if (!obj) continue
      for (const key of Object.keys(obj)) {
        if (typeof obj[key] === 'function') {
          result.push(`{{${module.toUpperCase()}_${toSnakeCase(key)}}}`)
        }
      }
    }
    return result
  }

  private generateCPF(): string {
    const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
    const c1 = 11 - (d.reduce((s, v, i) => s + v * (10 - i), 0) % 11)
    const dig1 = c1 >= 10 ? 0 : c1
    const c2 = 11 - ([...d, dig1].reduce((s, v, i) => s + v * (11 - i), 0) % 11)
    const dig2 = c2 >= 10 ? 0 : c2
    return `${d.slice(0,3).join('')}.${d.slice(3,6).join('')}.${d.slice(6,9).join('')}-${dig1}${dig2}`
  }

  private generateCNPJ(): string {
    const d = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10))
    const w1 = [5,4,3,2,9,8,7,6,5,4,3,2]
    const c1 = 11 - (d.reduce((s, v, i) => s + v * w1[i], 0) % 11)
    const dig1 = c1 >= 10 ? 0 : c1
    const w2 = [6,5,4,3,2,9,8,7,6,5,4,3,2]
    const c2 = 11 - ([...d, dig1].reduce((s, v, i) => s + v * w2[i], 0) % 11)
    const dig2 = c2 >= 10 ? 0 : c2
    const n = [...d, dig1, dig2]
    return `${n.slice(0,2).join('')}.${n.slice(2,5).join('')}.${n.slice(5,8).join('')}/${n.slice(8,12).join('')}-${n[12]}${n[13]}`
  }

  private buildFaker(locale: string): Faker {
    const localeKey = locale.replace('-', '_') as keyof typeof allLocales
    const localeData = allLocales[localeKey] ?? allLocales['pt_BR']
    return new Faker({ locale: [localeData, allLocales.en] as never })
  }
}

function toSnakeCase(str: string) {
  return str.replace(/([A-Z])/g, '_$1').toLowerCase()
}
