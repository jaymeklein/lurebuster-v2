import type { FormField, FieldMapping } from '@shared/types/field.types'

export interface ParsedCurl {
  url: string
  method: string
  headers: Record<string, string>
  body: string
  contentType: string
}

export interface BodyField {
  name: string
  sampleValue: string
}

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

function tokenize(raw: string): string[] {
  const s = raw.replace(/\\\r?\n/g, ' ')
  const tokens: string[] = []
  let i = 0

  while (i < s.length) {
    while (i < s.length && /[ \t\r\n]/.test(s[i])) i++
    if (i >= s.length) break

    let tok = ''

    if (s[i] === '$' && s[i + 1] === "'") {
      // ANSI-C $'...' quoting (common in curl exports from browsers)
      i += 2
      while (i < s.length && s[i] !== "'") {
        if (s[i] === '\\') {
          i++
          switch (s[i]) {
            case 'n': tok += '\n'; break
            case 'r': tok += '\r'; break
            case 't': tok += '\t'; break
            default: tok += s[i] ?? ''
          }
        } else {
          tok += s[i]
        }
        i++
      }
      i++ // closing '
    } else if (s[i] === "'") {
      i++
      while (i < s.length && s[i] !== "'") tok += s[i++]
      i++
    } else if (s[i] === '"') {
      i++
      while (i < s.length && s[i] !== '"') {
        if (s[i] === '\\' && i + 1 < s.length) { i++; tok += s[i] } else tok += s[i]
        i++
      }
      i++
    } else {
      while (i < s.length && !/[ \t\r\n]/.test(s[i])) {
        if (s[i] === '\\' && i + 1 < s.length) { i++; tok += s[i] } else tok += s[i]
        i++
      }
    }

    if (tok.length > 0) tokens.push(tok)
  }

  return tokens
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

const BODYLESS_FLAGS = new Set([
  '--compressed', '-L', '--location', '-k', '--insecure',
  '-s', '--silent', '-i', '--include', '-v', '--verbose',
  '--http1.1', '--http2', '-G', '--get', '--no-keepalive',
  '-4', '--ipv4', '-6', '--ipv6', '-f', '--fail', '-I', '--head',
])

const SKIP_VALUE_FLAGS = new Set([
  '-o', '--output', '-m', '--max-time', '--connect-timeout',
  '--max-filesize', '-e', '--referer', '--limit-rate',
  '--cacert', '--capath', '--cert', '--key', '--pass',
  '-w', '--write-out', '--resolve', '--dns-servers',
])

export function parseCurl(input: string): ParsedCurl {
  const tokens = tokenize(input.trim())
  let i = 0
  if (tokens[0]?.toLowerCase() === 'curl') i++

  const result: ParsedCurl = { url: '', method: '', headers: {}, body: '', contentType: '' }
  const bodyParts: string[] = []

  while (i < tokens.length) {
    const t = tokens[i]

    if (t === '-X' || t === '--request') {
      result.method = tokens[++i]?.toUpperCase() ?? ''
    } else if (t.startsWith('--request=')) {
      result.method = t.slice('--request='.length).toUpperCase()
    } else if (t === '-H' || t === '--header') {
      parseHeader(tokens[++i] ?? '', result)
    } else if (t.startsWith('--header=')) {
      parseHeader(t.slice('--header='.length), result)
    } else if (t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-binary' || t === '--data-ascii') {
      bodyParts.push(tokens[++i] ?? '')
    } else if (t === '--data-urlencode') {
      bodyParts.push(tokens[++i] ?? '')
    } else if (t === '-b' || t === '--cookie') {
      result.headers['Cookie'] = tokens[++i] ?? ''
    } else if (t === '-u' || t === '--user') {
      result.headers['Authorization'] = 'Basic ' + btoa(tokens[++i] ?? '')
    } else if (t === '-A' || t === '--user-agent') {
      result.headers['User-Agent'] = tokens[++i] ?? ''
    } else if (t === '-x' || t === '--proxy' || t === '--proxy-user') {
      i++ // skip value
    } else if (BODYLESS_FLAGS.has(t)) {
      // no value to consume
    } else if (SKIP_VALUE_FLAGS.has(t)) {
      i++ // skip value
    } else if (!t.startsWith('-')) {
      result.url = t
    }

    i++
  }

  if (bodyParts.length > 0) {
    result.body = bodyParts.join('&')
    if (!result.method) result.method = 'POST'
  }

  if (!result.method) result.method = result.body ? 'POST' : 'GET'

  if (!result.contentType) {
    if (result.body.trimStart().startsWith('{') || result.body.trimStart().startsWith('[')) {
      result.contentType = 'application/json'
    } else if (result.body.includes('=')) {
      result.contentType = 'application/x-www-form-urlencoded'
    }
  }

  return result
}

function parseHeader(raw: string, result: ParsedCurl): void {
  const idx = raw.indexOf(':')
  if (idx <= 0) return
  const name  = raw.slice(0, idx).trim()
  const value = raw.slice(idx + 1).trim()
  result.headers[name] = value
  if (name.toLowerCase() === 'content-type') {
    result.contentType = value.split(';')[0].trim()
  }
}

// ---------------------------------------------------------------------------
// Field extraction
// ---------------------------------------------------------------------------

export function extractBodyFields(body: string, contentType: string): BodyField[] {
  if (!body) return []
  const ct = contentType.toLowerCase()

  if (ct.includes('json') || body.trimStart().startsWith('{')) {
    try {
      return flattenJson(JSON.parse(body), '')
    } catch {
      return []
    }
  }

  if (ct.includes('urlencoded') || (body.includes('=') && !body.trimStart().startsWith('{'))) {
    try {
      return body.split('&').flatMap((part) => {
        const eq = part.indexOf('=')
        if (eq < 0) return []
        return [{ name: decodeURIComponent(part.slice(0, eq)), sampleValue: decodeURIComponent(part.slice(eq + 1)) }]
      })
    } catch {
      return []
    }
  }

  return []
}

function flattenJson(obj: unknown, prefix: string): BodyField[] {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return []
  const fields: BodyField[] = []
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const name = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      fields.push({ name, sampleValue: String(value) })
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      fields.push(...flattenJson(value, name))
    }
  }
  return fields
}

