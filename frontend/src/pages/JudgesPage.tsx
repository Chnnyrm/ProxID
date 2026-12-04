/**
 * A single page for a judge who has three minutes and no context.
 *
 * Deliberately public and unauthenticated. It answers the four questions in order: what is this,
 * how do I try it, what proves it works, and what does not work. Every hash here resolves on
 * testnet, and the five-point status is fetched live rather than written down, so the page cannot
 * claim a pass the chain would not give.
 */
import { ExternalLink, Play, ShieldCheck, ShieldAlert, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAgentCardVerification } from '@/hooks/useAgent'

const LIVE = 'https://proxid-psi.vercel.app'
const VIDEO = 'https://youtu.be/UrRqYjkcP60'

type Check = { name: string; passed: boolean; detail?: string }
type VerifyState =
  | { kind: 'loading' }
  | { kind: 'ok'; passed: number; total: number; checks: Check[] }
  | { kind: 'error' }

const PROOF: { label: string; hash: string; what: string }[] = [
  {
    label: 'Sponsored settlement',
    hash: 'd01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09',
    what: 'Sponsor pays the fee, agent sends the funds, provider receives them',
  },
  {
    label: 'Sponsored settlement, second',
    hash: 'cf44be15d99adc9d8427a2962ec208b4a548e90c432942bbc78e82544730b9ff',
    what: 'The same three-account shape from a different job',
  },
  {
    label: 'Article 12 audit anchor',
    hash: '765addb96eaa1b636d1cbae4b663211b3654f99d9e7f310efffdca1877393dce',
    what: 'Ten salted records anchored with RegisterData',
  },
  {
    label: 'Agent card hash, token 1421',
    hash: 'a8c0930ae53c2a8d0ce6168dfc8f854786342bcbfe486beb877cfe5c3f3590f7',
    what: 'setAgentURI correcting the stored hash to the bytes we serve',
  },
  {
    label: 'Agent card hash, token 1600',
    hash: '16787db169c8dd5e88a0710ecb3cbb1006a277e7ae9fb46a9206f474956f978d',
    what: 'The same correction for the provider-side agent',
  },
]

function VerifiedRow({ label, on }: { label: string; on: boolean }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line last:border-0">
      {on ? (
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-mint" />
      ) : (
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-pink" />
      )}
      <span className="text-sm text-ink">{label}</span>
    </div>
  )
}

export function JudgesPage() {
  const { data, isError, isLoading } = useAgentCardVerification('proxidai')
  const state: VerifyState = isLoading
    ? { kind: 'loading' }
    : isError || !data
      ? { kind: 'error' }
      : {
          kind: 'ok',
          passed: (data.checks ?? []).filter((c: Check) => c.passed).length,
          total: (data.checks ?? []).length,
          checks: data.checks ?? [],
        }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-rise">
      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">For judges</p>
        <h1 className="font-display text-4xl sm:text-5xl leading-none text-ink">
          Local work from someone whose humanity is proven
        </h1>
        <p className="text-ink-muted max-w-2xl">
          ProxID is a local services marketplace whose AI agent can find, hire and pay real
          tradespeople. The agent can move money, which raises the question of who is behind it.
          Everything on this page exists to answer that question on Concordium testnet.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={VIDEO}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-pink px-4 py-2.5 text-sm font-semibold text-ink"
          >
            <Play size={16} /> Watch three minutes
          </a>
          <a
            href={`${LIVE}/services?demo=1`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink"
          >
            <MapPin size={16} /> Run the tour hands-free
          </a>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">Try it in thirty seconds</h2>
        <ol className="space-y-2 text-sm text-ink-muted list-decimal pl-5">
          <li>Open the live app and choose Sign in.</li>
          <li>
            Select Continue as demo. That account is already onboarded as Ada in Yaba, Lagos, so
            the map and the agent have real data to work with.
          </li>
          <li>Ask the agent: my back hurts. It should return physiotherapy within a radius.</li>
          <li>
            Open the agent page and look for the two registered tokens, then press the five-point
            check.
          </li>
        </ol>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">Live five-point verification</h2>
        <p className="text-sm text-ink-muted">
          Fetched from the registry as this page loads, not written down here.
        </p>
        {state.kind === 'loading' && <p className="text-sm text-ink-muted">Checking the chain.</p>}
        {state.kind === 'error' && (
          <p className="text-sm text-ink-muted">
            The check could not run from this browser. Open the agent page in the app, or call
            the endpoint directly.
          </p>
        )}
        {state.kind === 'ok' && (
          <>
            <p className="font-mono text-sm text-mint">
              {state.passed}/{state.total} checks passed for token 1421
            </p>
            <div>
              {state.checks.map((c) => (
                <VerifiedRow key={c.name} label={c.detail || c.name} on={c.passed} />
              ))}
            </div>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">Everything below resolves on testnet</h2>
        <div className="space-y-2">
          {PROOF.map((p) => (
            <a
              key={p.hash}
              href={`https://ccdexplorer.io/testnet/transaction/${p.hash}`}
              target="_blank"
              rel="noreferrer"
              className="block rounded-xl border border-line p-3 hover:bg-sunken transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-ink">{p.label}</span>
                <ExternalLink size={14} className="shrink-0 text-ink-muted" />
              </div>
              <p className="text-xs text-ink-muted mt-1">{p.what}</p>
              <p className="font-mono text-[11px] text-ink-muted mt-1 break-all">{p.hash}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">What does not work, said plainly</h2>
        <VerifiedRow label="Both agent tokens are owned by one verified account, so B2B and B2C are roles rather than separate companies." on={false} />
        <VerifiedRow label="Protocol-Level Tokens are not used, because testnet does not have them. A capped low-balance account stands in." on={false} />
        <VerifiedRow label="Delegated agent identity runs only on DevNet, so it is not in this build." on={false} />
        <VerifiedRow label="Settlement uses CCD rather than a stablecoin, which is a testnet convenience and not a production choice." on={false} />
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">What replaces each of those</h2>
        <ul className="space-y-2 text-sm text-ink-muted">
          <li>Protocol-level account locks move the spend caps out of our code and into the account itself.</li>
          <li>A MiCA-regulated stablecoin issued as a PLT replaces CCD, so a tradesperson is paid in something stable against the naira.</li>
          <li>Once Agent IDP leaves DevNet, the shared sponsor becomes a per-user delegated credential.</li>
          <li>The company agent gets registered under a business identity provider, so the split reflects two entities.</li>
        </ul>
        <p className="text-sm text-ink-muted pt-2">
          The README has the full path, with the code each change touches.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-2">
        <h2 className="font-display text-2xl text-ink">Links</h2>
        {[
          ['Live app', LIVE],
          ['Guided tour', `${LIVE}/services?demo=1`],
          ['Video', VIDEO],
          ['Agent card, token 1421', `${LIVE}/agent-card.json`],
          ['Agent card, token 1600', `${LIVE}/apex-agent-card.json`],
          ['Concordium registry', 'https://agent-registry.concordium.com/dashboard?network=testnet'],
          ['Facilitator health', 'https://proxid.onrender.com/health'],
          ['Source', 'https://github.com/Ksschkw/ProxID'],
        ].map(([label, href]) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between py-2 border-b border-line last:border-0 text-sm text-ink hover:text-pink transition-colors"
          >
            <span>{label}</span>
            <ExternalLink size={14} />
          </a>
        ))}
        <p className="text-sm text-ink-muted pt-3">
          Prefer reading? <Link to="/" className="underline">The landing page</Link> has the
          product story, and the README has the engineering detail.
        </p>
      </section>
    </div>
  )
}

export default JudgesPage
