import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    restoreMocks: true,
    clearMocks: true,
    coverage: { provider: 'v8', reporter: ['text', 'html'], exclude: ['src/tests/**', '**/*.d.ts'] },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: (id) =>
          id.includes('node_modules/recharts')
            ? 'charts'
            : id.includes('node_modules/@tanstack')
              ? 'query'
              : undefined,
      },
    },
  },
})
