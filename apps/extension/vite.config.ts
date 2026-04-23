import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { cpSync, mkdirSync } from 'fs';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'copy-extension-assets',
      closeBundle() {
        // Copy manifest.json to dist
        cpSync(
          resolve(__dirname, 'public/manifest.json'),
          resolve(__dirname, 'dist/manifest.json')
        );
        // Copy icons to dist
        try {
          mkdirSync(resolve(__dirname, 'dist/icons'), { recursive: true });
          cpSync(
            resolve(__dirname, 'public/icons'),
            resolve(__dirname, 'dist/icons'),
            { recursive: true }
          );
        } catch {
          // Icons may not exist yet
        }
      },
    },
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        background: resolve(__dirname, 'src/background/service-worker.ts'),
        offscreen: resolve(__dirname, 'src/offscreen/offscreen.html'),
        content: resolve(__dirname, 'src/content/meet.ts'),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === 'background') return 'background/service-worker.js';
          if (chunk.name === 'content') return 'content/meet.js';
          return '[name]/[name].js';
        },
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
    target: 'esnext',
    minify: false,
    sourcemap: true,
  },
  // Don't use publicDir since we copy manually
  publicDir: false,
});
