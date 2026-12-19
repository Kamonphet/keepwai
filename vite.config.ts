import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `vite preview` serves the same security headers as production (vercel.json), so CSP problems show up locally.
// Not in dev: Vite's dev server injects inline scripts the policy would block.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}
const site = vercel.headers.find((h) => h.source === '/(.*)')!.headers
const previewHeaders = Object.fromEntries(
  site.filter((h) => h.key !== 'Strict-Transport-Security').map((h) => [h.key, h.key === 'Content-Security-Policy' ? h.value.replace('; upgrade-insecure-requests', '') : h.value]),
)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5178 },
  preview: { headers: previewHeaders },
})
