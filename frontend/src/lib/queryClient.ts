/**
 * queryClient.ts - Shared TanStack Query client instance for ProxID.
 * Pure ASCII only.
 */

import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 45_000,
      gcTime: 10 * 60 * 1000,
      refetchOnMount: false,
    },
  },
})
