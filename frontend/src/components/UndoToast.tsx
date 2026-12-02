/**
 * UndoToast.tsx - Non-blocking floating bar with Undo action for reversible mutations.
 * Pure ASCII.
 */

import { RotateCcw, X } from 'lucide-react'
import { useEffect } from 'react'

import { useUndoStore } from '@/store/undoStore'

export function UndoToast() {
  const notice = useUndoStore((state) => state.notice)
  const busy = useUndoStore((state) => state.busy)
  const dismiss = useUndoStore((state) => state.dismiss)
  const runUndo = useUndoStore((state) => state.runUndo)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => {
      dismiss()
    }, 9000)
    return () => clearTimeout(timer)
  }, [notice, dismiss])

  if (!notice) return null

  return (
    <div
      role="status"
      data-testid="undo-toast"
      className="fixed bottom-20 left-4 right-4 sm:bottom-6 sm:left-28 sm:right-auto sm:max-w-md z-[1250] flex items-center justify-between gap-3 rounded-xl border-2 border-structural bg-surface px-4 py-3 shadow-xl animate-fade-rise"
    >
      <span className="text-xs font-medium text-ink">{notice.message}</span>
      <div className="flex items-center gap-2 shrink-0">
        {notice.onUndo && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runUndo()}
            data-testid="undo-toast-btn"
            className="inline-flex items-center gap-1 rounded-lg border border-structural bg-accent px-2.5 py-1 text-xs font-mono font-bold text-ink hover:opacity-90 disabled:opacity-50"
          >
            <RotateCcw size={12} />
            <span>{busy ? 'Undoing...' : 'Undo'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss message"
          className="rounded p-1 text-muted hover:text-ink"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
