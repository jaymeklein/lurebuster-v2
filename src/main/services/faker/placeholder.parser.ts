export const PLACEHOLDER_RE = /\{\{([^}]+)\}\}/g

interface ParsedPlaceholder {
  raw: string
  method: string
  module: string
  args: unknown[]
}

export function parsePlaceholder(raw: string): ParsedPlaceholder {
  const inner = raw.slice(2, -2).trim()
  const segments = inner.split('_')
  const module = segments[0].toLowerCase()
  const method = toCamelCase(segments.slice(1).join('_'))
  return { raw, module, method, args: [] }
}

function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
}

export const ALLOWED_MODULES = new Set([
  'person', 'internet', 'phone', 'location', 'finance',
  'date', 'lorem', 'helpers', 'string', 'number', 'datatype',
])
