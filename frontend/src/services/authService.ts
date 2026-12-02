/**
 * Session transport. One place that knows the auth endpoints, so a hook never builds a
 * URL and a route change is one edit.
 */

import { api } from '@/lib/api'
import type { SessionResponse } from '@/lib/contracts'
import type { Me, PublicProfile } from '@/types/api'

export const authService = {
  /** Sign in with an email and a password. */
  login: (email: string, password: string) =>
    api.post<SessionResponse>('/auth/login', { email, password }),

  /** Create an account and sign straight in. */
  register: (email: string, password: string, display_name: string) =>
    api.post<SessionResponse>('/auth/register', { email, password, display_name }),

  /** Exchange the Google button's access token for a ProxID session. */
  google: (accessToken: string) =>
    api.post<SessionResponse>('/auth/google', { access_token: accessToken }),

  /**
   * Sign into the seeded judge profile. No OAuth, no wallet.
   * Answers with a usable message when the seed has not run.
   */
  demoLogin: () => api.post<SessionResponse>('/auth/demo-login'),

  /** End the session on the server, not only in the browser. */
  logout: () => api.post<{ message: string }>('/auth/logout'),

  /** The signed-in person, used to restore a session on page load. */
  me: () => api.get<Me>('/users/me'),

  /** A user's public portfolio profile. Unauthenticated. */
  publicProfile: (username: string) => api.get<PublicProfile>(`/users/u/${username}`),

  /** Update the signed-in person's own profile. */
  updateProfile: (data: {
    display_name?: string
    username?: string
    bio?: string | null
    avatar_url?: string | null
    neighbourhood?: string | null
    concordium_address?: string | null
    latitude?: number
    longitude?: number
    onboarded?: boolean
  }) => api.patch<Me>('/users/me', data),

  /** Upload media asset (such as an avatar) to Cloudinary. */
  uploadMedia: (file: File, purpose = 'avatars') => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post<{ url: string; public_id: string }>(
      `/upload?purpose=${encodeURIComponent(purpose)}`,
      formData,
    )
  },
}
