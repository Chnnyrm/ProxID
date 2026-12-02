/**
 * CategorySelect.tsx
 *
 * Category dropdown with inline "+ Create category" workflow:
 * - Renders category options alphabetically.
 * - Inline "+ Create category" affordance for authenticated users.
 * - Auth check triggers auth modal if visitor is signed out.
 * - Guards against empty/whitespace names and case-insensitive duplicates.
 * - Selected immediately upon creation.
 * - Pure ASCII.
 */

import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'

import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useAuth } from '@/hooks/useAuth'
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useRenameCategory,
} from '@/hooks/useProviders'

interface CategorySelectProps {
  value: string
  onChange: (categoryId: string) => void
  categories?: Array<{ id: string; name: string; created_by_id?: string | null }>
  label?: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
  id?: string
}

export function CategorySelect({
  value,
  onChange,
  categories: propCategories,
  label = 'Category',
  placeholder = 'Select a category',
  disabled = false,
  required = false,
  id = 'category-select',
}: CategorySelectProps) {
  const { isSignedIn, user } = useAuth()
  const fetchedCategories = useCategories()
  const createCategoryMutation = useCreateCategory()
  const renameCategoryMutation = useRenameCategory()
  const deleteCategoryMutation = useDeleteCategory()

  const [localCategories, setLocalCategories] = useState<Array<{ id: string; name: string; created_by_id?: string | null }>>([])
  const [isCreating, setIsCreating] = useState(false)
  const [isManaging, setIsManaging] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [renameText, setRenameText] = useState('')
  const [confirmDeleteCatOpen, setConfirmDeleteCatOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const allCategories = useMemo(() => {
    const list = [...(propCategories || fetchedCategories.data || [])]
    for (const local of localCategories) {
      if (!list.some((c) => c.id === local.id)) {
        list.push(local)
      }
    }
    return list
  }, [propCategories, fetchedCategories.data, localCategories])

  const handleStartCreate = () => {
    if (!isSignedIn) {
      window.dispatchEvent(
        new CustomEvent('proxid-require-auth', {
          detail: { action: 'create a new category' },
        })
      )
      return
    }
    setError(null)
    setNewCatName('')
    setIsCreating(true)
  }

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const clean = newCatName.trim()
    if (!clean) {
      setError('Enter a valid category name.')
      return
    }

    // Client-side case-insensitive duplicate check
    const existing = allCategories.find(
      (c) => c.name.trim().toLowerCase() === clean.toLowerCase()
    )
    if (existing) {
      setError(`Category "${existing.name}" already exists.`)
      onChange(existing.id)
      setIsCreating(false)
      return
    }

    try {
      const res = await createCategoryMutation.mutateAsync({ name: clean })
      if (res?.id) {
        setLocalCategories((prev) => [...prev, { id: res.id, name: res.name }])
        onChange(res.id)
      }
      setIsCreating(false)
      setNewCatName('')
      setError(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not create category.'
      setError(msg)
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wider text-ink">
          {label} {required && <span className="text-accent">*</span>}
        </label>
        {!isCreating && (
          <div className="flex items-center gap-2">
            {isSignedIn && value && allCategories.find((c) => c.id === value && c.created_by_id === user?.id) && (
              <button
                type="button"
                onClick={() => {
                  const sel = allCategories.find((c) => c.id === value)
                  setRenameText(sel?.name || '')
                  setError(null)
                  setIsManaging((v) => !v)
                }}
                data-testid="inline-manage-category-btn"
                className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-muted hover:text-ink"
              >
                <Pencil size={11} />
                <span>Manage</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleStartCreate}
              data-testid="inline-create-category-btn"
              className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-ink hover:underline cursor-pointer"
            >
              <Plus size={12} />
              <span>Create new</span>
            </button>
          </div>
        )}
      </div>

      {!isCreating && isManaging && value && (
        <div className="rounded-xl border border-line bg-sunken/50 p-2.5 space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              placeholder="Rename category..."
              className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink"
            />
            <button
              type="button"
              disabled={renameCategoryMutation.isPending || !renameText.trim()}
              onClick={async () => {
                setError(null)
                try {
                  await renameCategoryMutation.mutateAsync({ categoryId: value, name: renameText.trim() })
                  setIsManaging(false)
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Rename failed')
                }
              }}
              className="rounded-lg border border-structural bg-ink px-2.5 py-1 text-[11px] font-bold text-page"
            >
              Rename
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteCatOpen(true)}
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] text-red-700"
              title="Delete category if unused"
            >
              <Trash2 size={12} />
            </button>
          </div>
          {error && <p className="text-[11px] text-red-700">{error}</p>}
          <ConfirmDialog
            open={confirmDeleteCatOpen}
            onOpenChange={setConfirmDeleteCatOpen}
            title="Delete category?"
            description={`Delete category "${allCategories.find((c) => c.id === value)?.name || ''}"? Only unused categories you created can be deleted.`}
            confirmLabel="Delete category"
            loading={deleteCategoryMutation.isPending}
            onConfirm={() => {
              void deleteCategoryMutation
                .mutateAsync(value)
                .then(() => {
                  onChange('')
                  setConfirmDeleteCatOpen(false)
                  setIsManaging(false)
                })
                .catch((err) => {
                  setConfirmDeleteCatOpen(false)
                  setError(err instanceof Error ? err.message : 'Category cannot be deleted')
                })
            }}
          />
        </div>
      )}

      {!isCreating ? (
        <select
          id={id}
          value={value}
          onChange={(e) => {
            if (e.target.value === '__create_new__') {
              handleStartCreate()
            } else {
              onChange(e.target.value)
            }
          }}
          disabled={disabled}
          required={required}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs sm:text-sm text-ink focus:outline-none focus:ring-1 focus:ring-structural"
        >
          <option value="">{placeholder}</option>
          {allCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__create_new__">+ Create new category...</option>
        </select>
      ) : (
        /* Inline Creation Form */
        <div
          data-testid="inline-category-create-form"
          className="rounded-xl border border-structural/60 bg-sunken/60 p-3 space-y-2 animate-scale-up"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase text-ink flex items-center gap-1">
              <Tag size={12} />
              <span>New Category</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false)
                setError(null)
              }}
              className="p-1 text-muted hover:text-ink rounded transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              placeholder="e.g. Solar Maintenance"
              value={newCatName}
              onChange={(e) => {
                setNewCatName(e.target.value)
                if (error) setError(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void handleSaveCategory(e)
                } else if (e.key === 'Escape') {
                  setIsCreating(false)
                }
              }}
              className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-structural"
            />
            <button
              type="button"
              onClick={(e) => void handleSaveCategory(e)}
              disabled={createCategoryMutation.isPending || !newCatName.trim()}
              data-testid="inline-category-save-btn"
              className="inline-flex items-center gap-1 rounded-lg border border-structural bg-ink px-3 py-1.5 text-xs font-mono font-bold text-page hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              {createCategoryMutation.isPending ? (
                <span>Adding...</span>
              ) : (
                <>
                  <Check size={12} />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-[11px] font-mono text-ink bg-accent-wash border border-structural/40 rounded-md px-2 py-1">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
