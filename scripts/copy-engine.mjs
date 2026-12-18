// Kopiert die Stockfish-Engine (lite, single-threaded, ~1,8 MB) nach public/engine,
// damit sie als Web Worker geladen werden kann. Läuft automatisch nach `npm install`.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const binDir = join(dirname(require.resolve('stockfish/package.json')), 'bin')
const outDir = fileURLToPath(new URL('../public/engine/', import.meta.url))
mkdirSync(outDir, { recursive: true })
copyFileSync(join(binDir, 'stockfish-19-lite-single.js'), join(outDir, 'stockfish.js'))
copyFileSync(join(binDir, 'stockfish-19-lite-single.wasm'), join(outDir, 'stockfish.wasm'))
console.log('Stockfish nach public/engine kopiert')
