import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const srcDir = decodeURI(new URL('./src', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
          motion: ['framer-motion', 'lucide-react'],
          supabase: ['@supabase/supabase-js', 'zod'],
        },
      },
    },
  },
});
