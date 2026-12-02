/**
 * Provider and listing discovery.
 */

import { api, query } from '@/lib/api'
import type { CategoriesResponse, ListingsResponse, ProvidersResponse } from '@/lib/contracts'
import type { Coordinates } from '@/lib/contracts'
import type { Category, ServiceListing } from '@/types/api'

export const providerService = {
  /** Providers around a point, nearest first. */
  nearby: (coords: Coordinates, radiusKm: number, verifiedOnly = false, limit = 24) =>
    api.get<ProvidersResponse>(
      `/users/providers/nearby${query({
        latitude: coords.latitude,
        longitude: coords.longitude,
        radius_km: radiusKm,
        verified_only: verifiedOnly,
        limit,
      })}`,
    ),

  /** Providers matching a word, for someone who has not shared a location. */
  search: (q: string) => api.get<ProvidersResponse>(`/users/providers/search${query({ q })}`),

  /** Listings around a point, nearest first. */
  listingsNearby: (coords: Coordinates, radiusKm: number, verifiedOnly = false, limit = 24) =>
    api.get<ListingsResponse>(
      `/services/search/nearby${query({
        latitude: coords.latitude,
        longitude: coords.longitude,
        radius_km: radiusKm,
        verified_only: verifiedOnly,
        limit,
      })}`,
    ),

  /** Listings matching a word. */
  listingsSearch: (q: string) => api.get<ListingsResponse>(`/services/search/text${query({ q })}`),

  /** The categories the marketplace shares. */
  categories: () => api.get<CategoriesResponse>('/categories'),

  /** Create a new category inline. */
  createCategory: (name: string, description?: string) =>
    api.post<Category>('/categories', { name, description }),

  /** Rename a category owned by the caller. */
  renameCategory: (categoryId: string, name: string, description?: string) =>
    api.patch<Category>(`/categories/${categoryId}`, { name, description }),

  /** Delete an unused category created by the caller. */
  deleteCategory: (categoryId: string) =>
    api.delete<{ deleted_id: string; name: string }>(`/categories/${categoryId}`),

  /** One listing. */
  listing: (id: string) => api.get<ServiceListing>(`/services/${id}`),

  /** The map's tile template and attribution, from configuration. */
  mapConfig: () => api.get<{ tile_url: string; attribution: string }>('/location/map-config'),

  /** The caller's published service listings. */
  myListings: () => api.get<ListingsResponse>('/services/mine'),

  /** Publish a new service listing. */
  createListing: (data: {
    category_id?: string | null
    title: string
    description?: string | null
    price?: number | null
    latitude: number
    longitude: number
    radius_km: number
    image_url?: string | null
    image_urls?: string[]
  }) => api.post<ServiceListing>('/services', data),

  /** Update an owned service listing. */
  updateListing: (
    serviceId: string,
    data: {
      category_id?: string | null
      title?: string
      description?: string | null
      price?: number | null
      radius_km?: number
      image_url?: string | null
      image_urls?: string[]
      is_active?: boolean
    }
  ) => api.patch<ServiceListing>(`/services/${serviceId}`, data),

  /** Pause an owned service listing. */
  pauseListing: (serviceId: string) =>
    api.post<ServiceListing>(`/services/${serviceId}/pause`),

  /** Resume a paused service listing. */
  resumeListing: (serviceId: string) =>
    api.post<ServiceListing>(`/services/${serviceId}/resume`),

  /** Soft-delete an owned service listing so past receipts resolve. */
  deleteListing: (serviceId: string) =>
    api.delete<ServiceListing>(`/services/${serviceId}`),

  /** Restore a soft-deleted listing for Undo support. */
  restoreListing: (serviceId: string) =>
    api.post<ServiceListing>(`/services/${serviceId}/restore`),
}
