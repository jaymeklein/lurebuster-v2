import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react'
import { AppShell } from './components/layout/AppShell'
import { TooltipProvider } from './components/ui/tooltip'
import { useSettingsStore } from './stores/settings.store'

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[LureBuster] Render error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-surface-base gap-4 p-8">
          <p className="font-mono text-xs text-danger-bright uppercase tracking-widest">Render Error</p>
          <pre className="font-mono text-[10px] text-ink-muted max-w-xl whitespace-pre-wrap border border-danger/20 bg-danger/5 p-4">
            {(this.state.error as Error).message}
          </pre>
          <button
            className="font-mono text-xs text-ink-secondary border border-surface-border px-4 py-2 hover:border-surface-border-bright"
            onClick={() => this.setState({ error: null })}
          >
            Dismiss
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

function ThemeApplicator() {
  const { theme, uiZoom } = useSettingsStore()
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])
  useEffect(() => {
    window.api.window.setZoom(uiZoom)
  }, [uiZoom])
  return null
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeApplicator />
      <TooltipProvider delayDuration={600}>
        <AppShell />
      </TooltipProvider>
    </ErrorBoundary>
  )
}
