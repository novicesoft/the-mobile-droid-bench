import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the app from a folder named after the repository.
  base: '/the-mobile-droid-bench/',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
