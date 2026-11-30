import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    // Keep Three.js as native ESM so Vite's scanner doesn't traverse outside
    // the workspace while walking its addon import graph.
    exclude: ['three'],
  },
});
