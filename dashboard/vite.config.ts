import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const parent = fileURLToPath(new URL('..', import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // dedupe: `../shared` imports React too, and must get this app's copy.
  resolve: { alias: { '@shared': `${parent}shared` }, dedupe: ['react'] },
  server: { port: 5174, strictPort: true, fs: { allow: [parent] } },
})
