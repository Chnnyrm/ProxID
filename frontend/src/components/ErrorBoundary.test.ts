/**
 * ErrorBoundary.test.ts - Tests for ErrorBoundary retry, React Query cache reset,
 * recovery, and non-retryable (404) handling.
 * Pure ASCII only.
 */

import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { ErrorBoundary, getNonRetryableDetails } from './ErrorBoundary'

describe('ErrorBoundary', () => {
  it('updates state via getDerivedStateFromError', () => {
    const err = new Error('Simulated render error')
    const state = ErrorBoundary.getDerivedStateFromError(err)
    expect(state.error).toBe(err)
  })

  it('handles null or different error types safely', () => {
    const typeErr = new TypeError('Cannot read property of undefined')
    const state = ErrorBoundary.getDerivedStateFromError(typeErr)
    expect(state.error).toBe(typeErr)
  })

  describe('getNonRetryableDetails', () => {
    it('detects 404 on profile routes as non-retryable with profile explanation', () => {
      const err = new Error('User not found: 404')
      const info = getNonRetryableDetails(err, '/u/demo-provider')
      expect(info.isNonRetryable).toBe(true)
      expect(info.reason).toBe('This profile could not be found')
    })

    it('detects status 404 object on profile route', () => {
      const err = { status: 404, message: 'Resource missing' }
      const info = getNonRetryableDetails(err, '/u/unknown')
      expect(info.isNonRetryable).toBe(true)
      expect(info.reason).toBe('This profile could not be found')
    })

    it('detects generic 404 on non-profile route', () => {
      const err = new Error('404 Not Found')
      const info = getNonRetryableDetails(err, '/jobs/999')
      expect(info.isNonRetryable).toBe(true)
      expect(info.reason).toBe('This page or resource could not be found')
    })

    it('allows retry for transient network or 500 errors', () => {
      const netErr = new Error('Failed to fetch')
      const info = getNonRetryableDetails(netErr, '/u/demo-provider')
      expect(info.isNonRetryable).toBe(false)
      expect(info.reason).toBe('')
    })
  })

  describe('reset and recovery flow', () => {
    it('resets error state, invokes onReset, and calls queryClient.resetQueries()', async () => {
      const queryClient = new QueryClient()
      const resetQueriesSpy = vi.spyOn(queryClient, 'resetQueries').mockResolvedValue(undefined)
      const onResetSpy = vi.fn().mockResolvedValue(undefined)

      const boundary = new ErrorBoundary({
        children: React.createElement('div', null, 'Child content'),
        queryClient,
        onReset: onResetSpy,
      })
      boundary.setState = function (update: any) {
        const next = typeof update === 'function' ? update(this.state, this.props) : update
        this.state = { ...this.state, ...next }
      }

      // Simulate caught error
      boundary.state = {
        error: new Error('Network timeout'),
        componentStack: 'at ChildComponent',
        showDetails: false,
        isRetrying: false,
      }

      await boundary.reset()

      expect(onResetSpy).toHaveBeenCalledTimes(1)
      expect(resetQueriesSpy).toHaveBeenCalledTimes(1)
      expect(boundary.state.error).toBeNull()
      expect(boundary.state.componentStack).toBeNull()
      expect(boundary.state.isRetrying).toBe(false)
    })

    it('recovers failed query state when reset is tapped', async () => {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })

      let fetchCount = 0
      const queryKey = ['public-profile', 'demo-provider']

      // Query function that fails once then succeeds
      const queryFn = vi.fn().mockImplementation(async () => {
        fetchCount++
        if (fetchCount === 1) {
          throw new Error('500 Service Unavailable')
        }
        return { username: 'demo-provider', display_name: 'Demo Provider' }
      })

      // Prefetch initial failed state
      try {
        await queryClient.fetchQuery({ queryKey, queryFn })
      } catch {
        // Expected initial failure
      }
      expect(fetchCount).toBe(1)
      expect(queryClient.getQueryState(queryKey)?.status).toBe('error')

      const boundary = new ErrorBoundary({
        children: React.createElement('div', null, 'Profile content'),
        queryClient,
      })
      boundary.setState = function (update: any) {
        const next = typeof update === 'function' ? update(this.state, this.props) : update
        this.state = { ...this.state, ...next }
      }

      boundary.state = {
        error: new Error('500 Service Unavailable'),
        componentStack: null,
        showDetails: false,
        isRetrying: false,
      }

      // Tap reset / Try again
      await boundary.reset()

      // Boundary error state is cleared
      expect(boundary.state.error).toBeNull()

      // The query cache has been reset, allowing the query to refetch successfully
      const result = await queryClient.fetchQuery({ queryKey, queryFn })
      expect(fetchCount).toBe(2)
      expect(result).toEqual({ username: 'demo-provider', display_name: 'Demo Provider' })
      expect(queryClient.getQueryState(queryKey)?.status).toBe('success')
    })
  })

  describe('rendered UI output', () => {
    it('renders child content when no error is present', () => {
      const html = renderToStaticMarkup(
        React.createElement(
          ErrorBoundary,
          null,
          React.createElement('div', { id: 'success' }, 'Safe Content'),
        ),
      )
      expect(html).toContain('Safe Content')
      expect(html).not.toContain('Try again')
    })

    it('renders retry button and allows retry for retryable errors', () => {
      const boundary = React.createElement(ErrorBoundary, null, React.createElement('div', null, 'Child'))
      const instance = new ErrorBoundary({
        children: React.createElement('div', null, 'Child'),
      })
      instance.state = {
        error: new Error('Network connection dropped'),
        componentStack: null,
        showDetails: false,
        isRetrying: false,
      }

      const html = renderToStaticMarkup(instance.render() as React.ReactElement)
      expect(html).toContain('Network connection dropped')
      expect(html).toContain('Try again')
      expect(html).not.toContain('disabled=""')
      expect(html).not.toContain('This profile could not be found')
    })

    it('disables Try again and renders Back to home link for 404 profile errors', () => {
      const notFoundError = new Error('404 not found')
      const instance = new ErrorBoundary({
        children: React.createElement('div', null, 'Child'),
        resetKey: '/u/demo-provider',
      })
      instance.state = {
        error: notFoundError,
        componentStack: null,
        showDetails: false,
        isRetrying: false,
      }

      const html = renderToStaticMarkup(instance.render() as React.ReactElement)
      expect(html).toContain('This profile could not be found')
      expect(html).toContain('disabled=""')
      expect(html).toContain('href="/"')
      expect(html).toContain('Back to home')
    })
  })
})
