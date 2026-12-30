import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          variations: ['./src/data/book.json'],
          replies: ['./src/data/replies.ts'],
          white: ['./src/data/white.ts'],
          black: ['./src/data/black.ts'],
        },
      },
    },
  },
})
