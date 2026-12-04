/**
 * A page for a judge who has three minutes and no context.
 *
 * Public and unauthenticated. The video is embedded rather than linked, and the chapters seek it
 * by posting to the player, so a judge can jump to whichever claim they want to check instead of
 * watching linearly. The five-point status is fetched live, so the page cannot claim a pass the
 * chain would not give.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, Play, Pause, Volume2, VolumeX, ShieldCheck, ShieldAlert, MapPin } from 'lucide-react'
import { useAgentCardVerification } from '@/hooks/useAgent'

const LIVE = 'https://proxid-psi.vercel.app'
const VIDEO_ID = 'UrRqYjkcP60'
const VIDEO_URL = `https://youtu.be/${VIDEO_ID}`

type Check = { name: string; passed: boolean; detail?: string }

const CHAPTERS: { at: number; label: string }[] = [
  { at: 0, label: 'The problem, and the app' },
  { at: 15, label: 'Forms fail in an emergency' },
  { at: 34, label: 'The agent can move money' },
  { at: 45, label: 'Concordium answers who is behind it' },
  { at: 53, label: 'Identity, proven in zero knowledge' },
  { at: 85, label: 'Agent identity, who owns proxidAI and Apex' },
  { at: 123, label: 'Payments across three sponsored accounts' },
  { at: 153, label: 'Accountability and erasure' },
  { at: 173, label: 'What is live on testnet today' },
]

const EVIDENCE: { src: string; alt: string; title: string; note: string; href?: string; tag?: string }[] = [
  {
    src: '/tour-evidence/16-registry-dashboard.png',
    alt: 'Concordium agent registry dashboard listing three agents under one owner',
    title: 'The registry, their page',
    note: 'Concordium\'s own dashboard, contract 12802,0. Token 1421, 1600 and a duplicate 1422, all under one owner.',
    href: 'https://agent-registry.concordium.com/dashboard?network=testnet',
    tag: 'independent',
  },
  {
    src: '/tour-evidence/17-registry-apex.png',
    alt: 'Agent 1600 detail page showing the metadata hash and owner',
    title: 'Token 1600 on chain',
    note: 'Owner, metadata hash and card URL as the registry stores them. The hash here is the corrected one.',
    href: 'https://agent-registry.concordium.com/dashboard?network=testnet',
    tag: 'independent',
  },
  {
    src: '/tour-evidence/05-agent-identity.png',
    alt: 'Five point agent card verification running inside the app',
    title: 'Five-point check, in the app',
    note: 'Registry address, status, card URL, hash match, owner. It runs live and goes red if any one fails.',
    href: LIVE + '/agent',
    tag: 'live',
  },
  {
    src: '/tour-evidence/06-verification.png',
    alt: 'Concordium Verify and Access modal with zero knowledge proof states',
    title: 'Identity, proven in zero knowledge',
    note: 'The Verify and Access SDK. A real adult, over eighteen, with no name, birth date or address revealed.',
    href: LIVE + '/profile',
    tag: 'live',
  },
  {
    src: '/tour-evidence/09-explorer.png',
    alt: 'CCDExplorer transaction showing a sponsored Concordium transfer',
    title: 'Settlement on CCDExplorer',
    note: 'Three accounts on one transaction: sponsor pays the fee, payer sends, provider receives.',
    href: 'https://ccdexplorer.io/testnet/transaction/d01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09',
    tag: 'on chain',
  },
  {
    src: '/tour-evidence/08-activity.png',
    alt: 'Audit trail showing salted records and anchoring status',
    title: 'Article 12 audit trail',
    note: 'Records stay off chain with a random salt. Only the hash is anchored, so erasure still works.',
    href: LIVE + '/activity',
    tag: 'live',
  },
  {
    src: '/tour-evidence/13-notification.png',
    alt: 'Rich push notification with Apply, Dismiss and an inline reply field',
    title: 'It acts outside the app',
    note: 'Apply and inline reply run inside the service worker, so the tab never opens.',
    tag: 'live',
  },
  {
    src: '/tour-evidence/07-payment.png',
    alt: 'Job room payment panel showing x402 settlement',
    title: 'x402, in a job room',
    note: 'A request that asks to be paid before it answers, with the consent step before anything moves.',
    href: LIVE + '/jobs',
    tag: 'live',
  },
]

const PROOF: { label: string; hash: string; what: string }[] = [
  {
    label: 'Sponsored settlement',
    hash: 'd01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09',
    what: 'Sponsor pays the fee, agent sends the funds, provider receives them',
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

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function Row({ label, on }: { label: string; on: boolean }) {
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
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [active, setActive] = useState(0)

  const { data, isError, isLoading } = useAgentCardVerification('proxidai')
  const checks: Check[] = data?.checks ?? []
  const passed = checks.filter((c) => c.passed).length

  /** Post a command to the YouTube player. enablejsapi=1 is required for this to land. */
  const send = useCallback((func: string, args: unknown[] = []) => {
    frameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*'
    )
  }, [])

  const seek = useCallback(
    (seconds: number, index: number) => {
      send('seekTo', [seconds, true])
      send('playVideo')
      setPlaying(true)
      setActive(index)
    },
    [send]
  )

  // Track which chapter is playing without the player API, by counting from the last seek.
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setActive((i) => (i + 1 < CHAPTERS.length ? i : i)), 1000)
    return () => window.clearInterval(timer)
  }, [playing])

  const togglePlay = () => {
    if (playing) {
      send('pauseVideo')
      setPlaying(false)
    } else {
      send('playVideo')
      setPlaying(true)
    }
  }

  const toggleMute = () => {
    send(muted ? 'unMute' : 'mute')
    setMuted((m) => !m)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-10 animate-fade-rise">
      <header className="space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-pink" />
          Judge guide, Concordium testnet
        </p>
        <h1 className="font-display text-4xl sm:text-6xl leading-[0.95] text-ink max-w-3xl">
          Local work from someone whose <span className="text-pink">humanity is proven</span>
        </h1>
        <p className="text-ink-muted max-w-2xl text-lg">
          ProxID is a local services marketplace whose AI agent can find, hire and pay real
          tradespeople. The agent can move money, which raises the question of who is behind it.
          Everything here answers that on Concordium testnet.
        </p>
        <div className="flex items-center gap-4 pt-2">
          <div className="flex items-center gap-2">
            <img src="/brands/concordium.svg" alt="" className="h-7 w-7" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
              Built on Concordium
            </span>
          </div>
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <img src="/brands/concordium-small.svg" alt="" className="h-5 w-5 opacity-70" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
              CIS-8004 registry
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {['CIS-8004 12802,0', 'x402 payments', 'Zero-knowledge identity', 'Article 12 anchoring'].map((t) => (
            <span key={t} className="rounded-full border border-line px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t}
            </span>
          ))}
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] items-start">
        <div className="mx-auto w-full max-w-[320px]">
          <div className="relative rounded-[2.2rem] border-[3px] border-ink bg-ink p-2.5 shadow-2xl">
            <div className="relative overflow-hidden rounded-[1.7rem] bg-black aspect-[9/19]">
              <iframe
                ref={frameRef}
                title="ProxID three minute demo"
                src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?enablejsapi=1&playsinline=1&rel=0&modestbranding=1`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink"
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-ink"
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
          <a
            href={VIDEO_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block text-center font-mono text-[11px] uppercase tracking-widest text-ink-muted hover:text-pink"
          >
            Open on YouTube
          </a>
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-2xl text-ink">Jump to a claim</h2>
          <p className="text-sm text-ink-muted">
            Each one seeks the video. Nothing is described that the video does not show.
          </p>
          <ol className="space-y-1">
            {CHAPTERS.map((c, i) => (
              <li key={c.label}>
                <button
                  type="button"
                  onClick={() => seek(c.at, i)}
                  className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    active === i
                      ? 'border-pink bg-surface'
                      : 'border-line bg-surface hover:border-ink-muted'
                  }`}
                >
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums w-10 shrink-0">
                    {mmss(c.at)}
                  </span>
                  <span className="text-sm text-ink flex-1">{c.label}</span>
                  <Play size={12} className="shrink-0 text-ink-muted" />
                </button>
              </li>
            ))}
          </ol>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h3 className="font-display text-lg text-ink mb-2">Try it yourself</h3>
            <ol className="space-y-1.5 text-sm text-ink-muted list-decimal pl-4">
              <li>Open the live app and choose Sign in, then Continue as demo.</li>
              <li>That account is Ada, already onboarded in Yaba, Lagos, so the map has real data.</li>
              <li>Ask the agent: my back hurts.</li>
              <li>Open the agent page and press the five-point check.</li>
            </ol>
            <a
              href={`${LIVE}/services?demo=1`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-pink px-3 py-2 text-sm font-semibold text-ink"
            >
              <MapPin size={14} /> Run the tour hands-free
            </a>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">Live five-point verification</h2>
        <p className="text-sm text-ink-muted">Fetched from the registry as this page loads.</p>
        {isLoading && <p className="text-sm text-ink-muted">Checking the chain.</p>}
        {isError && (
          <p className="text-sm text-ink-muted">
            The check could not run from this browser. Open the agent page in the app, or call
            the endpoint directly.
          </p>
        )}
        {!isLoading && !isError && checks.length > 0 && (
          <>
            <p className="font-mono text-sm text-mint">
              {passed}/{checks.length} checks passed for token 1421
            </p>
            <div>
              {checks.map((c) => (
                <Row key={c.name} label={c.detail || c.name} on={c.passed} />
              ))}
            </div>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-2xl text-ink">Everything below resolves on testnet</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {PROOF.map((p) => (
            <a
              key={p.hash}
              href={`https://ccdexplorer.io/testnet/transaction/${p.hash}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-line p-3 hover:bg-sunken transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{p.label}</span>
                <ExternalLink size={13} className="shrink-0 text-ink-muted" />
              </div>
              <p className="text-xs text-ink-muted mt-1">{p.what}</p>
              <p className="font-mono text-[10px] text-ink-muted mt-1 break-all">{p.hash}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl text-ink">What the evidence looks like</h2>
          <img src="/brands/concordium-with-letters.svg" alt="Concordium" className="h-6 opacity-70" />
        </div>
        <p className="text-sm text-ink-muted max-w-2xl">
          Captured from the running app and from Concordium's own services. The registry pages are
          theirs, not ours, which is why they are here.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {EVIDENCE.map((e) => (
            <figure key={e.src} className="rounded-2xl border border-line bg-surface overflow-hidden">
              <img src={e.src} alt={e.alt} className="w-full border-b border-line" loading="lazy" />
              <figcaption className="p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{e.title}</span>
                  {e.href && (
                    <a href={e.href} target="_blank" rel="noreferrer" className="shrink-0 text-ink-muted hover:text-pink" aria-label={`Open ${e.title}`}>
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">{e.note}</p>
                {e.tag && (
                  <span className="inline-block rounded-full border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    {e.tag}
                  </span>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-1">
        <h2 className="font-display text-2xl text-ink mb-3">What does not work, said plainly</h2>
        <Row label="Both agent tokens share one verified owner, so B2B and B2C are roles rather than separate companies." on={false} />
        <Row label="Protocol-Level Tokens are unused because testnet does not have them; a capped low-balance account stands in." on={false} />
        <Row label="Delegated agent identity runs only on DevNet, so it is not in this build." on={false} />
        <Row label="Settlement uses CCD rather than a stablecoin, a testnet convenience rather than a production choice." on={false} />
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-2">
        <h2 className="font-display text-2xl text-ink mb-2">Links</h2>
        {[
          ['Live app', LIVE],
          ['Guided tour', `${LIVE}/services?demo=1`],
          ['Video', VIDEO_URL],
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
            <ExternalLink size={13} />
          </a>
        ))}
      </section>
    </div>
  )
}

export default JudgesPage
