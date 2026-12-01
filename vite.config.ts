import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` keeps asset paths relative, so the built `dist/` folder also works
// when it is served from a sub-path (for example as a mihomo external UI at /ui/).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    assetsInlineLimit: (path) => path.endsWith('.woff2') ? true : undefined,
  },
});
