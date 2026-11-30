import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Dev: /api/v1 diteruskan ke API lokal (apps/api). Prism (`npm run mock`, port 4010) melayani path tanpa /api/v1.
export default defineConfig(({ mode }) => {
  // loadEnv: process.env tidak berisi isi .env saat config dibaca.
  const target = loadEnv(mode, process.cwd(), '').API_PROXY || 'http://localhost:3000'
  const isPrism = target.endsWith(':4010')
  return {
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
  }
})
