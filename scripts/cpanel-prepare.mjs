import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const REQUIRED_FILES = [
  'index.html',
  'sw.js',
  'push-sw.js',
  'registerSW.js',
  'manifest.webmanifest',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'apple-touch-icon.png',
  'icon.svg',
];

const REQUIRED_DIRS = ['assets', 'brands', 'src/assets/images'];

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function verifyAndPrepareDist() {
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ directory not found. Run "npm run build" first.');
  }

  // Ensure upload directories exist on the server
  ensureDir(path.join(rootDir, 'public/uploads/products'));
  ensureDir(path.join(rootDir, 'public/uploads/payments'));

  // Always sync .htaccess into dist/.htaccess cleanly
  const distHtaccess = path.join(distDir, '.htaccess');
  const publicHtaccess = path.join(rootDir, 'public/.htaccess');
  const rootHtaccess = path.join(rootDir, '.htaccess');
  if (fs.existsSync(publicHtaccess)) {
    fs.copyFileSync(publicHtaccess, distHtaccess);
  } else if (fs.existsSync(rootHtaccess)) {
    fs.copyFileSync(rootHtaccess, distHtaccess);
  }

  for (const rel of REQUIRED_FILES) {
    const full = path.join(distDir, rel);
    if (!fs.existsSync(full)) {
      throw new Error(`Missing required build artifact in dist/: ${rel}`);
    }
  }

  // Ensure built dist/index.html references compiled /assets/ bundles and never raw /src/main.tsx
  const distIndexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  if (!distIndexHtml.includes('/assets/') || distIndexHtml.includes('/src/main.tsx')) {
    throw new Error('dist/index.html must reference compiled /assets/ bundles and not /src/main.tsx.');
  }

  for (const rel of REQUIRED_DIRS) {
    const full = path.join(distDir, rel);
    if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) {
      throw new Error(`Missing required build directory in dist/: ${rel}`);
    }
  }

  const distFiles = fs.readdirSync(distDir);
  const hasWorkbox = distFiles.some((f) => /^workbox-.*\.js$/.test(f));
  if (!hasWorkbox) {
    throw new Error('Missing generated workbox-*.js runtime in dist/.');
  }

  const assetFiles = fs.readdirSync(path.join(distDir, 'assets'));
  const hasJs = assetFiles.some((f) => f.endsWith('.js'));
  const hasCss = assetFiles.some((f) => f.endsWith('.css'));
  if (!hasJs || !hasCss) {
    throw new Error('Missing compiled JS or CSS bundles inside dist/assets/.');
  }

  if (!fs.existsSync(distHtaccess)) {
    throw new Error('Missing .htaccess in dist/.');
  }

  const appJsPath = path.join(rootDir, 'app.js');
  const serverMjsPath = path.join(rootDir, 'server.mjs');
  if (!fs.existsSync(appJsPath)) {
    throw new Error('Missing root app.js entrypoint for cPanel Passenger.');
  }
  if (!fs.existsSync(serverMjsPath)) {
    throw new Error('Missing compiled server.mjs bundle. Run "npm run build" to generate it.');
  }

  const serverBundleHead = fs.readFileSync(serverMjsPath, 'utf8').slice(0, 6000);
  if (/from\s+["'](vite|esbuild|lightningcss)["']/.test(serverBundleHead)) {
    throw new Error('server.mjs contains a static dev-only dependency import (vite/esbuild/lightningcss).');
  }

  console.log('✓ Verified dist/ production build, clean index.html, server.mjs, app.js, PWA, and .htaccess');
}

function resolvePublicHtmlTarget() {
  const envTarget = process.env.CPANEL_PUBLIC_HTML?.trim();
  if (envTarget) {
    return path.resolve(rootDir, envTarget);
  }
  if (path.basename(rootDir) === 'public_html') {
    return null;
  }
  const siblingPublicHtml = path.resolve(rootDir, '../public_html');
  if (fs.existsSync(siblingPublicHtml)) {
    return siblingPublicHtml;
  }
  return path.join(rootDir, 'public_html');
}

function syncDistToPublicHtml(targetDir) {
  if (!targetDir) {
    console.log('✓ App root is already public_html; Express serves dist/ directly (no nested sync needed).');
    return;
  }
  ensureDir(targetDir);

  // Clean old hashed assets and old workbox scripts before copying fresh build
  const targetAssets = path.join(targetDir, 'assets');
  if (fs.existsSync(targetAssets)) {
    fs.rmSync(targetAssets, { recursive: true, force: true });
  }
  for (const entry of fs.readdirSync(targetDir)) {
    if (/^workbox-.*\.js$/.test(entry)) {
      fs.rmSync(path.join(targetDir, entry), { force: true });
    }
  }

  // Copy dist/ entries safely without touching uploads/, .well-known/, or cgi-bin/
  for (const entry of fs.readdirSync(distDir)) {
    if (entry === 'uploads') continue;
    const srcPath = path.join(distDir, entry);
    const destPath = path.join(targetDir, entry);
    fs.cpSync(srcPath, destPath, { recursive: true, force: true });
  }

  console.log(`✓ Synced dist/ -> ${targetDir} (preserved uploads/, .well-known/, cgi-bin/)`);
}

function touchPassengerRestart() {
  try {
    const tmpDir = path.join(rootDir, 'tmp');
    ensureDir(tmpDir);
    const restartFile = path.join(tmpDir, 'restart.txt');
    fs.writeFileSync(restartFile, `${new Date().toISOString()}\n`);
    console.log('✓ Touched tmp/restart.txt for Phusion Passenger');
  } catch (err) {
    console.warn('Note: could not touch tmp/restart.txt:', err?.message || err);
  }
}

verifyAndPrepareDist();

if (process.argv.includes('--sync-public-html')) {
  const targetDir = resolvePublicHtmlTarget();
  syncDistToPublicHtml(targetDir);
  touchPassengerRestart();
} else if (process.argv.includes('--touch-restart')) {
  touchPassengerRestart();
}
