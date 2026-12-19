import { useEffect, useState } from 'react'

export type SchemePref = 'system' | 'light' | 'dark'
const KEY = 'keepwai:scheme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function readScheme(): SchemePref {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

/** Sets html[data-scheme]; index.html does the same before first paint. */
export function applyScheme(pref: SchemePref) {
  const dark = pref === 'dark' || (pref === 'system' && media().matches)
  document.documentElement.dataset.scheme = dark ? 'dark' : 'light'
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

export function useColorScheme() {
  const [pref, setPref] = useState<SchemePref>(readScheme)

  useEffect(() => {
    applyScheme(pref)
    if (pref !== 'system') return
    const m = media()
    const onChange = () => applyScheme('system')
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [pref])

  const set = (p: SchemePref) => {
    if (p === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, p)
    setPref(p)
  }
  return [pref, set] as const
}
