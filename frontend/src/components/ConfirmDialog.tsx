/**
 * ConfirmDialog.tsx - Confirmation modal before destructive or irreversible actions.
 * Pure ASCII, palette compliant.
 */

import { AlertTriangle, Loader2, X } from 'lucide-react'
import { useEffect } from 'react'

import { Button } from '@/components/ui/button'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  loading?: boolean
  onConfirm: () => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, loading, onOpenChange])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-ink/60 backdrop-blur-xs animate-fade-rise"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onOpenChange(false)
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border-2 border-structural bg-surface p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                destructive
                  ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                  : 'border-structural bg-sunken text-ink'
              }`}
            >
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm text-muted leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !loading && onOpenChange(false)}
            className="rounded-lg p-1 text-muted hover:bg-sunken hover:text-ink"
            aria-label="Close confirmation dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-line">
          <Button
            type="button"
            intent="secondary"
            size="sm"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            intent={destructive ? 'danger' : 'primary'}
            size="sm"
            disabled={loading}
            onClick={onConfirm}
            data-testid="confirm-dialog-submit"
          >
            {loading && <Loader2 size={14} className="mr-1.5 animate-spin" />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
