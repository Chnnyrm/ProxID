import { describe, expect, it, vi } from 'vitest'

import { useUndoStore } from '@/store/undoStore'

describe('useUndoStore reversibility contract', () => {
  it('shows notice, runs undo handler once, and clears notice', async () => {
    const restoreFn = vi.fn(async () => {})
    useUndoStore.getState().showNotice('Paused "Emergency Plumbing".', restoreFn)

    const notice = useUndoStore.getState().notice
    expect(notice).not.toBeNull()
    expect(notice?.message).toContain('Emergency Plumbing')

    await useUndoStore.getState().runUndo()
    expect(restoreFn).toHaveBeenCalledTimes(1)
    expect(useUndoStore.getState().notice).toBeNull()
    expect(useUndoStore.getState().busy).toBe(false)
  })

  it('dismisses notice without calling undo', () => {
    const restoreFn = vi.fn()
    useUndoStore.getState().showNotice('Deleted listing.', restoreFn)
    useUndoStore.getState().dismiss()

    expect(useUndoStore.getState().notice).toBeNull()
    expect(restoreFn).not.toHaveBeenCalled()
  })
})
