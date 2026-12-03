import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Local API functions live in /api and run via `vercel dev` (see package.json's
    // "dev:api" script), not Vite. Proxying keeps the fast Vite dev server (this one,
    // port 5173) as the single thing your browser talks to.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
  },
})
