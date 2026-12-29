import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

// Tells the service worker which files make up this version, so the app opens without
// signal right after an update and not only once every file has been loaded a second time.
function precache() {
  return {
    name: 'gymlog-precache',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const files = Object.keys(bundle)
        .filter(f => /\.(js|css|woff2)$/.test(f) && !/latin-ext|vietnamese/.test(f))
        .map(f => `/${f}`).sort()
      const html = readFileSync(join(dir, 'index.html'), 'utf8')
      const version = createHash('sha256').update(files.join() + html).digest('hex').slice(0, 10)
      const sw = join(dir, 'sw.js')
      const out = readFileSync(sw, 'utf8').replace("'dev'", `'${version}'`).replace('/* build files */', files.map(f => `'${f}',`).join(' '))
      if (!out.includes(version) || !out.includes(files[0])) throw new Error('sw.js placeholders not found')
      writeFileSync(sw, out)
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    precache(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
})
