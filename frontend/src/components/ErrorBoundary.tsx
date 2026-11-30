/**
 * ErrorBoundary.tsx - Catches runtime render errors across routed pages.
 *
 * Prevents a single broken component from unmounting the whole React app tree into a blank page.
 * Provides a retry button and navigation to safety.
 * In response to retry, resets error state and tells React Query to refetch failed queries via QueryClient.resetQueries().
 * When an error is non-retryable (e.g. 404 / profile not found), disables Try again and offers a "Back to home" link.
 * Clears error automatically when resetKey (route path) changes.
 * Pure ASCII only.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, ChevronDown, RefreshCw, MapPin, Home } from 'lucide-react'
import type { QueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { queryClient as defaultQueryClient } from '@/lib/queryClient'

export interface NonRetryableInfo {
  isNonRetryable: boolean
  reason: string
}

export function getNonRetryableDetails(
  error: unknown,
  pathname?: string,
): NonRetryableInfo {
  if (!error) return { isNonRetryable: false, reason: '' }

  const status =
    (error as { status?: number })?.status ??
    (error as { statusCode?: number })?.statusCode ??
    (error as { response?: { status?: number } })?.response?.status

  const message = (error instanceof Error ? error.message : String(error)).toLowerCase()
  const currentPath =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  const isProfileRoute =
    currentPath.startsWith('/u/') || currentPath.includes('/u/') || message.includes('profile')

  const is404 =
    status === 404 ||
    message.includes('404') ||
    message.includes('not found') ||
    message.includes('cannot find')

  if (is404) {
    return {
      isNonRetryable: true,
      reason: isProfileRoute
        ? 'This profile could not be found'
        : 'This page or resource could not be found',
    }
  }

  if (
    status === 401 ||
    status === 403 ||
    message.includes('unauthorized') ||
    message.includes('forbidden')
  ) {
    return {
      isNonRetryable: true,
      reason: 'You do not have permission to view this page',
    }
  }

  return { isNonRetryable: false, reason: '' }
}

interface Props {
  children: ReactNode
  /** Changing resetKey clears the error - pass location.pathname so navigating recovers. */
  resetKey?: string
  /** Component or page area label, e.g. "This page". */
  label?: string
  /** Render compact card rather than full-page layout. */
  compact?: boolean
  /** Optional custom QueryClient for cache invalidation and refetching. Defaults to app singleton. */
  queryClient?: QueryClient
  /** Optional callback invoked on retry before clearing error. */
  onReset?: () => void | Promise<void>
}

interface State {
  error: Error | null
  componentStack: string | null
  showDetails: boolean
  isRetrying: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = {
    error: null,
    componentStack: null,
    showDetails: false,
    isRetrying: false,
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.label ?? 'page'}]`, error, info.componentStack)
    this.setState({ componentStack: info.componentStack ?? null })
  }

  override componentDidUpdate(prevProps: Props): void {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      void this.reset()
    }
  }

  reset = async (): Promise<void> => {
    this.setState({ isRetrying: true })
    try {
      if (this.props.onReset) {
        await this.props.onReset()
      }
    } catch (e) {
      console.warn('[ErrorBoundary] onReset callback failed:', e)
    }

    const client = this.props.queryClient ?? defaultQueryClient
    if (client) {
      try {
        await client.resetQueries()
      } catch (e) {
        console.warn('[ErrorBoundary] QueryClient.resetQueries() failed:', e)
      }
    }

    this.setState({ error: null, componentStack: null, showDetails: false, isRetrying: false })
  }

  toggleDetails = (): void => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }))
  }

  render(): ReactNode {
    const { error, componentStack, showDetails, isRetrying } = this.state
    if (!error) {
      return this.props.children
    }

    const { compact, label, resetKey } = this.props
    const { isNonRetryable, reason } = getNonRetryableDetails(error, resetKey)
    const title = isNonRetryable
      ? reason
      : label
        ? `${label} could not load`
        : 'This page could not load'
    const description = isNonRetryable
      ? reason
      : error.message || 'An unexpected error occurred while rendering.'

    const errorDetails = showDetails ? (
      <div className="mt-4 text-left">
        <pre className="max-h-56 overflow-auto rounded-xl border border-line bg-sunken p-3 font-mono text-[11px] leading-relaxed text-ink whitespace-pre-wrap">
          {error.name}: {error.message}
          {componentStack ? `\n\nComponent Stack:\n${componentStack}` : ''}
        </pre>
      </div>
    ) : null

    if (compact) {
      return (
        <div className="rounded-2xl border border-structural bg-surface p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sunken text-ink">
              <AlertTriangle size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
                {title}
              </h3>
              <p className="mt-1 text-xs text-muted">
                {description}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  size="sm"
                  intent="primary"
                  onClick={() => void this.reset()}
                  disabled={isNonRetryable || isRetrying}
                  aria-disabled={isNonRetryable || isRetrying}
                  loading={isRetrying}
                  loadingText="Retrying..."
                  title={isNonRetryable ? reason : 'Try loading again'}
                >
                  <RefreshCw size={12} className="mr-1.5" /> Try again
                </Button>
                {isNonRetryable ? (
                  <a
                    href="/"
                    className="font-mono text-xs text-accent hover:underline inline-flex items-center gap-1"
                  >
                    <Home size={12} />
                    <span>Back to home</span>
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={this.toggleDetails}
                  className="inline-flex items-center gap-1 font-mono text-xs text-muted hover:text-ink"
                >
                  <span>Details</span>
                  <ChevronDown
                    size={12}
                    className={`transition-transform ${showDetails ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
              {errorDetails}
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
        <div className="mx-auto max-w-md text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-structural bg-surface text-ink shadow-xs">
            <AlertTriangle size={24} />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold uppercase tracking-wider text-ink">
              {title}
            </h1>
            <p className="text-xs text-muted max-w-sm mx-auto leading-relaxed">
              {description}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button
              size="sm"
              intent="primary"
              onClick={() => void this.reset()}
              disabled={isNonRetryable || isRetrying}
              aria-disabled={isNonRetryable || isRetrying}
              loading={isRetrying}
              loadingText="Retrying..."
              title={isNonRetryable ? reason : 'Try loading again'}
            >
              <RefreshCw size={13} className="mr-1.5" /> Try again
            </Button>
            {isNonRetryable ? (
              <a
                href="/"
                className="inline-flex items-center justify-center rounded-xl border border-structural bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs hover:bg-sunken transition-colors gap-1.5"
              >
                <Home size={13} />
                <span>Back to home</span>
              </a>
            ) : (
              <Button
                size="sm"
                intent="secondary"
                onClick={() => {
                  void this.reset()
                  window.location.href = '/map'
                }}
              >
                <MapPin size={13} className="mr-1.5" /> Go to Map
              </Button>
            )}
          </div>
          <div>
            <button
              type="button"
              onClick={this.toggleDetails}
              className="inline-flex items-center gap-1 font-mono text-xs text-muted hover:text-ink transition-colors"
            >
              <span>{showDetails ? 'Hide details' : 'Show error details'}</span>
              <ChevronDown
                size={12}
                className={`transition-transform ${showDetails ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
          {errorDetails}
        </div>
      </div>
    )
  }
}
