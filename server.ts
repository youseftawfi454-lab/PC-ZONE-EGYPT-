import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './src/server/routes.ts';
import { ensureInitialized, isUsingMemoryFallback } from './src/server/db.ts';
import { seedDatabase } from './src/server/seed.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const entryScript = path.basename(process.argv[1] || '').toLowerCase();
const isBundledServer = entryScript === 'server.mjs' || entryScript === 'app.js';
const isProduction = process.env.NODE_ENV === 'production' || isBundledServer;

let activeHttpServer: http.Server | null = null;
let shuttingDown = false;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  activeHttpServer = httpServer;
  app.set('trust proxy', 1);

  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  app.use(
    cors({
      origin: allowedOrigin
        ? (origin, callback) => {
            if (!origin || origin === allowedOrigin) callback(null, true);
            else callback(new Error('Not allowed by CORS'));
          }
        : true,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Ensure malformed JSON payloads return structured JSON instead of HTML error pages
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  app.use('/uploads', express.static(path.resolve(__dirname, 'public/uploads')));
  app.use('/uploads', (_req, res) => {
    res.status(404).json({ error: 'Uploaded file not found' });
  });
  app.use('/brands', express.static(path.resolve(__dirname, 'public/brands')));

  // CRITICAL ROUTING ORDER: Register all /api/* routes BEFORE Vite or static SPA fallback
  app.use('/api', createApiRouter());

  // Guarantee all unmatched /api/* requests return strict JSON 404 instead of HTML
  app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found', path: req.originalUrl });
  });

  // Guarantee all API errors return strict JSON instead of HTML error pages
  app.use('/api', (err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = Number(err.status || err.statusCode || 500);
    const message = err.message || 'Internal Server Error';
    console.error(`[PC Zone Store] API Error on ${req.method} ${req.originalUrl}:`, err);
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    // Dynamic import only in development so Vite/esbuild/lightningcss are never loaded or bundled in production
    const viteModule = 'vite';
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import(viteModule);
    const vite = await createViteServer({
      plugins: [
        {
          name: 'safe-vite-client-ws-send',
          transform(code: string, id: string) {
            if (id.includes('vite/dist/client/client.mjs')) {
              let out = code.replace(
                'ws.send(JSON.stringify(data));',
                'if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));'
              );
              if (hmrDisabled) {
                out = out.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR disabled: skip WebSocket connect */'
                );
              }
              return out;
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ...(hmrDisabled ? { hmr: false, ws: false } : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const publicHtmlDir = path.resolve(__dirname, 'public_html');
    const staticDir = fs.existsSync(path.join(distDir, 'index.html'))
      ? distDir
      : fs.existsSync(path.join(publicHtmlDir, 'index.html'))
        ? publicHtmlDir
        : distDir;

    if (fs.existsSync(staticDir)) {
      app.use(
        express.static(staticDir, {
          setHeaders: (res, filePath) => {
            const base = path.basename(filePath);
            if (
              base === 'index.html' ||
              base === 'sw.js' ||
              base === 'push-sw.js' ||
              base === 'registerSW.js' ||
              base === 'manifest.webmanifest' ||
              base === 'manifest.json'
            ) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
          },
        })
      );
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/') || req.path === '/api') {
          res.status(404).json({ error: 'API endpoint not found' });
          return;
        }
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(staticDir, 'index.html'));
      });
    }
  }

  await ensureInitialized();
  await seedDatabase();

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[PC Zone Store] Port ${PORT} is already in use. Passenger/cPanel restart should release the old worker automatically.`
      );
      process.exitCode = 1;
      return;
    }
    console.error('[PC Zone Store] HTTP server error:', err);
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(PORT, '0.0.0.0', () => {
      const mode = isUsingMemoryFallback()
        ? 'Preview In-Memory PostgreSQL Engine (configure DB_HOST/DATABASE_URL for external PostgreSQL)'
        : 'Connected to External PostgreSQL';
      console.log(`PC Zone Store server listening on http://0.0.0.0:${PORT} [${mode}]`);
      resolve();
    });
  });
}

function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (activeHttpServer) {
    activeHttpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 3000).unref();
  } else {
    console.log(`Received ${signal}, exiting cleanly.`);
    process.exit(0);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
