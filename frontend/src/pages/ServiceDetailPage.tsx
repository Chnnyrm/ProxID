/**
 * ServiceDetailPage.tsx - Dedicated detail page for /services/:serviceId.
 *
 * Requirements:
 * - Listing photo large (clickable for lightbox with download).
 * - Title, price, radius, description.
 * - Provider with their verified mark and avatar, linking to /u/:username.
 * - Completed jobs and vouches count.
 * - Provider's other listings.
 * - One primary Hire button.
 * - Pure ASCII.
 */

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Compass,
  MapPin,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import { CategorySelect } from '@/components/CategorySelect'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { HeroGallery } from '@/components/HeroGallery'
import { ImageMultiUpload } from '@/components/ImageMultiUpload'
import { TradespersonIllustration } from '@/components/illustrations/CartoonIllustrations'
import { SafeImage } from '@/components/SafeImage'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import {
  useDeleteListing,
  useListing,
  useRestoreListing,
  useToggleListingActive,
  useUpdateListing,
} from '@/hooks/useProviders'
import { distance as formatDistance, money } from '@/lib/format'
import { useLightboxStore } from '@/store/lightboxStore'
import { useUndoStore } from '@/store/undoStore'

export function ServiceDetailPage() {
  const { serviceId } = useParams<{ serviceId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isSignedIn, user } = useAuth()
  const { data: service, isLoading, isError, refetch } = useListing(serviceId)
  const updateListing = useUpdateListing()
  const toggleActive = useToggleListingActive()
  const deleteListing = useDeleteListing()
  const restoreListing = useRestoreListing()
  const showUndo = useUndoStore((state) => state.showNotice)
  const openLightbox = useLightboxStore((state) => state.openLightbox)
  const [isHiring, setIsHiring] = useState(false)
  const [hireSubmitted, setHireSubmitted] = useState(false)
  const [isEditing, setIsEditing] = useState(searchParams.get('edit') === '1')
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [editRadius, setEditRadius] = useState('')
  const [editCatId, setEditCatId] = useState('')
  const [editImages, setEditImages] = useState<string[]>([])
  const [editError, setEditError] = useState<string | null>(null)

  useEffect(() => {
    if (!service) return
    setEditTitle(service.title)
    setEditDesc(service.description || '')
    setEditPrice(String(service.price))
    setEditRadius(String(service.radius_km || 5))
    setEditCatId(service.category_id || '')
    const imgs = service.image_urls && service.image_urls.length > 0
      ? service.image_urls
      : (service.image_url ? [service.image_url] : [])
    setEditImages(imgs)
  }, [service])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div className="aspect-video w-full rounded-2xl bg-sunken animate-pulse" />
        <div className="h-8 w-2/3 rounded bg-sunken animate-pulse" />
        <div className="h-24 w-full rounded-2xl bg-sunken animate-pulse" />
      </div>
    )
  }

  if (isError || !service) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <EmptyState
          title="Service listing not found"
          description="We could not find that service listing. It may have been paused or removed."
          actionLabel="Browse all services"
          actionHref="/services"
        />
      </div>
    )
  }

  const handleHire = () => {
    if (!isSignedIn) {
      window.dispatchEvent(
        new CustomEvent('proxid-require-auth', {
          detail: { action: 'hire this verified provider' },
        })
      )
      return
    }
    setIsHiring(true)
    setTimeout(() => {
      setIsHiring(false)
      setHireSubmitted(true)
    }, 600)
  }

  const isSelf = user?.id === service.provider_id
  const otherListings = service.provider_other_listings || []
  const serviceImages = (service.image_urls && service.image_urls.length > 0)
    ? service.image_urls
    : (service.image_url ? [service.image_url] : [])

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEditError(null)
    const numPrice = parseFloat(editPrice)
    const numRadius = parseFloat(editRadius)
    if (!editTitle.trim() || Number.isNaN(numPrice) || numPrice <= 0) {
      setEditError('Provide a valid title and positive price.')
      return
    }
    try {
      await updateListing.mutateAsync({
        serviceId: service.id,
        data: {
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          price: numPrice,
          radius_km: Number.isNaN(numRadius) || numRadius <= 0 ? 5 : numRadius,
          category_id: editCatId || null,
          image_urls: editImages,
          image_url: editImages[0] ?? null,
        },
      })
      setIsEditing(false)
      if (searchParams.has('edit')) {
        searchParams.delete('edit')
        setSearchParams(searchParams, { replace: true })
      }
      void refetch()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update listing.')
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6 animate-fade-rise">
      {/* Back breadcrumb */}
      <div>
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to Services</span>
        </Link>
      </div>

      {service.is_deleted && (
        <div
          data-testid="listing-soft-deleted-banner"
          className="rounded-2xl border-2 border-structural bg-accent-wash px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-accent" />
            <span>
              This listing has been deleted by the provider. Past receipts and completed job references still resolve on record.
            </span>
          </div>
          {isSelf && (
            <Button
              size="sm"
              intent="secondary"
              disabled={restoreListing.isPending}
              onClick={() => void restoreListing.mutateAsync(service.id).then(() => refetch())}
            >
              <RotateCcw size={13} className="mr-1" />
              Restore listing
            </Button>
          )}
        </div>
      )}

      {/* Hero Gallery with Thumbnails & Lightbox */}
      <div data-testid="listing-photo">
        <HeroGallery
          images={serviceImages}
          title={service.title}
          aspectRatioClass="aspect-video w-full"
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-sunken">
              <TradespersonIllustration className="h-28 w-28 opacity-75" size={112} />
            </div>
          }
        />
      </div>

      {/* Header and Pricing / Hire Block */}
      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              {service.category_name && (
                <span className="rounded-md border border-line bg-sunken/60 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted font-bold">
                  {service.category_name}
                </span>
              )}
              {service.distance_km !== null && (
                <span className="inline-flex items-center gap-1 font-mono text-xs text-muted">
                  <MapPin size={12} />
                  <span>{formatDistance(service.distance_km)} away</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono text-xs text-muted">
                <Compass size={12} />
                <span>Radius: {service.radius_km} km</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-ink leading-tight font-display">
              {service.title}
            </h1>
          </div>

          {/* Pricing & Hire Button */}
          <div className="rounded-xl border border-line bg-sunken/40 p-4 sm:p-5 sm:min-w-[220px] flex flex-col gap-3 shrink-0">
            <div>
              <span className="block font-mono text-[10px] uppercase text-muted tracking-wider">
                Standard Rate
              </span>
              <span className="font-bold text-2xl text-ink font-display">
                {money(service.price, service.currency)}
              </span>
            </div>

            {hireSubmitted ? (
              <div className="rounded-lg border border-structural bg-surface p-3 text-center text-xs font-mono font-bold text-ink flex items-center justify-center gap-1.5">
                <Check size={14} className="text-ink" />
                <span>Hire request sent!</span>
              </div>
            ) : isSelf ? (
              <div className="space-y-2">
                <div className="text-center font-mono text-xs text-muted">
                  {service.is_deleted
                    ? 'Soft-deleted (receipts retained)'
                    : service.is_active
                      ? 'Your active listing'
                      : 'Paused listing'}
                </div>
                {!service.is_deleted && (
                  <div className="flex flex-col gap-2">
                    <Button
                      size="sm"
                      intent="secondary"
                      data-testid="service-detail-edit-btn"
                      onClick={() => setIsEditing((v) => !v)}
                    >
                      <Pencil size={13} className="mr-1" />
                      {isEditing ? 'Close Editor' : 'Edit Listing'}
                    </Button>
                    <Button
                      size="sm"
                      intent="secondary"
                      data-testid="service-detail-pause-btn"
                      disabled={toggleActive.isPending}
                      onClick={() => {
                        const nextActive = !service.is_active
                        void toggleActive
                          .mutateAsync({ serviceId: service.id, isActive: nextActive })
                          .then(() => {
                            showUndo(
                              nextActive
                                ? `Resumed "${service.title}".`
                                : `Paused "${service.title}".`,
                              () =>
                                toggleActive
                                  .mutateAsync({ serviceId: service.id, isActive: !nextActive })
                                  .then(() => undefined),
                            )
                          })
                      }}
                    >
                      {service.is_active ? (
                        <>
                          <Pause size={13} className="mr-1" />
                          Pause Listing
                        </>
                      ) : (
                        <>
                          <Play size={13} className="mr-1" />
                          Resume Listing
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      intent="danger"
                      data-testid="service-detail-delete-btn"
                      onClick={() => setConfirmDeleteOpen(true)}
                    >
                      <Trash2 size={13} className="mr-1" />
                      Delete Listing
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleHire}
                disabled={isHiring}
                data-testid="hire-button"
                className="w-full rounded-lg border border-structural bg-ink px-4 py-2.5 text-xs font-mono font-bold text-page hover:opacity-90 active:translate-y-px transition-all shadow-xs"
              >
                {isHiring ? 'Submitting request...' : 'Hire Provider'}
              </button>
            )}
          </div>
        </div>

        {/* Description */}
        <div className="border-t border-line/60 pt-5 space-y-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted font-bold">
            Service Description
          </h2>
          <p className="text-sm text-ink/90 leading-relaxed whitespace-pre-line">
            {service.description || 'No detailed description provided for this listing.'}
          </p>
        </div>

        {isSelf && isEditing && !service.is_deleted && (
          <form
            onSubmit={handleSaveEdit}
            data-testid="service-detail-edit-form"
            className="border-t border-line pt-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-ink">Edit Service Listing</h2>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="rounded-lg p-1 text-muted hover:text-ink"
                aria-label="Close editor"
              >
                <X size={16} />
              </button>
            </div>

            {editError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700">
                {editError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-ink mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink mb-1">
                  Price (NGN)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink mb-1">
                  Radius (km)
                </label>
                <input
                  type="number"
                  required
                  min={0.5}
                  max={100}
                  step={0.5}
                  value={editRadius}
                  onChange={(e) => setEditRadius(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <CategorySelect value={editCatId} onChange={setEditCatId} />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-ink mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-ink mb-1">
                  Service Images
                </label>
                <ImageMultiUpload
                  value={editImages}
                  onChange={setEditImages}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" intent="secondary" size="sm" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={updateListing.isPending}>
                {updateListing.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={`Delete "${service.title}"?`}
        description={`Soft-delete "${service.title}"? It will no longer appear in nearby search or maps, while past receipts will continue to resolve cleanly.`}
        confirmLabel="Delete listing"
        loading={deleteListing.isPending}
        onConfirm={() => {
          void deleteListing.mutateAsync(service.id).then(() => {
            setConfirmDeleteOpen(false)
            showUndo(
              `Deleted listing "${service.title}". Past receipts still resolve.`,
              () => restoreListing.mutateAsync(service.id).then(() => undefined),
            )
          })
        }}
      />

      {/* Provider Card */}
      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-7 shadow-sm space-y-4">
        <span className="font-mono text-xs uppercase tracking-wider text-muted font-bold block">
          Offered By
        </span>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {/* Clickable Avatar to Lightbox */}
            <div
              className="relative cursor-pointer shrink-0 group"
              onClick={() =>
                openLightbox(
                  service.provider_avatar_url,
                  `${service.provider_display_name || 'Provider'} Avatar`,
                )
              }
              title="Click to view full photo and download"
              data-testid="provider-avatar"
            >
              <div className="h-14 w-14 rounded-full border-2 border-line bg-page overflow-hidden ring-1 ring-structural/20 group-hover:ring-accent transition-all shadow-xs">
                <SafeImage
                  src={service.provider_avatar_url}
                  alt={service.provider_display_name || 'Provider'}
                  fallback={
                    <div className="flex h-full w-full items-center justify-center font-bold text-sm text-ink bg-sunken">
                      {(service.provider_display_name || 'PR').slice(0, 2).toUpperCase()}
                    </div>
                  }
                  skeletonClassName="h-14 w-14 rounded-full"
                />
              </div>
              {service.provider_concordium_verified && (
                <span
                  className="absolute bottom-0 right-0 h-5 w-5 rounded-full bg-surface border border-structural flex items-center justify-center p-0.5 shadow-xs"
                  title="Concordium Verified Human"
                  data-testid="provider-concordium-badge"
                >
                  <img src="/brands/concordium.svg" alt="" className="h-3 w-3" />
                </span>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  to={service.provider_username ? `/u/${service.provider_username}` : '#'}
                  className="text-base font-bold text-ink hover:underline font-display"
                >
                  {service.provider_display_name || 'Verified Provider'}
                </Link>
                {service.provider_concordium_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-structural bg-surface px-2 py-0.5 text-[10px] font-mono font-bold text-ink shadow-2xs">
                    <img src="/brands/concordium.svg" alt="" className="h-2.5 w-2.5" />
                    <span>Verified</span>
                  </span>
                )}
              </div>

              {service.provider_username && (
                <Link
                  to={`/u/${service.provider_username}`}
                  className="text-xs font-mono text-accent hover:underline block"
                >
                  @{service.provider_username}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-muted">
            <div className="rounded-lg border border-line bg-sunken/40 px-3 py-1.5 text-center">
              <span className="block text-[9px] uppercase tracking-wider text-muted">Jobs</span>
              <span className="font-bold text-ink text-sm">
                {service.provider_completed_jobs ?? 0}
              </span>
            </div>
            <div className="rounded-lg border border-line bg-sunken/40 px-3 py-1.5 text-center">
              <span className="block text-[9px] uppercase tracking-wider text-muted">Vouches</span>
              <span className="font-bold text-ink text-sm">
                {service.provider_vouches_count ?? 0}
              </span>
            </div>
            {service.provider_username && (
              <Link
                to={`/u/${service.provider_username}`}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-mono font-bold text-ink hover:bg-sunken transition-colors shadow-2xs"
              >
                <span>View Portfolio</span>
                <ChevronRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Provider's Other Listings */}
      {otherListings.length > 0 && (
        <div className="space-y-4 pt-2">
          <h2 className="text-base font-bold text-ink font-display">
            More Services from this Provider ({otherListings.length})
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherListings.map((other) => (
              <Link
                key={other.id}
                to={`/services/${other.id}`}
                className="group rounded-2xl border border-line bg-surface overflow-hidden shadow-xs hover:border-structural hover:-translate-y-1 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
              >
                <div
                  className="relative aspect-video w-full bg-sunken overflow-hidden cursor-pointer"
                  onClick={(e) => {
                    if (other.image_url) {
                      e.preventDefault()
                      e.stopPropagation()
                      openLightbox(other.image_url, other.title)
                    }
                  }}
                  title="Click to view full image and download"
                >
                  <SafeImage
                    src={other.image_url}
                    alt={other.title}
                    fallback={
                      <TradespersonIllustration className="h-16 w-16 opacity-75" size={64} />
                    }
                    skeletonClassName="aspect-video w-full"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    {other.category_name && (
                      <span className="rounded-md border border-line bg-sunken/60 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted">
                        {other.category_name}
                      </span>
                    )}
                    <h3 className="mt-1 text-sm font-bold text-ink group-hover:underline line-clamp-2">
                      {other.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between border-t border-line/60 pt-2.5">
                    <div>
                      <span className="block font-mono text-[9px] uppercase text-muted tracking-wider">
                        Rate
                      </span>
                      <span className="font-bold text-sm text-ink">
                        {money(other.price, other.currency || 'NGN')}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-ink group-hover:translate-x-0.5 transition-transform">
                      <span>View</span>
                      <ChevronRight size={14} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
