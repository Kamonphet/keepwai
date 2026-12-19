import { useSyncExternalStore } from 'react'

export interface Celebration {
  id: number
  boardTitle: string
}

let current: Celebration | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** Shows the mascot's "done" pose for a board whose tasks are now all ticked. */
export function celebrate(boardTitle: string) {
  current = { id: Date.now(), boardTitle }
  emit()
}

export function endCelebration(id: number) {
  if (current?.id !== id) return
  current = null
  emit()
}

export const useCelebration = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
