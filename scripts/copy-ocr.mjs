// Copies the OCR engine and Thai + English language data into public/ocr,
// so the app serves them itself instead of loading them from a CDN.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const nm = path.join(root, 'node_modules')
const out = path.join(root, 'public', 'ocr')

const copies = [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // tesseract.js picks one of these by the browser's SIMD support; LSTM-only matches the models below.
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  // best_int: the accurate models from tessdata_best, integerised for speed.
  ['@tesseract.js-data/tha/4.0.0_best_int/tha.traineddata.gz', 'lang/tha.traineddata.gz'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
]

for (const [from, to] of copies) {
  const src = path.join(nm, from)
  const dest = path.join(out, to)
  if (!fs.existsSync(src)) throw new Error(`OCR file missing: ${from}. Run npm install.`)
  if (fs.existsSync(dest) && fs.statSync(dest).size === fs.statSync(src).size) continue
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(src, dest)
}
console.log('OCR files ready in public/ocr')
