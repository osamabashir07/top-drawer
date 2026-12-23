import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'client',
  plugins: [vue()],
  // While developing, Vite serves the Vue app and passes /api calls on to Express.
  server: {
    proxy: { '/api': `http://localhost:${process.env.PORT ?? 3000}` },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
})
