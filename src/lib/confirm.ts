import { useSyncExternalStore } from 'react'

export interface ConfirmOptions {
  title: string
  body?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Red confirm button, for deleting or replacing data. */
  danger?: boolean
}

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void
}

let current: Pending | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** The app's own confirmation dialog. Works outside React too; resolves true on confirm. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  // A second question while one is open cancels the first, so nothing is left hanging.
  current?.resolve(false)
  return new Promise((resolve) => {
    current = { ...options, resolve }
    emit()
  })
}

export function answerConfirm(ok: boolean) {
  const p = current
  current = null
  emit()
  p?.resolve(ok)
}

export const usePendingConfirm = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
