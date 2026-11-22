import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    proxy: {
      // Local relay for the Garmin Connect Personal API (it blocks direct browser calls).
      // Same path as the hosted relay (Vercel function, milestone 8), so the app code doesn't change.
      // See docs/integrations-plan.md.
      '/api/garmin': {
        target: 'https://personal.connectapi.garmin.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/garmin/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (req) => {
            // Forward only what Garmin needs: no browser origin, page or cookies
            for (const h of ['origin', 'referer', 'cookie']) req.removeHeader(h)
          })
          // Lets the app tell "relay answered" apart from "no relay on this site" (src/data/garminFetch.ts)
          proxy.on('proxyRes', (res) => {
            res.headers['x-pocketpacer-relay'] = 'vite'
          })
        },
      },
    },
  },
})
