import { useEffect, useRef } from 'react'
import type { Item, LinkPreview } from '../types'
import { hostOf } from './format'
import { supabase } from '../sync/client'

type Save = (id: string, patch: Partial<Item>) => void

const isWeb = (url?: string) => !!url && /^https?:\/\//i.test(url)

export const needsPreview = (it: Item) => it.kind !== 'task' && it.kind !== 'video' && isWeb(it.url) && !it.previewAt

/** Titles the app made up from the address, which a page's real title should replace. */
function autoTitle(it: Item) {
  const host = hostOf(it.url)
  return it.title === it.url || it.title === host || (!!host && it.title.endsWith(`— ${host}`))
}

/**
 * Fetches previews for links not fetched yet, one at a time, through the
 * link-preview Edge Function. Needs a signed-in account; does nothing otherwise.
 */
export function useLinkPreviews(items: Item[], enabled: boolean, save: Save) {
  const running = useRef(false)
  const failed = useRef(new Set<string>())
  const latest = useRef(items)
  latest.current = items

  useEffect(() => {
    if (!enabled || !supabase || running.current || !navigator.onLine) return
    if (!items.some((it) => needsPreview(it) && !failed.current.has(it.id))) return
    running.current = true
    const client = supabase
    ;(async () => {
      try {
        for (;;) {
          const next = latest.current.find((it) => needsPreview(it) && !failed.current.has(it.id))
          if (!next || !navigator.onLine) return
          const { data, error } = await client.functions.invoke<LinkPreview & { title?: string }>('link-preview', {
            body: { url: next.url },
          })
          if (error) {
            // Rate limit, not deployed yet, or offline: try again next session.
            failed.current.add(next.id)
            continue
          }
          const now = latest.current.find((it) => it.id === next.id)
          if (!now || now.url !== next.url) continue
          const { title, ...rest } = data ?? {}
          const preview = rest.description || rest.image || rest.site ? rest : undefined
          save(next.id, {
            preview,
            previewAt: Date.now(),
            ...(title && autoTitle(now) ? { title } : {}),
          })
        }
      } finally {
        running.current = false
      }
    })()
  }, [items, enabled, save])
}
