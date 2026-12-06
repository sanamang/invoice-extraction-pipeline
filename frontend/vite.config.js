import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // `vite build --mode demo` produces the static GitHub Pages demo in ../docs.
  ...(mode === 'demo' && {
    base: './',
    build: { outDir: '../docs', emptyOutDir: false },
  }),
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
      '/static': 'http://localhost:8000',
    },
  },
}))
