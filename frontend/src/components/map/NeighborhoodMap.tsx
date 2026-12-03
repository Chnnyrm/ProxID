/**
 * The neighbourhood map.
 *
 * OpenStreetMap raster tiles styled with custom theme filters.
 *
 * Requirements:
 * - Circular avatar inside each pin with the marker tail.
 * - If provider has no avatar, a cartoon face.
 * - Verified providers display the official Concordium mark from /brands/concordium.svg.
 * - Service pins use Ink (#474329); Job pins use Accent (#FC75B4).
 * - Renders every pin at its actual database (latitude, longitude) coordinate, never in a fake ring.
 * - Shows caller's own profile pin inside the viewing radius circle so zooming out reveals distant pins cleanly.
 * - Pure ASCII.
 */

import 'leaflet/dist/leaflet.css'

import { useEffect, useMemo, useState } from 'react'
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'

import { Skeleton } from '@/components/ui/skeleton'
import { useMapConfig } from '@/hooks/useProviders'
import { useAuthStore } from '@/store/authStore'
import { distance as formatDistance, money } from '@/lib/format'
import { createClusterIcon, createPinIcon } from '@/lib/mapPins'
import type { Coordinates } from '@/lib/contracts'

export interface MapPoint {
  id: string
  kind: 'job' | 'provider'
  latitude: number
  longitude: number
  title: string
  subtitle?: string | null
  price?: number | null
  distanceKm?: number | null
  verified?: boolean
  avatarUrl?: string | null
  href?: string
  isInsideRadius?: boolean
}

const FALLBACK_TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const FALLBACK_ATTRIBUTION = 'OpenStreetMap contributors'

function hasRealCoordinates(pt: MapPoint): boolean {
  return (
    typeof pt.latitude === 'number' &&
    Number.isFinite(pt.latitude) &&
    typeof pt.longitude === 'number' &&
    Number.isFinite(pt.longitude)
  )
}

function initialZoomForRadius(radiusKm: number): number {
  if (radiusKm <= 1) return 15
  if (radiusKm <= 3) return 14
  if (radiusKm <= 7) return 13
  if (radiusKm <= 15) return 12
  return 11
}

function InvalidateOnMount() {
  const map = useMap()
  useEffect(() => {
    map.invalidateSize()
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 150)
    return () => clearTimeout(timer)
  }, [map])
  return null
}

function RecentreMap({ center }: { center: Coordinates }) {
  const map = useMap()
  useEffect(() => {
    map.invalidateSize()
    map.setView([center.latitude, center.longitude], map.getZoom(), { animate: false })
  }, [map, center.latitude, center.longitude])
  return null
}

function ClearOnMapClick({ onClear }: { onClear: () => void }) {
  useMapEvents({ click: () => onClear() })
  return null
}

function MapMarkersAndClusters({
  exactPoints,
  selectedId,
  onSelect,
}: {
  exactPoints: MapPoint[]
  selectedId: string | null
  onSelect?: (point: MapPoint) => void
}) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())

  useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom())
    },
  })

  // Only cluster at continental scale (zoom <= 5) so zooming out across cities shows individual pins at exact coordinates
  const isClustered = zoom <= 5

  const { clusters, individualPoints } = useMemo(() => {
    if (!isClustered) {
      return { clusters: [], individualPoints: exactPoints }
    }

    const step = 360 / Math.pow(2, zoom + 2)
    const grid = new Map<string, MapPoint[]>()

    for (const pt of exactPoints) {
      const key = `${Math.floor(pt.latitude / step)}_${Math.floor(pt.longitude / step)}`
      const cell = grid.get(key)
      if (cell) {
        cell.push(pt)
      } else {
        grid.set(key, [pt])
      }
    }

    const clusterList: {
      id: string
      latitude: number
      longitude: number
      count: number
      dimmed: boolean
      isJob: boolean
    }[] = []
    const individuals: MapPoint[] = []

    for (const [key, group] of grid.entries()) {
      const single = group[0]
      if (group.length === 1 && single) {
        individuals.push(single)
      } else {
        const avgLat = group.reduce((sum, p) => sum + p.latitude, 0) / group.length
        const avgLng = group.reduce((sum, p) => sum + p.longitude, 0) / group.length
        const anyInside = group.some((p) => p.isInsideRadius !== false)
        const allJobs = group.every((p) => p.kind === 'job')
        clusterList.push({
          id: `cluster-${key}`,
          latitude: avgLat,
          longitude: avgLng,
          count: group.length,
          dimmed: !anyInside,
          isJob: allJobs,
        })
      }
    }

    return { clusters: clusterList, individualPoints: individuals }
  }, [exactPoints, isClustered, zoom])

  return (
    <>
      {/* Clusters at extreme continental zoom */}
      {clusters.map((cluster) => (
        <Marker
          key={cluster.id}
          position={[cluster.latitude, cluster.longitude]}
          icon={createClusterIcon(cluster.count, cluster.dimmed, cluster.isJob)}
          eventHandlers={{
            click: () => {
              map.setView([cluster.latitude, cluster.longitude], Math.min(zoom + 4, 13), {
                animate: true,
              })
            },
          }}
        />
      ))}

      {/* Individual Points at their exact database coordinates */}
      {individualPoints.map((point) => (
        <Marker
          key={point.id}
          position={[point.latitude, point.longitude]}
          icon={createPinIcon(
            {
              id: point.id,
              kind: point.kind,
              title: point.title,
              price: point.price,
              avatarUrl: point.avatarUrl,
              verified: point.verified,
              dimmed: point.isInsideRadius === false,
            },
            point.id === selectedId,
          )}
          eventHandlers={{
            click: () => {
              onSelect?.(point)
            },
          }}
        >
          <Popup className="proxid-editorial-popup">
            <div className="min-w-[190px] p-1 text-ink font-sans">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-muted">
                  {point.kind === 'provider' ? 'Service Pin' : 'Job Listing'}
                </span>
                {point.verified && (
                  <span className="flex items-center gap-1 font-mono text-[9px] text-ink font-bold">
                    <img
                      src="/brands/concordium.svg"
                      className="h-3 w-3 inline-block"
                      alt="Concordium"
                    />
                    CONCORDIUM ATTESTED
                  </span>
                )}
              </div>

              <p className="mt-2 text-sm font-semibold text-ink leading-tight">{point.title}</p>
              {point.subtitle ? (
                <p className="mt-0.5 text-xs text-muted leading-tight">{point.subtitle}</p>
              ) : null}

              <div className="mt-2 flex items-center justify-between text-xs text-muted font-mono">
                <span>
                  {point.distanceKm !== null && point.distanceKm !== undefined
                    ? formatDistance(point.distanceKm)
                    : 'Local'}
                </span>
                {point.price !== null && point.price !== undefined ? (
                  <span className="font-bold text-ink">{money(point.price)}</span>
                ) : null}
              </div>

              <div className="mt-2.5 pt-1.5 border-t border-line">
                {point.href ? (
                  <a
                    href={point.href}
                    className="inline-block w-full text-center rounded-lg border border-structural bg-surface py-1 text-xs font-semibold text-ink hover:bg-sunken transition-colors"
                  >
                    {point.kind === 'provider' ? 'Inspect Service' : 'Inspect Job'}
                  </a>
                ) : (
                  <div className="text-[10px] text-muted font-mono text-center">
                    Verified On Concordium
                  </div>
                )}
              </div>
            </div>
          </Popup>
        </Marker>
      ))}
    </>
  )
}

