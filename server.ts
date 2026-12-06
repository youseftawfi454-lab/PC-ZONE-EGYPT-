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
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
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
  app.use('/uploads', express.static(path.resolve(__dirname, 'public/uploads')));
  app.use('/uploads', (_req, res) => {
    res.status(404).json({ error: 'Uploaded file not found' });
  });
  app.use('/brands', express.static(path.resolve(__dirname, 'public/brands')));

  // CRITICAL ROUTING ORDER: Register all /api/* routes BEFORE Vite or static SPA fallback
  app.use('/api', createApiRouter());

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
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
              base === 'registerSW.js' ||
              base === 'manifest.webmanifest' ||
              base === 'manifest.json'
            ) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(staticDir, 'index.html'));
      });
    }
  }

  await ensureInitialized();
  await seedDatabase();

  httpServer.listen(PORT, '0.0.0.0', () => {
    const mode = isUsingMemoryFallback()
      ? 'Preview In-Memory PostgreSQL Engine (configure DB_HOST/DATABASE_URL for external PostgreSQL)'
      : 'Connected to External PostgreSQL';
    console.log(`PC Zone Store server listening on http://0.0.0.0:${PORT} [${mode}]`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
