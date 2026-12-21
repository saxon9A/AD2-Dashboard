import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En développement, l'API Python tourne sur le port 8000 : Vite lui transmet les appels /api.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8000' } },
  build: { chunkSizeWarningLimit: 1200 },
})
