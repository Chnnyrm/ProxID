/**
 * Domain entities. This module imports nothing: it is the shape of the world, and
 * every other layer may depend on it.
 *
 * `is_demo` is a field on a real record, not a label in the copy. Anything read from
 * it is seeded demonstration data, and the interface must say so wherever it shows.
 */

export type Role = 'client' | 'provider' | 'both'

export type JobStatus =
  | 'open'
  | 'requested'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'disputed'

export type MessageAuthor = 'client' | 'provider' | 'system' | 'agent'

export type X402Status = 'not_configured' | 'pending' | 'settled' | 'failed' | 'demo' | 'verification_required'

export type VerificationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'consumed'
  | 'demo_approved'

export interface User {
  id: string
  display_name: string
  username?: string | null
  role: Role | string
  avatar_url: string | null
  bio: string | null
  neighbourhood: string | null
  concordium_verified: boolean
  concordium_address?: string | null
  cis8004_agent_id: string | null
  onboarded?: boolean
  is_demo: boolean
  created_at: string
}

export interface PublicProfile {
  id: string
  display_name: string
  username: string
  avatar_url: string | null
  bio: string | null
  neighbourhood: string | null
  concordium_verified: boolean
  concordium_address?: string | null
  completed_jobs: number
  vouches_count: number
  average_rating: number | null
  member_since: string
  services: Array<{
    id: string
    title: string
    price: number
    category_name: string | null
    image_url: string | null
  }>
}

export interface Application {
  id: string
  job_id: string
  applicant_id: string
  message: string | null
  proposed_price: number | null
  status: string
  created_at: string
}

export interface Me extends User {
  email: string
  concordium_account_address: string | null
  latitude: number | null
  longitude: number | null
  agent_autonomy_level?: string
}

export interface Session {
  access_token: string
  token_type: 'bearer'
  expires_at: string
  user: Me
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  created_by_id?: string | null
}

export interface ProviderService {
  id: string
  title: string
  price: number
  category_name: string | null
  image_url?: string | null
}

export interface Provider extends User {
  distance_km: number | null
  latitude?: number | null
  longitude?: number | null
  completed_jobs: number
  average_rating: number | null
  rating_count: number
  services: ProviderService[]
}

export interface ServiceListing {
  id: string
  provider_id: string
  category_id: string | null
  category_name: string | null
  title: string
  description: string | null
  price: number
  min_price: number | null
  max_price: number | null
  currency: string
  latitude: number | null
  longitude: number | null
  radius_km: number
  image_url: string | null
  image_urls?: string[]
  is_active: boolean
  is_deleted?: boolean
  deleted_at?: string | null
  distance_km: number | null
  provider_display_name: string | null
  provider_avatar_url: string | null
  provider_username?: string | null
  provider_concordium_verified: boolean
  provider_completed_jobs?: number
  provider_vouches_count?: number
  provider_average_rating?: number | null
  provider_other_listings?: ServiceListing[]
  is_demo: boolean
  created_at: string
}

