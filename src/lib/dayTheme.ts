/**
 * Thai colour of the day: the accent follows the weekday (Sunday red, Monday
 * yellow, … Saturday violet). The colours themselves live in index.css under
 * :root[data-day]; this only sets the attribute and the bits CSS cannot reach.
 */

/** Fill colour per weekday, 0 = Sunday. Keep in step with --day-500 in index.css. */
const DAY_FILL = ['#dc2626', '#eab308', '#db2777', '#15803d', '#c2410c', '#0277b6', '#7c3aed']
/** Bookmark colour on the favicon; Monday's yellow needs a dark mark. */
const DAY_MARK = ['#fee2e2', '#422006', '#fce7f3', '#dcfce7', '#ffedd5', '#e0f2fe', '#ede9fe']

function favicon(day: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="${DAY_FILL[day]}"/>` +
    `<path d="M11 8h10a1 1 0 0 1 1 1v15.2a.6.6 0 0 1-1 .45L16 20.5l-5 4.15a.6.6 0 0 1-1-.45V9a1 1 0 0 1 1-1Z" fill="${DAY_MARK[day]}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function applyDayTheme(date = new Date()) {
  const day = date.getDay()
  document.documentElement.dataset.day = String(day)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', DAY_FILL[day])
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon) icon.href = favicon(day)
}

/** Applies today's colour now and again at each local midnight. */
export function startDayTheme() {
  applyDayTheme()
  const scheduleNext = () => {
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
    setTimeout(() => {
      applyDayTheme()
      scheduleNext()
    }, next.getTime() - now.getTime())
  }
  scheduleNext()
  // A sleeping laptop can skip the timer; check again when the tab comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') applyDayTheme()
  })
}
