import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          variations: ['./src/data/book.json'],
          white: ['./src/data/white.ts'],
          black: ['./src/data/black.ts'],
        },
      },
    },
  },
})