// ---------------------------------------------------------------------------
// Body reconstruction with placeholders
// ---------------------------------------------------------------------------

export function buildBodyWithPlaceholders(
  body: string,
  contentType: string,
  mappings: FieldMapping[],
): string {
  if (!body) return body
  const map = new Map(mappings.map((m) => [m.field.name, m.placeholder]))
  const ct  = contentType.toLowerCase()

  if (ct.includes('json') || body.trimStart().startsWith('{')) {
    try {
      return JSON.stringify(replaceJsonValues(JSON.parse(body), '', map), null, 2)
    } catch {
      return body
    }
  }

  if (ct.includes('urlencoded') || body.includes('=')) {
    try {
      return body
        .split('&')
        .map((part) => {
          const eq   = part.indexOf('=')
          if (eq < 0) return part
          const name = decodeURIComponent(part.slice(0, eq))
          const ph   = map.get(name)
          return ph ? `${encodeURIComponent(name)}=${encodeURIComponent(ph)}` : part
        })
        .join('&')
    } catch {
      return body
    }
  }

  return body
}

function replaceJsonValues(
  obj: unknown,
  prefix: string,
  map: Map<string, string>,
): unknown {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return obj
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const name = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      result[key] = map.has(name) ? map.get(name) : value
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      result[key] = replaceJsonValues(value, name, map)
    } else {
      result[key] = value
    }
  }
  return result
}

// Re-export FormField so callers can convert BodyField → FormField without importing shared directly
export function toFormFields(bodyFields: BodyField[]): FormField[] {
  return bodyFields.map((f) => ({ name: f.name, type: 'text', required: false }))
}
