/**
 * The coordinate the map and the distance searches use.
 *
 * Persisted, because asking for a location on every visit is hostile. The default is
 * the demo neighbourhood so a judge sees a populated map immediately; a real person can
 * replace it with their own in one tap.
 */

import { create } from 'zustand'

import type { Coordinates } from '@/lib/contracts'
import { useAuthStore } from '@/store/authStore'

const STORAGE_KEY = 'proxid-location'

/** Yaba, Lagos: the seeded neighbourhood, so the first paint is not an empty map. */
export const DEMO_LOCATION: Coordinates = { latitude: 6.5095, longitude: 3.3711 }

export const RADIUS_CHOICES = [0.5, 1, 2, 5, 10, 15, 25] as const

interface LocationState {
  coordinates: Coordinates
  radiusKm: number
  /** 'demo' until a real position is set, so the interface can say which it is. */
  source: 'demo' | 'device' | 'stored'
  neighbourhood?: string
  setCoordinates: (coordinates: Coordinates, source: 'device' | 'stored', neighbourhood?: string) => void
  setRadiusKm: (radiusKm: number) => void
  requestDeviceLocation: () => Promise<boolean>
  syncWithDeviceIfPermitted: () => Promise<void>
  /** Follow the device continuously so the pin moves with the person. */
  startWatching: () => void
  /** Stop following. Safe to call when not watching. */
  stopWatching: () => void
}

function readStored(): Coordinates | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Coordinates>
    if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
      return { latitude: parsed.latitude, longitude: parsed.longitude }
    }
    return null
  } catch {
    return null
  }
}

const stored = typeof localStorage !== 'undefined' ? readStored() : null

let watchId: number | null = null
let lastSyncedAt = 0

/** Metres between two points, for deciding whether a move is worth a database write. */
function haversineMetres(a: Coordinates, b: Coordinates): number {
  const R = 6_371_000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLon = toRad(b.longitude - a.longitude)
  const lat1 = toRad(a.latitude)
  const lat2 = toRad(b.latitude)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const useLocationStore = create<LocationState>((set) => ({
  coordinates: stored ?? DEMO_LOCATION,
  radiusKm: 15,
  source: stored ? 'stored' : 'demo',

  setCoordinates: (coordinates, source, neighbourhood) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(coordinates))
    } catch {
      // Applying it for this visit is enough when storage is unavailable.
    }
    set({ coordinates, source, ...(neighbourhood ? { neighbourhood } : {}) })

    if (source === 'device' || source === 'stored') {
      try {
        const authState = useAuthStore.getState()
        if (authState.status === 'signed-in') {
          void authState.updateProfile({
            latitude: coordinates.latitude,
            longitude: coordinates.longitude,
            neighbourhood: neighbourhood || authState.user?.neighbourhood || undefined,
          })
        }
      } catch {}
    }
  },

  setRadiusKm: (radiusKm) => set({ radiusKm }),

  requestDeviceLocation: async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return false
    return new Promise<boolean>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const coords: Coordinates = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(coords))
          } catch {}

          let neighbourhood: string | undefined
          try {
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 3000)
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&zoom=14&addressdetails=1`,
              { signal: controller.signal }
            )
            clearTimeout(timeoutId)
            if (res.ok) {
              const data = await res.json()
              const addr = data.address || {}
              neighbourhood =
                addr.suburb ||
                addr.neighbourhood ||
                addr.city_district ||
                addr.quarter ||
                addr.town ||
                addr.city ||
                addr.county ||
                undefined
            }
          } catch {}

          set({
            coordinates: coords,
            source: 'device',
            neighbourhood,
          })

          try {
            const authState = useAuthStore.getState()
            if (authState.status === 'signed-in') {
              await authState.updateProfile({
                latitude: coords.latitude,
                longitude: coords.longitude,
                neighbourhood: neighbourhood || authState.user?.neighbourhood || undefined,
              })
            }
          } catch {}

          resolve(true)
        },
        () => resolve(false),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60_000 },
      )
    })
  },

  /*
   * Continuous location. The one-shot read left the pin at wherever the person was when
   * they opened the app, so travelling showed them standing still. This follows the
   * device instead, and writes to the profile only when the position has moved far enough
   * to matter, so a stationary phone is not writing every second.
   */
  startWatching: () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    if (watchId !== null) return
    lastSyncedAt = 0
    watchId = navigator.geolocation.watchPosition(
      (position) => {
        const next: Coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }
        const prev = useLocationStore.getState().coordinates
        const moved = prev ? haversineMetres(prev, next) : Infinity
        useLocationStore.setState({ coordinates: next, source: 'device' })
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
        const now = Date.now()
        if (prev && moved > 50 && now - lastSyncedAt > 60_000) {
          lastSyncedAt = now
          const authState = useAuthStore.getState()
          // The demo account's position is part of the fixture, not the visitor's. Writing the
          // device location over it moves every seeded provider out of range.
          const isDemo = authState.user?.is_demo === true
          if (authState.status === 'signed-in' && !isDemo) {
            void authState
              .updateProfile({ latitude: next.latitude, longitude: next.longitude })
              .catch(() => {})
          }
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    )
  },

  stopWatching: () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId)
      watchId = null
    }
  },


  syncWithDeviceIfPermitted: async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !navigator.permissions) return
    try {
      const perm = await navigator.permissions.query({ name: 'geolocation' as PermissionName })
      if (perm.state === 'granted') {
        await useLocationStore.getState().requestDeviceLocation()
      }
    } catch {}
  },
}))
