/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

/** In development (npm run dev) the game server runs on this port, behind Vite's page server on 3000. */
export const GAME_SERVER_PORT = 3001;

// Builds the browser game from index.html into dist/, which the server sends to players.
export default defineConfig({
  // Relative links, so the built game also works from a sub-folder or inside an app.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Ship the stylesheet as written. The minifier drops fallbacks such as `height: 100vh` before
    // `height: 100dvh`, which older phones need to lay the page out.
    cssMinify: false,
  },
  server: {
    port: 3000,
    strictPort: true,
    // The page talks to the game server through Vite, so it works as it does when hosted.
    proxy: { '/ws': { target: `ws://localhost:${GAME_SERVER_PORT}`, ws: true } },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
