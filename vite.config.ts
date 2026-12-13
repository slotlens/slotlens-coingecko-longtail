import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const { VITE_API_BASE_URL = 'https://app.slotlens.io' } = loadEnv(mode, process.cwd(), 'VITE_API_BASE_URL')

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      // Keep API requests and token images same-origin in dev and preview.
      proxy: { '/api/v1': { target: VITE_API_BASE_URL, changeOrigin: true } },
    },
  }
})
