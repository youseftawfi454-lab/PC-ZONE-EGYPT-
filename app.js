// Lightweight cPanel Phusion Passenger startup entrypoint (Node.js 22 ESM)
// Imports the pre-built server bundle without spawning tsx, vite, or esbuild.
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}

import('./server.mjs').catch((err) => {
  console.error('[PC Zone Store] Failed to start server.mjs:', err);
  process.exitCode = 1;
});