export interface Job {
  id: string
  client_id: string
  provider_id: string | null
  service_listing_id: string | null
  category_id: string | null
  category_name: string | null
  title: string
  description: string | null
  price: number
  min_price: number | null
  max_price: number | null
  currency: string
  status: JobStatus | string
  latitude: number | null
  longitude: number | null
  image_url: string | null
  image_urls?: string[]
  distance_km: number | null
  client_display_name: string | null
  client_avatar_url?: string | null
  client_username?: string | null
  client_concordium_verified?: boolean
  client_neighbourhood?: string | null
  provider_display_name: string | null
  provider_avatar_url?: string | null
  provider_username?: string | null
  provider_concordium_verified?: boolean
  applied?: boolean
  client_other_jobs?: Job[]
  x402_tx_hash: string | null
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface JobMessage {
  id: string
  job_id: string
  sender_id: string | null
  author_kind: MessageAuthor | string
  body: string
  sender_display_name: string | null
  is_demo: boolean
  edited_at?: string | null
  created_at: string
}

export interface JobRoom {
  job: Job
  client: User
  provider: User | null
  messages: JobMessage[]
  payment_status: string | null
}

export interface AgentStep {
  tool: string
  summary: string
  succeeded: boolean
  arguments?: Record<string, any> | null
  result?: Record<string, any> | null
  created_at: string | null
}

export interface AgentAction {
  id: string
  label: string
  kind: string
  target?: string | null
  payload?: Record<string, any> | null
}

export interface AgentRun {
  reply: string
  steps: AgentStep[]
  used_tools: string[]
  degraded: boolean
  actions?: AgentAction[]
}

export interface AgentTurn {
  id: string
  conversation_id: string
  role: string
  content: string
  steps?: AgentStep[] | null
  used_tools?: string[] | null
  actions?: AgentAction[] | null
  degraded?: boolean
  created_at: string
}

export interface AgentConversation {
  id: string
  title: string
  turns: AgentTurn[]
  created_at: string
}

export interface PushSubscriptionKeys {
  p256dh: string
  auth: string
}

export interface PushSubscriptionData {
  endpoint: string
  keys: PushSubscriptionKeys
  user_agent?: string | null
}

export interface PushStatus {
  subscribed: boolean
  count: number
}

export interface PushPublicKey {
  public_key: string
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  link?: string | null
  type: string
  tag?: string | null
  actions?: Array<{ action: string; title: string; job_id?: string }> | null
  is_read: boolean
  push_sent: boolean
  created_at: string
}

export interface AgentTools {
  tools: string[]
  llm_configured: boolean
  model: string | null
}

export interface AgentCardCheck {
  name: string
  passed: boolean
  detail: string
}

export interface AgentCard {
  card: {
    name?: string
    description?: string
    [key: string]: unknown
  }
  registered: boolean
  agent_id: string | null
  agent_verified: boolean
  agent_account_address: string | null
  registry_configured: boolean
  registry_address: string
  verification: {
    valid: boolean
    checks: AgentCardCheck[]
    failed: string[]
  }
  spending_limits: SpendingLimits
  is_demo: boolean
}

export interface RegistryAgentInfo {
  agent_id: string | null
  token_id: string | null
  token_address: string | null
  registered: boolean
  key: 'proxidai' | 'apex' | string
  name: string
  role: string
  type: 'b2c' | 'b2b' | string
  organization: string
  registry_address: string
  status: string
  card_url: string
  card_hash: string | null
  nft_owner: string | null
  account_address: string | null
  registered_at: string | null
  duplicate_token_ids: string[]
  duplicate_note: string | null
  description: string
}

export interface RegisterApexResult {
  txHash: string
  explorerUrl: string
  tokenId: string | null
  tokenAddress: string | null
  owner: string
  agentUri: string
  metadataHashHex: string
  cardByteLength: number
  registryAddress: string
  registered: boolean
}

export interface AgentIdentity {
  agent_account_address: string | null
  agent_verified: boolean
  agent_verification_ref: string | null
  human_verified: boolean
  human_account_address: string | null
  idp_configured: boolean
  separate_account: boolean
  is_demo: boolean
  note: string
}

export interface SpendingLimits {
  per_payment_cap: number
  daily_cap: number
  recipient_allowlist: string[]
  requires_human_approval: boolean
  enforced_by: string
}

export interface X402Receipt {
  id: string
  job_id: string
  amount: number
  currency: string
  status: X402Status | string
  network: string
  x402_tx_hash: string | null
  payer_account: string | null
  payee_account: string | null
  is_demo: boolean
  failure_reason: string | null
  created_at: string
  settled_at: string | null
  verified_account?: string | null
  zk_proof_ref?: string | null
  consent_hash?: string | null
  anchor_tx_hash?: string | null
}

export interface X402Action {
  configured: boolean
  status: X402Status | string
  message: string
  network: string
  receipt: X402Receipt | null
  requires_verification?: boolean
  zk_proof_ref?: string | null
  anchor_tx_hash?: string | null
}

export interface Verification {
  nonce: string
  purpose: string
  bound_domain: string
  status: VerificationStatus | string
  qr_payload: string | null
  request_anchor_ref: string | null
  audit_anchor_ref: string | null
  expires_at: string
  is_demo: boolean
  configured: boolean
  message: string
}

export interface Approval {
  status: string
  verified: boolean
  message: string
  proof_reference: string | null
  audit_anchor_ref: string | null
}

export interface ConsentRequest {
  scope: string
  amount?: number | null
  asset?: string | null
  recipient?: string | null
  job_id?: string | null
  summary?: string
}

export interface ConsentRecord {
  consented: boolean
  requires_verification: boolean
  verified_account: string | null
  zk_proof_ref: string | null
  consent_hash: string | null
  payload_hash: string | null
  anchor_tx_hash: string | null
  explorer_url: string | null
  audit_event_id: string | null
  message: string
}

export interface AuditRecord {
  id: string
  action: string
  subject_type: string
  subject_id?: string | null
  outcome: string
  created_at: string | null
  payload_hash: string
  anchor_tx_hash: string | null
  anchored_at: string | null
  explorer_url: string | null
  tamper_evident: boolean
  verified_account?: string | null
  zk_proof_ref?: string | null
  consent_hash?: string | null
  payment_tx_hash?: string | null
  receipt_id?: string | null
  detail?: Record<string, unknown>
}

export interface AuditTrailResponse {
  article_12_architecture: string
  total: number
  records: AuditRecord[]
}

export interface MapConfig {
  tile_url: string
  attribution: string
}
