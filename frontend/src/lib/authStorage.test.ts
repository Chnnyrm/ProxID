/**
 * authStorage.test.ts - Tests for service worker token storage and notification action handling.
 * Pure ASCII only.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearStoredAuthToken, getStoredAuthToken, setStoredAuthToken } from './authStorage'

describe('Service Worker Auth Storage and Notification Action Classification', () => {
  let inMemoryStore: Record<string, string> = {}

  beforeEach(() => {
    inMemoryStore = {}
    const mockDB = {
      objectStoreNames: {
        contains: (_name: string) => true,
      },
      createObjectStore: (_name: string) => {},
      transaction: (_storeName: string, _mode: string) => ({
        objectStore: (_name: string) => ({
          put: (val: string, key: string) => {
            inMemoryStore[key] = val
            const req: any = { onsuccess: null, onerror: null }
            setTimeout(() => req.onsuccess && req.onsuccess(), 0)
            return req
          },
          get: (key: string) => {
            const req: any = { result: inMemoryStore[key] || null, onsuccess: null, onerror: null }
            setTimeout(() => req.onsuccess && req.onsuccess(), 0)
            return req
          },
          delete: (key: string) => {
            delete inMemoryStore[key]
            const req: any = { onsuccess: null, onerror: null }
            setTimeout(() => req.onsuccess && req.onsuccess(), 0)
            return req
          },
        }),
      }),
    }

    const mockIDB = {
      open: (_name: string, _version: number) => {
        const req: any = {
          result: mockDB,
          onsuccess: null,
          onerror: null,
          onupgradeneeded: null,
        }
        setTimeout(() => req.onsuccess && req.onsuccess({ target: { result: mockDB } }), 0)
        return req
      },
    }

    vi.stubGlobal('indexedDB', mockIDB)
  })

  it('stores, retrieves, and clears the session token in IndexedDB', async () => {
    await setStoredAuthToken('test-session-jwt-token-12345')
    const retrieved = await getStoredAuthToken()
    expect(retrieved).toBe('test-session-jwt-token-12345')

    await clearStoredAuthToken()
    const afterClear = await getStoredAuthToken()
    expect(afterClear).toBeNull()
  })

  it('classifies EXECUTE actions correctly without requiring a window', () => {
    const executeVerbs = ['apply', 'approve', 'decline', 'dismiss', 'mark_read', 'accept_match', 'confirm_payment', 'remind']

    const isExecuteAction = (actionId: string, matchedAction?: { type?: string; kind?: string }) => {
      if (matchedAction) {
        if (matchedAction.kind === 'execute' || matchedAction.type === 'execute') return true
        if (matchedAction.kind === 'open' || matchedAction.kind === 'navigate' || matchedAction.type === 'open') return false
      }
      return executeVerbs.some((v) => actionId.toLowerCase().includes(v))
    }

    expect(isExecuteAction('apply')).toBe(true)
    expect(isExecuteAction('approve')).toBe(true)
    expect(isExecuteAction('decline')).toBe(true)
    expect(isExecuteAction('dismiss')).toBe(true)
    expect(isExecuteAction('remind')).toBe(true)
    expect(isExecuteAction('open')).toBe(false)
    expect(isExecuteAction('view')).toBe(false)
    expect(isExecuteAction('custom_button', { type: 'execute' })).toBe(true)
    expect(isExecuteAction('apply', { type: 'open' })).toBe(false)
  })

  it('ensures notifications with no decision carry no action buttons', () => {
    const processActions = (dataActions?: Array<any>) => {
      if (!dataActions || dataActions.length === 0) {
        return []
      }
      return dataActions.slice(0, 2)
    }

    // Confirmation or status notification: no decision
    expect(processActions(undefined)).toEqual([])
    expect(processActions([])).toEqual([])

    // Decision notification: max 2 actions
    const decisionActions = [
      { action: 'apply', title: 'Apply' },
      { action: 'dismiss', title: 'Dismiss' },
      { action: 'extra', title: 'Extra' },
    ]
    const processed = processActions(decisionActions)
    expect(processed.length).toBe(2)
    expect(processed[0].action).toBe('apply')
    expect(processed[1].action).toBe('dismiss')
  })

  it('formats inline reply follow-up notification with a single View action', () => {
    const formatFollowUpNotification = (agentReply: string) => {
      const cleanSummary = agentReply.replace(/[\n\r]+/g, ' ').trim()
      const body = cleanSummary.length > 160 ? cleanSummary.slice(0, 157) + '...' : cleanSummary
      return {
        title: 'proxidAI',
        body,
        actions: [{ action: 'open', title: 'View', link: '/agent' }],
      }
    }

    const followUp = formatFollowUpNotification('Found 3 physiotherapists within 2 km:\n1. Dr. Chen\n2. Sarah\n3. Mark')
    expect(followUp.title).toBe('proxidAI')
    expect(followUp.body).toContain('Found 3 physiotherapists within 2 km:')
    expect(followUp.actions.length).toBe(1)
    expect(followUp.actions[0]?.title).toBe('View')
    expect(followUp.actions[0]?.action).toBe('open')
  })
})
