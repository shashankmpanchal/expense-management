import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE is only needed for GitHub Pages project sites, where the app lives under /<repo-name>/.
// Everywhere else (local, Render, Vercel, Netlify) it stays "/".
export default defineConfig({
  base: process.env.VITE_API_URL || '/',
  plugins: [react()],
  server: {
    port: 5173,
    // In development /api is forwarded to the Express backend, so no CORS setup is needed.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
