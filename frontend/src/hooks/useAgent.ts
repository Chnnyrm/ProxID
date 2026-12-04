/**
 * The agent: run a command, watch the activity, read the card and the identity.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { agentService } from '@/services/agentService'

export const agentKeys = {
  tools: ['agent', 'tools'] as const,
  activity: ['agent', 'activity'] as const,
  card: ['agent', 'card'] as const,
  identity: ['agent', 'identity'] as const,
  conversation: ['agent', 'conversation'] as const,
}

/** Whether the model is configured, and which tools exist. */
export function useAgentTools() {
  return useQuery({ queryKey: agentKeys.tools, queryFn: () => agentService.tools() })
}

/** Load user's persisted conversation thread. */
export function useAgentConversation(enabled: boolean) {
  return useQuery({
    queryKey: agentKeys.conversation,
    queryFn: () => agentService.conversation(),
    enabled,
  })
}

/** What the agent did on this account. */
export function useAgentActivity(enabled: boolean) {
  return useQuery({
    queryKey: agentKeys.activity,
    queryFn: () => agentService.activity(),
    enabled,
  })
}

/** The card and its five checks. */
export function useAgentCard(enabled: boolean) {
  return useQuery({
    queryKey: agentKeys.card,
    queryFn: () => agentService.card(),
    enabled,
  })
}

/** The agent's own scoped identity. */
export function useAgentIdentity(enabled: boolean) {
  return useQuery({
    queryKey: agentKeys.identity,
    queryFn: () => agentService.identity(),
    enabled,
  })
}

/** Ask the agent to do something, then refresh its log. */
export function useRunAgent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { command: string; jobId?: string | null }) =>
      agentService.run(input.command, input.jobId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.activity })
      void queryClient.invalidateQueries({ queryKey: agentKeys.conversation })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

/** Re-verify an agent card against CIS-8004 contract 12802,0 on every mount. */
export function useVerifyAgentCard<T = unknown>(agentKey: string, tamper = false) {
  return useQuery<T>({
    queryKey: ['agent-card-verification', agentKey, tamper],
    queryFn: () => agentService.verifyCard<T>(agentKey, tamper),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  })
}

/** Live CIS-8004 registry lookup for ProxID's two distinct agents (proxidAI + Apex). */
export function useRegistryAgents() {
  return useQuery({
    queryKey: ['agent', 'registry'] as const,
    queryFn: () => agentService.registry(),
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

/** Trigger real CIS-8004 on-chain registration for Apex Facility Services Agent. */
export function useRegisterApex() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => agentService.registerApex(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['agent', 'registry'] })
      void queryClient.invalidateQueries({ queryKey: ['agent-card-verification'] })
    },
  })
}

/** Update editable metadata on caller's agent card. */
export function useUpdateAgentCard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: { name?: string; description?: string; card_url?: string }) =>
      agentService.updateCard(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.card })
    },
  })
}

/** Re-register caller's agent card on CIS-8004. */
export function useRegisterMyAgent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => agentService.register(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.card })
      void queryClient.invalidateQueries({ queryKey: ['agent', 'registry'] })
    },
  })
}

/**
 * Live five-point verification for one agent card.
 *
 * Kept in a hook rather than called from the page so the judge page obeys the same import
 * direction as the rest of the app.
 */
export function useAgentCardVerification(agentKey: 'proxidai' | 'apex') {
  return useQuery({
    queryKey: ['agent', 'verify-card', agentKey],
    queryFn: () =>
      agentService.verifyCard<{ checks?: { name: string; passed: boolean; detail?: string }[] }>(
        agentKey
      ),
  })
}
