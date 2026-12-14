import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  /** Shown instead of the children once one of them throws while rendering. */
  fallback: ReactNode
  children: ReactNode
  /** First argument of the console.error call that logs the caught error. */
  logMessage?: string
}

/** Keeps a render error in part of the page from blanking the whole page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(this.props.logMessage ?? 'Не вдалося показати серіали:', error, info.componentStack)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
