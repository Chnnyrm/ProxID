/**
 * locationStore.test.ts - Tests for location store persistence and device GPS updates.
 * Pure ASCII only.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_LOCATION, useLocationStore } from './locationStore'

describe('LocationStore persistence and updates', () => {
  let mockStorage: Record<string, string> = {}

  beforeEach(() => {
    mockStorage = {}
    const storageObj = {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStorage[key] = value
      },
      removeItem: (key: string) => {
        delete mockStorage[key]
      },
      clear: () => {
        mockStorage = {}
      },
    }
    vi.stubGlobal('localStorage', storageObj)
    vi.stubGlobal('window', { localStorage: storageObj })

    useLocationStore.setState({
      coordinates: DEMO_LOCATION,
      radiusKm: 15,
      source: 'demo',
      neighbourhood: undefined,
    })
  })

  it('initializes with default coordinates when storage is empty', () => {
    const state = useLocationStore.getState()
    expect(state.coordinates.latitude).toBe(DEMO_LOCATION.latitude)
    expect(state.coordinates.longitude).toBe(DEMO_LOCATION.longitude)
    expect(state.radiusKm).toBe(15)
  })

  it('persists coordinates to localStorage on setCoordinates', () => {
    const targetCoords = { latitude: 6.4531, longitude: 3.4244 }
    useLocationStore.getState().setCoordinates(targetCoords, 'device', 'Victoria Island')

    const state = useLocationStore.getState()
    expect(state.coordinates).toEqual(targetCoords)
    expect(state.source).toBe('device')
    expect(state.neighbourhood).toBe('Victoria Island')

    const stored = JSON.parse(localStorage.getItem('proxid-location') || '{}')
    expect(stored.latitude).toBe(6.4531)
    expect(stored.longitude).toBe(3.4244)
  })

  it('requests device location using geolocation and persists result', async () => {
    const mockGeolocation = {
      getCurrentPosition: vi.fn().mockImplementation((success) => {
        success({
          coords: {
            latitude: 6.5244,
            longitude: 3.3792,
            accuracy: 10,
          },
        })
      }),
    }
    vi.stubGlobal('navigator', { geolocation: mockGeolocation })

    const ok = await useLocationStore.getState().requestDeviceLocation()
    expect(ok).toBe(true)

    const state = useLocationStore.getState()
    expect(state.coordinates.latitude).toBe(6.5244)
    expect(state.coordinates.longitude).toBe(3.3792)
    expect(state.source).toBe('device')

    const stored = JSON.parse(localStorage.getItem('proxid-location') || '{}')
    expect(stored.latitude).toBe(6.5244)
    expect(stored.longitude).toBe(3.3792)
  })
})
