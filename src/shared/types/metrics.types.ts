export interface MetricsSnapshot {
  timestamp: number
  totalRequests: number
  successCount: number
  clientErrorCount: number
  serverErrorCount: number
  networkErrorCount: number
  bytesSent: number
  bytesReceived: number
  rps: number
  meanResponseMs: number
  statusCodes: Record<number, number>
}

export interface LogEntry {
  timestamp: number
  status: number | 'ERR'
  responseMs: number
  bytesSent: number
  bytesReceived: number
  thread: number
  requestBody?: string
  responseBody?: string
  errorMessage?: string
}
