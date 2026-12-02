/**
 * The agent: run a command, read the activity log, read the agent card and identity.
 */

import { api } from '@/lib/api'
import type { AgentRunResponse, AgentActivityResponse } from '@/lib/contracts'
import type {
  AgentCard,
  AgentConversation,
  AgentIdentity,
  AgentTools,
  RegisterApexResult,
  RegistryAgentInfo,
} from '@/types/api'

export const agentService = {
  /** Ask the agent to do something. The reply carries what it actually did. */
  run: (command: string, jobId?: string | null) =>
    api.post<AgentRunResponse>('/agent/run', {
      command,
      ...(jobId ? { job_id: jobId } : {}),
    }),

  /** Load the conversation history with prior turns. */
  conversation: () => api.get<AgentConversation>('/agent/conversation'),

  /** The tools this build exposes, and whether a model is configured. */
  tools: () => api.get<AgentTools>('/agent/tools'),

  /** What the agent did on this account. */
  activity: () => api.get<AgentActivityResponse>('/agent/log'),

  /** The card this build would register, with the five verification checks. */
  card: () => api.get<AgentCard>('/agent/card'),

  /** Update editable agent card metadata for the signed-in owner. */
  updateCard: (payload: { name?: string; description?: string; card_url?: string }) =>
    api.patch<AgentCard>('/agent/card', payload),

  /** The agent's own scoped identity, kept separate from the human's. */
  identity: () => api.get<AgentIdentity>('/agent/identity'),

  /** Register the agent. Not configured in this build; answers with a sentence. */
  register: () => api.post<{ agent_id: string; agent_card_url: string }>('/agent/register'),

  /** List ProxID's two registered agents backed by live CIS-8004 chain lookups. */
  registry: () => api.get<RegistryAgentInfo[]>('/agent/registry'),

  /** Mint Apex Facility Services Agent on Concordium CIS-8004 via facilitator /register-agent. */
  registerApex: () => api.post<RegisterApexResult>('/agent/register-apex'),

  /** Run live 5-point verification of an agent card against CIS-8004 contract 12802,0. */
  verifyCard: <T = unknown>(agentKey: string, tamper = false) =>
    api.get<T>(`/agent/verify-card?agent_key=${agentKey}&tamper=${tamper}`),
}
