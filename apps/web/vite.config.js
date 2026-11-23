import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Dev: /api/v1 diteruskan ke API lokal, atau ke Prism (`npm run mock`) yang melayani path tanpa /api/v1.
const target = process.env.API_PROXY ?? 'http://localhost:4010'
const isPrism = !process.env.API_PROXY

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/v1': {
        target,
        changeOrigin: true,
        rewrite: (path) => (isPrism ? path.replace(/^\/api\/v1/, '') : path),
      },
    },
  },
})
