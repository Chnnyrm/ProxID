/**
 * undoStore.ts - Reversibility toast queue for Undo actions across entities.
 * Pure ASCII.
 */

import { create } from 'zustand'

export interface UndoNotice {
  id: string
  message: string
  onUndo?: () => Promise<void> | void
}

interface UndoState {
  notice: UndoNotice | null
  busy: boolean
  showNotice: (message: string, onUndo?: () => Promise<void> | void) => void
  dismiss: () => void
  runUndo: () => Promise<void>
}

export const useUndoStore = create<UndoState>((set, get) => ({
  notice: null,
  busy: false,

  showNotice: (message, onUndo) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    set({ notice: { id, message, onUndo }, busy: false })
  },

  dismiss: () => set({ notice: null, busy: false }),

  runUndo: async () => {
    const current = get().notice
    if (!current?.onUndo || get().busy) return
    set({ busy: true })
    try {
      await current.onUndo()
    } finally {
      set({ notice: null, busy: false })
    }
  },
}))