export function NeighborhoodMap({
  center,
  radiusKm,
  points,
  loading,
  height = 480,
  onSelect,
  showUserPin = true,
}: {
  center: Coordinates
  radiusKm: number
  points: MapPoint[]
  loading: boolean
  height?: number | string
  onSelect?: (point: MapPoint) => void
  showUserPin?: boolean
}) {
  const { data: mapConfig } = useMapConfig()
  const user = useAuthStore((state) => state.user)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const exactPoints = useMemo(() => points.filter(hasRealCoordinates), [points])

  const tileUrl = mapConfig?.tile_url ?? FALLBACK_TILE
  const attribution = mapConfig?.attribution ?? FALLBACK_ATTRIBUTION

  return (
    <div
      className="relative isolate overflow-hidden rounded-2xl border border-line bg-surface"
      style={{ height }}
    >
      {loading ? (
        <div className="absolute inset-0 z-[500] flex flex-col justify-end gap-3 p-6 bg-surface/60 backdrop-blur-sm">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-8 w-1/3 rounded-lg" />
        </div>
      ) : null}

      <MapContainer
        center={[center.latitude, center.longitude]}
        zoom={initialZoomForRadius(radiusKm)}
        scrollWheelZoom={true}
        className="h-full w-full"
        attributionControl
      >
        <TileLayer url={tileUrl} attribution={attribution} className="map-tiles" />
        <InvalidateOnMount />
        <RecentreMap center={center} />
        <ClearOnMapClick onClear={() => setSelectedId(null)} />

        {radiusKm > 0 ? (
          <Circle
            center={[center.latitude, center.longitude]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: '#474329',
              weight: 1.5,
              dashArray: '4, 4',
              fillColor: '#474329',
              fillOpacity: 0.05,
            }}
          />
        ) : null}

        {showUserPin ? (
          <Marker
            position={[center.latitude, center.longitude]}
            icon={createPinIcon(
              {
                id: 'self-profile-pin',
                kind: 'me',
                title: user?.display_name ?? 'Your location',
                avatarUrl: user?.avatar_url,
                verified: Boolean(user?.concordium_verified),
              },
              false,
            )}
            zIndexOffset={600}
          >
            <Popup className="proxid-editorial-popup">
              <div className="min-w-[170px] p-1 text-ink font-sans">
                <div className="font-mono text-[9px] uppercase tracking-wider text-muted border-b border-line pb-1">
                  Your Profile Pin
                </div>
                <p className="mt-1.5 text-sm font-semibold text-ink">
                  {user?.display_name ?? 'You'}
                </p>
                <p className="text-xs text-muted">
                  {user?.neighbourhood || `${center.latitude.toFixed(4)}, ${center.longitude.toFixed(4)}`}
                </p>
              </div>
            </Popup>
          </Marker>
        ) : null}

        <MapMarkersAndClusters
          exactPoints={exactPoints}
          selectedId={selectedId}
          onSelect={(pt) => {
            setSelectedId(pt.id)
            onSelect?.(pt)
          }}
        />
      </MapContainer>
    </div>
  )
}
