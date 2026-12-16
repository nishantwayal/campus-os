import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const srcDir = decodeURI(new URL('./src', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');

export default defineConfig(({ mode }) => {
  // The Vercel Supabase integration provides NEXT_PUBLIC_/unprefixed names; map them onto
  // the VITE_ names the client reads. Only public auth configuration is exposed.
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseUrl =
    env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '';
  const supabaseAnonKey =
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    '';
  const supabaseRedirectUrl =
    env.VITE_SUPABASE_REDIRECT_URL || env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || '';

  return {
    plugins: [react()],
    server: {
      allowedHosts: ['sb-2vi62baysrqe.vercel.run', 'sb-7nscs1edcpjc.vercel.run'],
    },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
      'import.meta.env.VITE_SUPABASE_REDIRECT_URL': JSON.stringify(supabaseRedirectUrl),
    },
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
  };
});
