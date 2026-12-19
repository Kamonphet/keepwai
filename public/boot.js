// Runs before the stylesheet paints: colour of the day and light/dark scheme.
// src/lib/dayTheme.ts and src/lib/colorScheme.ts take over after the app loads.
;(function (d) {
  d.dataset.day = String(new Date().getDay())
  var s = null
  try {
    s = localStorage.getItem('keepwai:scheme')
  } catch (e) {}
  var dark = s === 'dark' || (s !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  d.dataset.scheme = dark ? 'dark' : 'light'
  d.style.colorScheme = dark ? 'dark' : 'light'
})(document.documentElement)
