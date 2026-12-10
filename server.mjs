// server.ts
import "dotenv/config";
import express2 from "express";
import cors from "cors";
import fs3 from "node:fs";
import http from "node:http";
import path3 from "node:path";
import { fileURLToPath } from "node:url";

// src/server/routes.ts
import express from "express";
import bcrypt2 from "bcryptjs";
import crypto3 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import multer from "multer";

// src/server/db.ts
import pg from "pg";
import { newDb } from "pg-mem";
var poolInstance = null;
var usingMemoryFallback = false;
function isUsingMemoryFallback() {
  return usingMemoryFallback;
}
function getPool() {
  if (poolInstance) return poolInstance;
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
  const hasHostVars = Boolean(
    process.env.DB_HOST && process.env.DB_HOST.trim() || process.env.PGHOST && process.env.PGHOST.trim()
  );
  if (hasDatabaseUrl || hasHostVars) {
    const useSsl = process.env.DB_SSL === "true";
    const pgPool = hasDatabaseUrl ? new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      connectionTimeoutMillis: 15e3
    }) : new pg.Pool({
      host: process.env.DB_HOST || process.env.PGHOST || "localhost",
      port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
      database: process.env.DB_NAME || process.env.PGDATABASE || "betarstore_db",
      user: process.env.DB_USER || process.env.PGUSER || "postgres",
      password: process.env.DB_PASSWORD || process.env.PGPASSWORD || "",
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      connectionTimeoutMillis: 15e3
    });
    pgPool.on("error", (err) => {
      console.error("Unexpected PostgreSQL pool error:", err);
    });
    poolInstance = pgPool;
    usingMemoryFallback = false;
    return poolInstance;
  }
  const memDb = newDb({ autoCreateForeignKeyIndices: true, noAstCoverageCheck: true });
  const { Pool: MemPool } = memDb.adapters.createPg();
  const memPool = new MemPool();
  poolInstance = memPool;
  usingMemoryFallback = true;
  return poolInstance;
}
var SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'staff', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    default_address TEXT NOT NULL DEFAULT '',
    permissions TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions TEXT NOT NULL DEFAULT '{}'`,
  `CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    specs_en TEXT NOT NULL,
    specs_ar TEXT NOT NULL,
    category TEXT NOT NULL,
    brand TEXT NOT NULL,
    condition TEXT NOT NULL DEFAULT 'New',
    model_tag TEXT NOT NULL DEFAULT '',
    price_egp INTEGER NOT NULL,
    in_stock BOOLEAN NOT NULL DEFAULT true,
    customizable BOOLEAN NOT NULL DEFAULT false,
    image_url TEXT NOT NULL,
    featured BOOLEAN NOT NULL DEFAULT false,
    cpu TEXT NOT NULL DEFAULT '',
    gpu TEXT NOT NULL DEFAULT '',
    ram_gb INTEGER NOT NULL DEFAULT 0,
    storage_gb INTEGER NOT NULL DEFAULT 0,
    refresh_hz INTEGER NOT NULL DEFAULT 0,
    benchmark_score INTEGER NOT NULL DEFAULT 0,
    gaming_score INTEGER NOT NULL DEFAULT 0,
    productivity_score INTEGER NOT NULL DEFAULT 0,
    performance_tier TEXT NOT NULL DEFAULT 'Mid-Range',
    spec_rows TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS cpu TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS gpu TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS ram_gb INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS storage_gb INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS refresh_hz INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS benchmark_score INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS gaming_score INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS productivity_score INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS performance_tier TEXT NOT NULL DEFAULT 'Mid-Range'`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS spec_rows TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_code TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_email TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL,
    address TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL,
    wallet_provider TEXT NOT NULL DEFAULT '',
    sender_phone TEXT NOT NULL DEFAULT '',
    tx_reference TEXT NOT NULL DEFAULT '',
    subtotal_egp INTEGER NOT NULL,
    shipping_egp INTEGER NOT NULL DEFAULT 0,
    total_egp INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_sender_name TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_sender_phone TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_screenshot_url TEXT NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name_en TEXT NOT NULL,
    product_name_ar TEXT NOT NULL,
    unit_price_egp INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    customization TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS chat_rooms (
    id SERIAL PRIMARY KEY,
    room_code TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    customer_is_online BOOLEAN NOT NULL DEFAULT false,
    customer_last_seen_at TIMESTAMP DEFAULT NULL,
    last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS customer_is_online BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS customer_last_seen_at TIMESTAMP DEFAULT NULL`,
  `CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    sender_type TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    message_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id SERIAL PRIMARY KEY,
    contact_type TEXT NOT NULL,
    contact_value TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS payment_methods (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    description_en TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    instructions_en TEXT NOT NULL DEFAULT '',
    instructions_ar TEXT NOT NULL DEFAULT '',
    account_label_en TEXT NOT NULL DEFAULT '',
    account_label_ar TEXT NOT NULL DEFAULT '',
    account_value TEXT NOT NULL DEFAULT '',
    icon_type TEXT NOT NULL DEFAULT 'custom',
    requires_sender_name BOOLEAN NOT NULL DEFAULT false,
    requires_sender_phone BOOLEAN NOT NULL DEFAULT false,
    requires_tx_ref BOOLEAN NOT NULL DEFAULT false,
    requires_screenshot BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 10,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    route_path TEXT NOT NULL DEFAULT '',
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    filter_category TEXT NOT NULL DEFAULT '',
    filter_keywords TEXT NOT NULL DEFAULT '',
    show_in_nav BOOLEAN NOT NULL DEFAULT true,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 10,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS brands (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    route_path TEXT NOT NULL DEFAULT '',
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    description_en TEXT NOT NULL DEFAULT '',
    logo_url TEXT NOT NULL DEFAULT '',
    featured_category TEXT NOT NULL DEFAULT 'all',
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 10,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY,
    config_json TEXT NOT NULL DEFAULT '{}',
    vapid_public_key TEXT NOT NULL DEFAULT '',
    vapid_private_key TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS pages (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title_ar TEXT NOT NULL,
    title_en TEXT NOT NULL DEFAULT '',
    blocks_json TEXT NOT NULL DEFAULT '[]',
    is_published BOOLEAN NOT NULL DEFAULT true,
    show_in_footer BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 10,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS push_subscriptions (
    id SERIAL PRIMARY KEY,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL DEFAULT '',
    auth TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'customer',
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    chat_room_code TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    target_role TEXT NOT NULL DEFAULT 'admin_staff',
    target_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    target_room_code TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL DEFAULT 'info',
    title_ar TEXT NOT NULL,
    title_en TEXT NOT NULL,
    body_ar TEXT NOT NULL DEFAULT '',
    body_en TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '/',
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS product_reviews (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewer_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`
];
var schemaInitialized = false;
var initPromise = null;
async function initializeDatabase() {
  if (schemaInitialized) return;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const pool = getPool();
    for (const statement of SCHEMA_STATEMENTS) {
      await pool.query(statement);
    }
    schemaInitialized = true;
  })();
  try {
    await initPromise;
  } catch (err) {
    schemaInitialized = false;
    throw err;
  } finally {
    initPromise = null;
  }
}
async function ensureInitialized() {
  if (!schemaInitialized) {
    await initializeDatabase();
  }
}

// src/server/seed.ts
import bcrypt from "bcryptjs";

// src/shared/benchmarkLogic.ts
function clampScore(value) {
  if (!Number.isFinite(value)) return 40;
  return Math.max(10, Math.min(99, Math.round(value)));
}
function getTierFromScore(score) {
  if (score >= 85) return "Flagship";
  if (score >= 70) return "High-End";
  if (score >= 52) return "Mid-Range";
  return "Entry";
}
function scoreCpuText(cpuText) {
  const s = (cpuText || "").toLowerCase();
  if (!s) return 0;
  if (/ryzen\s*9|core\s*i9|ultra\s*9|xeon\s*(w-?3|gold|platinum)|threadripper/.test(s)) return 95;
  if (/ryzen\s*7\s*(8|7)|i7-14\d{3}|i7-13\d{3}|ultra\s*7|m3\s*(pro|max)|m4/.test(s)) return 87;
  if (/xeon\s*w-?2|ryzen\s*7|i7-12\d{3}|i7-11\d{3}|i5-14\d{3}|i5-13\d{3}/.test(s)) return 79;
  if (/i7-(9|10)\d{3}|ryzen\s*5\s*(7|8)|i5-12\d{3}|i5-11\d{3}|ultra\s*5/.test(s)) return 70;
  if (/i7|ryzen\s*5|i5-(8|9|10)\d{3}/.test(s)) return 62;
  if (/i5-(6|7)\d{3}|i3-1[234]\d{2}|ryzen\s*3/.test(s)) return 52;
  if (/i5|i3|xeon/.test(s)) return 48;
  return 38;
}
function scoreGpuText(gpuText) {
  const s = (gpuText || "").toLowerCase();
  if (!s) return 0;
  if (/rtx\s*(5090|5080|4090|4080)/.test(s)) return 98;
  if (/rtx\s*(5070\s*ti|5070|4070\s*ti|4070)|rx\s*7900|rx\s*7800/.test(s)) return 90;
  if (/rtx\s*(5060|4060\s*ti|4060|3070)|rx\s*7700|rx\s*6700/.test(s)) return 81;
  if (/rtx\s*(5050|4050|3060|3050|a\d{4})|quadro\s*(rtx|p4000|p5000)|rx\s*6600/.test(s)) return 70;
  if (/gtx\s*16\d{2}|rtx\s*20\d{2}|quadro\s*p[12]000|t1000|t600/.test(s)) return 56;
  if (/iris\s*xe|radeon\s*(780m|680m|vega)|arc/.test(s)) return 38;
  if (/uhd|hd\s*graphics|integrated|مدمج/.test(s)) return 26;
  return 32;
}
function scoreRam(ramGb) {
  if (ramGb >= 64) return 97;
  if (ramGb >= 32) return 89;
  if (ramGb >= 24) return 83;
  if (ramGb >= 16) return 75;
  if (ramGb >= 12) return 64;
  if (ramGb >= 8) return 54;
  if (ramGb > 0) return 38;
  return 0;
}
function scoreStorage(storageGb, textHint = "") {
  const isNvme = /nvme|pcie|gen4/i.test(textHint);
  const bonus = isNvme ? 6 : 0;
  if (storageGb >= 2e3) return clampScore(90 + bonus);
  if (storageGb >= 1e3) return clampScore(82 + bonus);
  if (storageGb >= 500) return clampScore(70 + bonus);
  if (storageGb >= 240) return clampScore(54 + bonus);
  if (storageGb > 0) return clampScore(40 + bonus);
  return 0;
}
function scoreRefreshHz(hz) {
  if (hz >= 240) return 96;
  if (hz >= 165) return 88;
  if (hz >= 144) return 82;
  if (hz >= 100) return 69;
  if (hz >= 75) return 58;
  if (hz >= 60) return 50;
  return 0;
}
function extractSpecsFromText(text) {
  const src = text || "";
  const cpuMatch = src.match(
    /(Intel\s+Core\s+(?:Ultra\s+)?i[3579]-?\d{4,5}[A-Z]*|Intel\s+Xeon\s+[A-Z0-9-]+|AMD\s+Ryzen\s+[3579]\s+\d{4}[A-Z]*|Core\s+i[3579]-?\d{4,5}[A-Z]*|Ryzen\s+[3579]\s+\d{4}[A-Z]*)/i
  );
  const gpuMatch = src.match(
    /(NVIDIA\s+(?:GeForce\s+)?RTX\s+\d{4}(?:\s*Ti)?(?:\s+\d+GB)?|RTX\s+\d{4}(?:\s*Ti)?(?:\s+\d+GB)?|NVIDIA\s+Quadro\s+[A-Z0-9]+(?:\s+\d+GB)?|Quadro\s+[A-Z0-9]+(?:\s+\d+GB)?|GTX\s+\d{4}(?:\s*Ti)?|Intel\s+(?:UHD|HD|Iris\s*Xe)\s*Graphics)/i
  );
  const ramMatch = src.match(/(\d+)\s*GB\s*(?:DDR[345]|ECC|RAM)/i);
  const tbMatch = src.match(/(\d+)\s*TB\s*(?:NVMe|SSD|HDD)?/i);
  const gbStorageMatch = src.match(/(\d{3,4})\s*GB\s*(?:NVMe|SATA|SSD)/i);
  const hzMatch = src.match(/(\d{2,3})\s*Hz/i);
  let storageGb = 0;
  if (tbMatch) storageGb = Number(tbMatch[1]) * 1024;
  else if (gbStorageMatch) storageGb = Number(gbStorageMatch[1]);
  return {
    cpu: cpuMatch ? cpuMatch[1].trim() : "",
    gpu: gpuMatch ? gpuMatch[1].trim() : "",
    ram_gb: ramMatch ? Number(ramMatch[1]) : 0,
    storage_gb: storageGb,
    refresh_hz: hzMatch ? Number(hzMatch[1]) : 0
  };
}
function estimateHardwareBenchmark(input) {
  const plainSpecsEn = String(input.specs_en || "").replace(/<[^>]+>/g, " ");
  const combinedText = `${input.name_en || ""} ${plainSpecsEn}`.trim();
  const parsed = extractSpecsFromText(combinedText);
  const cpu = (input.cpu || parsed.cpu || "").trim();
  const gpu = (input.gpu || parsed.gpu || "").trim();
  const ram_gb = Math.max(0, Math.round(Number(input.ram_gb ?? parsed.ram_gb) || 0));
  const storage_gb = Math.max(0, Math.round(Number(input.storage_gb ?? parsed.storage_gb) || 0));
  const refresh_hz = Math.max(0, Math.round(Number(input.refresh_hz ?? parsed.refresh_hz) || 0));
  const category = input.category || "laptops";
  if (category === "monitors") {
    const hz = refresh_hz || 60;
    const isIpsOrOled = /ips|oled|srgb|qhd|4k|2k/i.test(combinedText);
    const gaming_score2 = clampScore(scoreRefreshHz(hz) + (isIpsOrOled ? 6 : 0));
    const productivity_score2 = clampScore((isIpsOrOled ? 78 : 62) + (hz >= 75 ? 6 : 0));
    const benchmark_score2 = clampScore(gaming_score2 * 0.45 + productivity_score2 * 0.55);
    return {
      cpu: cpu || "Display Panel",
      gpu: gpu || (isIpsOrOled ? "IPS Color Calibrated" : "FHD Panel"),
      ram_gb,
      storage_gb,
      refresh_hz: hz,
      benchmark_score: benchmark_score2,
      gaming_score: gaming_score2,
      productivity_score: productivity_score2,
      performance_tier: getTierFromScore(benchmark_score2)
    };
  }
  if (category === "accessories") {
    const isPro = /mx|master|mechanical|wireless|8000\s*dpi|backlight|bluetooth/i.test(combinedText);
    const productivity_score2 = isPro ? 84 : 66;
    const gaming_score2 = isPro ? 68 : 54;
    const benchmark_score2 = clampScore(productivity_score2 * 0.7 + gaming_score2 * 0.3);
    return {
      cpu,
      gpu,
      ram_gb,
      storage_gb,
      refresh_hz,
      benchmark_score: benchmark_score2,
      gaming_score: gaming_score2,
      productivity_score: productivity_score2,
      performance_tier: getTierFromScore(benchmark_score2)
    };
  }
  if (category === "hardware") {
    const gpuScore2 = scoreGpuText(gpu || combinedText);
    if (gpuScore2 >= 45) {
      const gaming_score3 = clampScore(gpuScore2);
      const productivity_score3 = clampScore(gpuScore2 * 0.88);
      const benchmark_score3 = clampScore(gaming_score3 * 0.6 + productivity_score3 * 0.4);
      return {
        cpu,
        gpu: gpu || "Dedicated GPU",
        ram_gb,
        storage_gb,
        refresh_hz,
        benchmark_score: benchmark_score3,
        gaming_score: gaming_score3,
        productivity_score: productivity_score3,
        performance_tier: getTierFromScore(benchmark_score3)
      };
    }
    const storScore = scoreStorage(storage_gb || 256, combinedText);
    const productivity_score2 = clampScore(storScore);
    const gaming_score2 = clampScore(storScore * 0.86);
    const benchmark_score2 = clampScore((productivity_score2 + gaming_score2) / 2);
    return {
      cpu,
      gpu,
      ram_gb,
      storage_gb: storage_gb || 256,
      refresh_hz,
      benchmark_score: benchmark_score2,
      gaming_score: gaming_score2,
      productivity_score: productivity_score2,
      performance_tier: getTierFromScore(benchmark_score2)
    };
  }
  const cpuScore = scoreCpuText(cpu || combinedText) || 55;
  const rawGpuScore = scoreGpuText(gpu || combinedText);
  const effectiveGpu = gpu || (rawGpuScore > 0 ? "" : "Integrated Graphics");
  const gpuScore = rawGpuScore || 26;
  const effectiveRam = ram_gb || 8;
  const ramScore = scoreRam(effectiveRam);
  const effectiveStorage = storage_gb || 256;
  const storageScore = scoreStorage(effectiveStorage, combinedText);
  const effectiveHz = refresh_hz || (category === "laptops" || category === "all_in_one" ? 60 : 0);
  const hzScore = effectiveHz ? scoreRefreshHz(effectiveHz) : 55;
  const gaming_score = clampScore(
    gpuScore * 0.56 + cpuScore * 0.24 + ramScore * 0.12 + hzScore * 0.08
  );
  const productivity_score = clampScore(
    cpuScore * 0.46 + ramScore * 0.28 + storageScore * 0.14 + gpuScore * 0.12
  );
  const benchmark_score = clampScore(gaming_score * 0.48 + productivity_score * 0.52);
  return {
    cpu,
    gpu: effectiveGpu,
    ram_gb: effectiveRam,
    storage_gb: effectiveStorage,
    refresh_hz: effectiveHz,
    benchmark_score,
    gaming_score,
    productivity_score,
    performance_tier: getTierFromScore(benchmark_score)
  };
}

// src/shared/siteConfig.ts
var DEFAULT_NAV_ITEMS = [
  { id: "nav-pc-builder", type: "pc_builder", target: "pc-builder", label_ar: "\u0635\u0627\u0646\u0639 \u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0627\u062A", label_en: "Build Your PC", visible: true, sort_order: 1 },
  { id: "nav-desktops", type: "category", target: "desktops", label_ar: "\u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0627\u062A \u0627\u0644\u062C\u0627\u0647\u0632\u0629", label_en: "PC Bundles", visible: true, sort_order: 2 },
  { id: "nav-laptops", type: "category", target: "laptops", label_ar: "\u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628", label_en: "Laptops", visible: true, sort_order: 3 },
  { id: "nav-hardware", type: "category", target: "hardware", label_ar: "\u0645\u0643\u0648\u0646\u0627\u062A \u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631", label_en: "Hardware Components", visible: true, sort_order: 4 },
  { id: "nav-vga", type: "category", target: "vga", label_ar: "\u0643\u0631\u0648\u062A \u0627\u0644\u0634\u0627\u0634\u0629", label_en: "Graphics Cards", visible: true, sort_order: 5 },
  { id: "nav-monitors", type: "category", target: "monitors", label_ar: "\u0627\u0644\u0634\u0627\u0634\u0627\u062A", label_en: "Monitors", visible: true, sort_order: 6 },
  { id: "nav-accessories", type: "category", target: "accessories", label_ar: "\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A", label_en: "Accessories", visible: true, sort_order: 7 }
];
var DEFAULT_HOME_SECTIONS = [
  { id: "sec-hero", kind: "hero_slider", title_ar: "\u0633\u0644\u0627\u064A\u062F\u0631 \u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u0631\u0626\u064A\u0633\u064A", title_en: "Main Hero Slider", visible: true, sort_order: 1 },
  { id: "sec-promo", kind: "promo_cards", title_ar: "\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 (4 \u0628\u0637\u0627\u0642\u0627\u062A)", title_en: "Promo Highlight Cards", visible: true, sort_order: 2 },
  { id: "sec-cats", kind: "categories_carousel", title_ar: "\u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0635\u0646\u064A\u0641\u0627\u062A", title_en: "Shop by Category Strip", visible: true, sort_order: 3 },
  { id: "sec-builder", kind: "pc_builder_section", title_ar: "\u0642\u0633\u0645 \u0627\u0628\u0646\u0650 \u062A\u062C\u0645\u064A\u0639\u062A\u0643", title_en: "Build Your PC Banner", visible: true, sort_order: 4 },
  { id: "sec-new", kind: "newly_arrived", title_ar: "\u0648\u0635\u0644 \u062D\u062F\u064A\u062B\u0627\u064B", title_en: "Newly Arrived", visible: true, sort_order: 5 },
  { id: "sec-bundles", kind: "bundles_banner", title_ar: "\u0628\u0646\u0631 \u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0627\u062A \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629", title_en: "PC Bundles Spotlight", visible: true, sort_order: 6 },
  {
    id: "sec-vga-style3",
    kind: "category_showcase",
    title_ar: "\u0643\u0631\u0648\u062A \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629 (RTX / Radeon)",
    title_en: "Graphics Cards (VGA)",
    subtitle_ar: "\u0623\u0642\u0648\u0649 \u0643\u0631\u0648\u062A \u0627\u0644\u0634\u0627\u0634\u0629 \u0644\u0644\u0623\u0644\u0639\u0627\u0628 \u0648\u0627\u0644\u0645\u0648\u0646\u062A\u0627\u062C \u0648\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A",
    subtitle_en: "Top NVIDIA RTX & AMD Radeon graphics cards",
    category_slug: "vga",
    layout_style: "style_3_banner",
    banner_image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    visible: true,
    sort_order: 7
  },
  {
    id: "sec-laptops",
    kind: "category_showcase",
    title_ar: "\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628",
    title_en: "Laptops",
    category_slug: "laptops",
    layout_style: "carousel",
    visible: true,
    sort_order: 8
  },
  {
    id: "sec-desktops",
    kind: "category_showcase",
    title_ar: "\u062A\u062C\u0645\u064A\u0639\u0627\u062A \u0627\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628",
    title_en: "Desktop PCs & Bundles",
    category_slug: "desktops",
    layout_style: "carousel",
    visible: true,
    sort_order: 9
  },
  {
    id: "sec-workstations",
    kind: "category_showcase",
    title_ar: "\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0648\u0631\u0643\u0633\u062A\u064A\u0634\u0646",
    title_en: "Workstations",
    category_slug: "workstations",
    layout_style: "carousel",
    visible: true,
    sort_order: 10
  },
  {
    id: "sec-monitors",
    kind: "category_showcase",
    title_ar: "\u0627\u0644\u0634\u0627\u0634\u0627\u062A",
    title_en: "Monitors",
    category_slug: "monitors",
    layout_style: "carousel",
    visible: true,
    sort_order: 11
  },
  {
    id: "sec-hardware",
    kind: "category_showcase",
    title_ar: "\u0645\u0643\u0648\u0646\u0627\u062A \u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631",
    title_en: "PC Hardware & Storage",
    category_slug: "hardware",
    layout_style: "carousel",
    visible: true,
    sort_order: 12
  },
  {
    id: "sec-accessories",
    kind: "category_showcase",
    title_ar: "\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A",
    title_en: "Accessories",
    category_slug: "accessories",
    layout_style: "carousel",
    visible: true,
    sort_order: 13
  },
  { id: "sec-why", kind: "why_choose", title_ar: "\u0644\u0645\u0627\u0630\u0627 \u062A\u062E\u062A\u0627\u0631\u0646\u0627", title_en: "Why Choose Us", visible: true, sort_order: 14 },
  { id: "sec-brands", kind: "brands_strip", title_ar: "\u062A\u0633\u0648\u0642 \u062D\u0633\u0628 \u0627\u0644\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062A\u062C\u0627\u0631\u064A\u0629", title_en: "Shop by Brand", visible: true, sort_order: 15 },
  { id: "sec-news", kind: "newsletter", title_ar: "\u0627\u0644\u0646\u0634\u0631\u0629 \u0627\u0644\u0628\u0631\u064A\u062F\u064A\u0629 \u0648\u0627\u0644\u0648\u0627\u062A\u0633\u0627\u0628", title_en: "Newsletter Subscription", visible: true, sort_order: 16 }
];
var DEFAULT_SITE_SETTINGS = {
  store_name_ar: "\u0628\u064A \u0633\u064A \u0632\u0648\u0646 \u0633\u062A\u0648\u0631",
  store_name_en: "PC Zone Store",
  tagline_ar: "\u0645\u062A\u062C\u0631 \u0627\u0644\u0643\u0645\u0628\u064A\u0648\u062A\u0631 \u0648\u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628 \u0648\u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631 \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A \u0641\u064A \u0645\u0635\u0631",
  tagline_en: "Your Trusted Destination for Custom PCs, Laptops & Pro Hardware in Egypt",
  primary_color: "#162A45",
  accent_color: "#1CA3EC",
  secondary_color: "#1D3557",
  logo_desktop_light: "",
  logo_desktop_dark: "",
  logo_mobile_light: "",
  logo_mobile_dark: "",
  seo_title_ar: "PC Zone Store \u2014 \u0645\u062A\u062C\u0631 \u0627\u0644\u0643\u0645\u0628\u064A\u0648\u062A\u0631 \u0648\u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628 \u0648\u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631",
  seo_title_en: "PC Zone Store \u2014 PC, Laptops & Hardware",
  seo_description_ar: "\u062A\u0633\u0648\u0651\u0642 \u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628\u060C \u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0627\u062A \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629\u060C \u0643\u0631\u0648\u062A \u0627\u0644\u0634\u0627\u0634\u0629\u060C \u0627\u0644\u0634\u0627\u0634\u0627\u062A \u0648\u0642\u0637\u0639 \u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631 \u0628\u0623\u0641\u0636\u0644 \u0633\u0639\u0631 \u0641\u064A \u0645\u0635\u0631 \u0645\u0639 \u0636\u0645\u0627\u0646 \u062D\u0642\u064A\u0642\u064A.",
  seo_description_en: "Shop gaming & business laptops, custom PC builds, workstations, monitors, and hardware at PC Zone Store with fast Egypt delivery.",
  seo_keywords: "PC Zone Store, Gaming PC, RTX, Laptops, Monitors, Hardware, Egypt",
  contact_phone: "+20 100 000 0000",
  contact_email: "support@pczonestore.com",
  contact_address_ar: "\u0627\u0644\u0642\u0627\u0647\u0631\u0629 \u2014 \u062C\u0645\u0647\u0648\u0631\u064A\u0629 \u0645\u0635\u0631 \u0627\u0644\u0639\u0631\u0628\u064A\u0629",
  contact_address_en: "Cairo, Egypt \u2014 Nationwide Delivery",
  whatsapp_number: "201000000000",
  facebook_url: "https://facebook.com",
  telegram_url: "https://t.me",
  youtube_url: "https://youtube.com",
  instagram_url: "https://instagram.com",
  store_activity: "full_pc_store",
  pc_builder_enabled: true,
  nav_items: DEFAULT_NAV_ITEMS,
  home_sections: DEFAULT_HOME_SECTIONS
};
function normalizeCategorySlug(raw) {
  const cleaned = String(raw || "").trim().toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/^\/?category\//, "").replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  const slug = cleaned || "category-item";
  return { slug, routePath: `/category/${slug}` };
}
function normalizeBrandSlug(raw) {
  const cleaned = String(raw || "").trim().toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/^\/?mark\//, "").replace(/^\/?brand\//, "").replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  const slug = cleaned || "brand-item";
  return { slug, routePath: `/mark/${slug}` };
}
function normalizePageSlug(raw) {
  const cleaned = String(raw || "").trim().toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/^\/?page\//, "").replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned || "custom-page";
}
function computePlacedProductOrder(existing, newId, modeOrAnchor, anchorId) {
  if (typeof newId === "number" && (modeOrAnchor === "end" || modeOrAnchor === "start" || modeOrAnchor === "after")) {
    const existingIds = existing.map((item) => typeof item === "number" ? item : item.id);
    const list = existingIds.filter((id) => id !== newId);
    const mode2 = modeOrAnchor;
    if (mode2 === "start") return [newId, ...list];
    if (mode2 === "after" && anchorId !== void 0) {
      const idx = list.indexOf(anchorId);
      if (idx !== -1) {
        const copy = [...list];
        copy.splice(idx + 1, 0, newId);
        return copy;
      }
    }
    return [...list, newId];
  }
  const existingProducts = existing;
  const mode = newId || "end";
  const anchorProductId = modeOrAnchor;
  if (existingProducts.length === 0) return 1;
  const sorted = [...existingProducts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  if (mode === "start") {
    const minOrder = sorted[0].sort_order ?? 0;
    return minOrder - 1;
  }
  if (mode === "after" && anchorProductId) {
    const idx = sorted.findIndex((p) => p.id === anchorProductId);
    if (idx !== -1) {
      const currentOrder = sorted[idx].sort_order ?? idx;
      const nextOrder = idx + 1 < sorted.length ? sorted[idx + 1].sort_order ?? currentOrder + 2 : currentOrder + 2;
      return Math.round((currentOrder + nextOrder) / 2);
    }
  }
  const maxOrder = Math.max(...sorted.map((p) => p.sort_order ?? 0), 0);
  return maxOrder + 1;
}

// src/server/seed.ts
var SEED_PRODUCTS = [
  {
    sku: "BS-LOQ-15IRX11",
    name_en: 'Lenovo LOQ Essential 15IRX11 - Intel Core i7-13650HX, 16GB DDR5 RAM, 512GB SSD, NVIDIA RTX 5050 8GB, 15.6" FHD IPS 144Hz',
    name_ar: 'Lenovo LOQ Essential 15IRX11 - Intel Core i7-13650HX\u060C \u0631\u0627\u0645 16GB DDR5\u060C \u0647\u0627\u0631\u062F 512GB SSD\u060C \u0643\u0627\u0631\u062A \u0634\u0627\u0634\u0629 RTX 5050 8GB\u060C \u0634\u0627\u0634\u0629 15.6" FHD IPS 144Hz',
    specs_en: 'Intel Core i7-13650HX \xB7 16GB DDR5 \xB7 512GB NVMe \xB7 RTX 5050 8GB \xB7 15.6" 144Hz',
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Core i7-13650HX \xB7 \u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 DDR5 \xB7 \u0647\u0627\u0631\u062F 512 \u062C\u064A\u062C\u0627 NVMe \xB7 \u0643\u0627\u0631\u062A RTX 5050 8 \u062C\u064A\u062C\u0627 \xB7 \u0634\u0627\u0634\u0629 144Hz",
    category: "laptops",
    brand: "Lenovo",
    condition: "New",
    model_tag: "LOQ-15IRX11",
    price_egp: 68500,
    in_stock: true,
    customizable: true,
    image_url: "/src/assets/images/gaming_laptop_studio_1796425693713.jpg",
    featured: true,
    cpu: "Intel Core i7-13650HX",
    gpu: "NVIDIA RTX 5050 8GB",
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 144,
    spec_rows: [
      { id: "loq-1", label_ar: "\u0627\u0644\u0633\u0644\u0633\u0644\u0629", label_en: "Series", value_ar: "Lenovo LOQ Essential 15 (\u0627\u0644\u062C\u064A\u0644 13)", value_en: "Lenovo LOQ Essential 15 (13th Gen)" },
      { id: "loq-2", label_ar: "\u0627\u0644\u0645\u0639\u0627\u0644\u062C", label_en: "Processor", value_ar: "Intel\xAE Core\u2122 i7-13650HX (14 \u0646\u0648\u0627\u0629 / 20 \u0645\u0633\u0627\u0631)", value_en: "Intel\xAE Core\u2122 i7-13650HX (14 Cores / 20 Threads)" },
      { id: "loq-3", label_ar: "\u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u0639\u0634\u0648\u0627\u0626\u064A\u0629", label_en: "Memory", value_ar: "16GB DDR5-4800 MT/s", value_en: "16GB DDR5-4800 MT/s" },
      { id: "loq-4", label_ar: "\u0643\u0627\u0631\u062A \u0627\u0644\u0634\u0627\u0634\u0629", label_en: "Graphics", value_ar: "NVIDIA\xAE GeForce RTX\u2122 5050 8GB GDDR6", value_en: "NVIDIA\xAE GeForce RTX\u2122 5050 8GB GDDR6" },
      { id: "loq-5", label_ar: "\u0627\u0644\u0634\u0627\u0634\u0629", label_en: "Display", value_ar: "15.6 \u0628\u0648\u0635\u0629 FHD IPS \u0628\u0645\u0639\u062F\u0644 \u062A\u062D\u062F\u064A\u062B 144Hz", value_en: '15.6" FHD IPS 144Hz Anti-Glare' },
      { id: "loq-6", label_ar: "\u0627\u0644\u062A\u062E\u0632\u064A\u0646", label_en: "Storage", value_ar: "512GB M.2 PCIe Gen4 NVMe SSD", value_en: "512GB M.2 PCIe Gen4 NVMe SSD" }
    ]
  },
  {
    sku: "BS-ROG-G16-5070TI",
    name_en: 'ASUS ROG Strix G16 - AMD Ryzen 9 8940HX, 16GB DDR5 RAM, 1TB SSD, NVIDIA RTX 5070 Ti 12GB, 16" WUXGA IPS 165Hz',
    name_ar: 'ASUS ROG Strix G16 - \u0645\u0639\u0627\u0644\u062C Ryzen 9 8940HX\u060C \u0631\u0627\u0645 16GB DDR5\u060C \u0647\u0627\u0631\u062F 1TB SSD\u060C \u0643\u0627\u0631\u062A RTX 5070 Ti 12GB\u060C \u0634\u0627\u0634\u0629 16" WUXGA 165Hz',
    specs_en: 'AMD Ryzen 9 8940HX \xB7 16GB DDR5 \xB7 1TB NVMe \xB7 RTX 5070 Ti 12GB \xB7 16" 165Hz',
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Ryzen 9 8940HX \xB7 \u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 DDR5 \xB7 \u0647\u0627\u0631\u062F 1 \u062A\u064A\u0631\u0627 NVMe \xB7 \u0643\u0627\u0631\u062A RTX 5070 Ti 12 \u062C\u064A\u062C\u0627 \xB7 165Hz",
    category: "laptops",
    brand: "Asus",
    condition: "New",
    model_tag: "G16",
    price_egp: 117500,
    in_stock: true,
    customizable: true,
    image_url: "/src/assets/images/gaming_laptop_studio_1796425693713.jpg",
    featured: true,
    cpu: "AMD Ryzen 9 8940HX",
    gpu: "NVIDIA RTX 5070 Ti 12GB",
    ram_gb: 16,
    storage_gb: 1024,
    refresh_hz: 165
  },
  {
    sku: "BS-LOQ-15IRX10",
    name_en: 'Lenovo LOQ 15IRX10 - Intel Core i7-14700HX, 16GB DDR5 RAM, 1TB SSD, NVIDIA RTX 5060 8GB, 15.6" FHD IPS 144Hz',
    name_ar: 'Lenovo LOQ 15IRX10 - Intel Core i7-14700HX\u060C \u0631\u0627\u0645 16GB DDR5\u060C \u0647\u0627\u0631\u062F 1TB SSD\u060C \u0643\u0627\u0631\u062A RTX 5060 8GB\u060C \u0634\u0627\u0634\u0629 15.6" 144Hz',
    specs_en: 'Intel Core i7-14700HX \xB7 16GB DDR5 \xB7 1TB SSD \xB7 RTX 5060 8GB \xB7 15.6" FHD 144Hz',
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Core i7-14700HX \xB7 \u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 DDR5 \xB7 \u0647\u0627\u0631\u062F 1 \u062A\u064A\u0631\u0627 SSD \xB7 \u0643\u0627\u0631\u062A RTX 5060 8 \u062C\u064A\u062C\u0627 \xB7 \u0634\u0627\u0634\u0629 144Hz",
    category: "laptops",
    brand: "Lenovo",
    condition: "New",
    model_tag: "15IRX10",
    price_egp: 76900,
    in_stock: true,
    customizable: true,
    image_url: "/src/assets/images/gaming_laptop_studio_1796425693713.jpg",
    featured: true,
    cpu: "Intel Core i7-14700HX",
    gpu: "NVIDIA RTX 5060 8GB",
    ram_gb: 16,
    storage_gb: 1024,
    refresh_hz: 144
  },
  {
    sku: "BS-LAT-5430",
    name_en: 'Dell Latitude 5430 Business - Intel Core i5-1245U, 16GB DDR4 RAM, 512GB NVMe SSD, 14" FHD IPS',
    name_ar: 'Dell Latitude 5430 \u0644\u0644\u0623\u0639\u0645\u0627\u0644 - Intel Core i5-1245U\u060C \u0631\u0627\u0645 16GB DDR4\u060C \u0647\u0627\u0631\u062F 512GB NVMe\u060C \u0634\u0627\u0634\u0629 14" FHD IPS',
    specs_en: 'Intel Core i5-1245U \xB7 16GB RAM \xB7 512GB NVMe \xB7 14" FHD Anti-Glare',
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Core i5-1245U \xB7 \u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 \xB7 \u0647\u0627\u0631\u062F 512 \u062C\u064A\u062C\u0627 NVMe \xB7 \u0634\u0627\u0634\u0629 14 \u0628\u0648\u0635\u0629 FHD",
    category: "laptops",
    brand: "Dell",
    condition: "Used",
    model_tag: "5430",
    price_egp: 22500,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/business_laptop_studio_1796425694502.jpg",
    featured: false,
    cpu: "Intel Core i5-1245U",
    gpu: "Intel Iris Xe Graphics",
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 60
  },
  {
    sku: "BS-TC-M900-I5",
    name_en: "Lenovo ThinkCentre M900 Tower - Intel Core i5-6500, 8GB DDR4 RAM, 256GB SSD",
    name_ar: "Lenovo ThinkCentre M900 Tower - \u0645\u0639\u0627\u0644\u062C Intel Core i5-6500\u060C \u0631\u0627\u0645 8GB DDR4\u060C \u0647\u0627\u0631\u062F 256GB SSD",
    specs_en: "Intel Core i5-6500 \xB7 8GB DDR4 \xB7 256GB SSD \xB7 Intel HD Graphics",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Core i5-6500 \xB7 \u0631\u0627\u0645 8 \u062C\u064A\u062C\u0627 DDR4 \xB7 \u0647\u0627\u0631\u062F 256 \u062C\u064A\u062C\u0627 SSD \xB7 \u0643\u0627\u0631\u062A \u0645\u062F\u0645\u062C",
    category: "desktops",
    brand: "Lenovo",
    condition: "Used",
    model_tag: "M900",
    price_egp: 5750,
    in_stock: true,
    customizable: true,
    image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg",
    featured: true,
    cpu: "Intel Core i5-6500",
    gpu: "Intel HD Graphics 530",
    ram_gb: 8,
    storage_gb: 256,
    refresh_hz: 60
  },
  {
    sku: "BS-OPTI-7070-I7",
    name_en: "Dell OptiPlex 7070 Tower - Intel Core i7-9700, 16GB DDR4 RAM, 512GB NVMe SSD",
    name_ar: "Dell OptiPlex 7070 Tower - \u0645\u0639\u0627\u0644\u062C Intel Core i7-9700\u060C \u0631\u0627\u0645 16GB DDR4\u060C \u0647\u0627\u0631\u062F 512GB NVMe",
    specs_en: "Intel Core i7-9700 \xB7 16GB DDR4 \xB7 512GB NVMe \xB7 Dual DisplayPort",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Core i7-9700 \xB7 \u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 DDR4 \xB7 \u0647\u0627\u0631\u062F 512 \u062C\u064A\u062C\u0627 NVMe \xB7 \u0645\u062E\u0627\u0631\u062C \u0645\u062A\u0639\u062F\u062F\u0629",
    category: "desktops",
    brand: "Dell",
    condition: "Used",
    model_tag: "7070",
    price_egp: 13900,
    in_stock: true,
    customizable: true,
    image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg",
    featured: false,
    cpu: "Intel Core i7-9700",
    gpu: "Intel UHD Graphics 630",
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 60
  },
  {
    sku: "BS-HP-Z4G4-WS",
    name_en: "HP Z4 G4 Workstation - Intel Xeon W-2135, 32GB ECC RAM, 1TB NVMe SSD, NVIDIA Quadro P4000 8GB",
    name_ar: "HP Z4 G4 \u0648\u0631\u0643\u0633\u062A\u064A\u0634\u0646 - \u0645\u0639\u0627\u0644\u062C Intel Xeon W-2135\u060C \u0631\u0627\u0645 32GB ECC\u060C \u0647\u0627\u0631\u062F 1TB NVMe\u060C \u0643\u0627\u0631\u062A Quadro P4000 8GB",
    specs_en: "Intel Xeon W-2135 \xB7 32GB ECC \xB7 1TB NVMe \xB7 Quadro P4000 8GB \xB7 750W PSU",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C Xeon W-2135 \xB7 \u0631\u0627\u0645 32 \u062C\u064A\u062C\u0627 ECC \xB7 \u0647\u0627\u0631\u062F 1 \u062A\u064A\u0631\u0627 NVMe \xB7 \u0643\u0627\u0631\u062A \u0643\u0648\u0627\u062F\u0631\u0648 P4000 8 \u062C\u064A\u062C\u0627",
    category: "workstations",
    brand: "HP",
    condition: "Used",
    model_tag: "Z4-G4",
    price_egp: 34500,
    in_stock: true,
    customizable: true,
    image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg",
    featured: true,
    cpu: "Intel Xeon W-2135",
    gpu: "NVIDIA Quadro P4000 8GB",
    ram_gb: 32,
    storage_gb: 1024,
    refresh_hz: 60
  },
  {
    sku: "BS-DELL-5490-AIO",
    name_en: 'Dell OptiPlex 5490 All-in-One - Intel Core i5-11500, 16GB DDR4, 512GB SSD, 23.8" FHD IPS',
    name_ar: 'Dell OptiPlex 5490 \u0627\u0644\u0643\u0644 \u0641\u064A \u0648\u0627\u062D\u062F - Core i5-11500\u060C \u0631\u0627\u0645 16GB\u060C \u0647\u0627\u0631\u062F 512GB SSD\u060C \u0634\u0627\u0634\u0629 23.8" FHD IPS',
    specs_en: '23.8" FHD IPS \xB7 Intel Core i5-11500 \xB7 16GB DDR4 \xB7 512GB NVMe \xB7 Pop-up Webcam',
    specs_ar: "\u0634\u0627\u0634\u0629 23.8 \u0628\u0648\u0635\u0629 FHD IPS \xB7 \u0645\u0639\u0627\u0644\u062C Core i5-11500 \xB7 \u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 \xB7 \u0647\u0627\u0631\u062F 512 \u062C\u064A\u062C\u0627 NVMe",
    category: "all_in_one",
    brand: "Dell",
    condition: "Used",
    model_tag: "5490-AIO",
    price_egp: 24900,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/monitor_ips_studio_1796425695687.jpg",
    featured: false,
    cpu: "Intel Core i5-11500",
    gpu: "Intel UHD Graphics 750",
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 60
  },
  {
    sku: "BS-FUJITSU-B24-8",
    name_en: 'Fujitsu B24-8 TE Pro - 23.8" Full HD 1920x1080 IPS Monitor, Ergonomic Stand, DisplayPort & HDMI',
    name_ar: '\u0634\u0627\u0634\u0629 Fujitsu B24-8 TE Pro - \u0645\u0642\u0627\u0633 23.8" \u062F\u0642\u0629 Full HD IPS\u060C \u0642\u0627\u0639\u062F\u0629 \u0645\u062A\u062D\u0631\u0643\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644\u060C DisplayPort \u0648 HDMI',
    specs_en: '23.8" FHD 1920x1080 \xB7 IPS Panel \xB7 Height/Pivot Stand \xB7 DisplayPort / DVI / USB Hub',
    specs_ar: "23.8 \u0628\u0648\u0635\u0629 FHD 1920x1080 \xB7 \u0628\u0627\u0646\u0644 IPS \xB7 \u0642\u0627\u0639\u062F\u0629 \u0645\u062A\u062D\u0631\u0643\u0629 \xB7 \u0645\u0646\u0627\u0641\u0630 DisplayPort \u0648 USB Hub",
    category: "monitors",
    brand: "Fujitsu",
    condition: "Used",
    model_tag: "B24-8",
    price_egp: 4200,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/monitor_ips_studio_1796425695687.jpg",
    featured: true,
    cpu: '23.8" FHD IPS Panel',
    gpu: "DisplayPort / HDMI",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 60
  },
  {
    sku: "BS-DELL-P2422H",
    name_en: 'Dell P2422H 24" Full HD IPS Monitor - Ultra-Thin Bezel, 60Hz, ComfortView Plus, HDMI & DP',
    name_ar: "\u0634\u0627\u0634\u0629 Dell P2422H \u0645\u0642\u0627\u0633 24 \u0628\u0648\u0635\u0629 FHD IPS - \u062D\u0648\u0627\u0641 \u0646\u062D\u064A\u0641\u0629\u060C \u062D\u0645\u0627\u064A\u0629 \u0644\u0644\u0639\u064A\u0646\u060C \u0645\u0646\u0627\u0641\u0630 HDMI \u0648 DisplayPort",
    specs_en: '24" FHD IPS \xB7 99% sRGB \xB7 ComfortView Plus \xB7 HDMI / DP / VGA / 4x USB 3.2',
    specs_ar: "24 \u0628\u0648\u0635\u0629 FHD IPS \xB7 \u0623\u0644\u0648\u0627\u0646 99% sRGB \xB7 \u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0639\u064A\u0646 \xB7 \u0645\u0646\u0627\u0641\u0630 HDMI \u0648 DP",
    category: "monitors",
    brand: "Dell",
    condition: "New",
    model_tag: "P2422H",
    price_egp: 7850,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/monitor_ips_studio_1796425695687.jpg",
    featured: false,
    cpu: '24" FHD IPS 99% sRGB',
    gpu: "HDMI / DisplayPort",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 60
  },
  {
    sku: "BS-MSI-RTX4060",
    name_en: "MSI GeForce RTX 4060 VENTUS 2X BLACK 8GB OC GDDR6 Graphics Card",
    name_ar: "\u0643\u0627\u0631\u062A \u0634\u0627\u0634\u0629 MSI GeForce RTX 4060 VENTUS 2X BLACK 8GB OC GDDR6",
    specs_en: "NVIDIA RTX 4060 \xB7 8GB GDDR6 \xB7 Dual Fan TORX 4.0 \xB7 PCIe 4.0 \xB7 HDMI 2.1a & 3x DP",
    specs_ar: "\u0643\u0627\u0631\u062A \u0634\u0627\u0634\u0629 RTX 4060 \xB7 \u0630\u0627\u0643\u0631\u0629 8 \u062C\u064A\u062C\u0627 GDDR6 \xB7 \u062A\u0628\u0631\u064A\u062F \u062B\u0646\u0627\u0626\u064A \xB7 \u0645\u062E\u0627\u0631\u062C HDMI \u0648 DisplayPort",
    category: "hardware",
    brand: "MSI",
    condition: "New",
    model_tag: "RTX-4060",
    price_egp: 17900,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: true,
    cpu: "PCIe 4.0 x8",
    gpu: "NVIDIA RTX 4060 8GB",
    ram_gb: 8,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "BS-LEXAR-NS100-256",
    name_en: 'Lexar NS100 256GB 2.5" SATA III Internal Solid State Drive (520MB/s Read)',
    name_ar: "\u0647\u0627\u0631\u062F SSD \u062F\u0627\u062E\u0644\u064A Lexar NS100 \u0645\u0633\u0627\u062D\u0629 256GB SATA III 2.5 \u0628\u0648\u0635\u0629 (\u0633\u0631\u0639\u0629 \u0642\u0631\u0627\u0621\u0629 520MB/s)",
    specs_en: '256GB Capacity \xB7 2.5" SATA III 6Gb/s \xB7 Up to 520MB/s Read \xB7 Shock & Vibration Resistant',
    specs_ar: "\u0645\u0633\u0627\u062D\u0629 256 \u062C\u064A\u062C\u0627 \xB7 SATA III 6Gb/s \xB7 \u0633\u0631\u0639\u0629 \u0642\u0631\u0627\u0621\u0629 \u062D\u062A\u0649 520 \u0645\u064A\u062C\u0627/\u062B \xB7 \u0636\u0645\u0627\u0646 3 \u0633\u0646\u0648\u0627\u062A",
    category: "hardware",
    brand: "Lexar",
    condition: "New",
    model_tag: "LNS100-256GB",
    price_egp: 1650,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "SATA III 6Gb/s",
    gpu: "",
    ram_gb: 0,
    storage_gb: 256,
    refresh_hz: 0
  },
  {
    sku: "BS-LOGI-MK540",
    name_en: "Logitech MK540 Advanced Wireless Keyboard and Mouse Combo - Arabic/English Layout",
    name_ar: "\u0637\u0642\u0645 \u0643\u064A\u0628\u0648\u0631\u062F \u0648\u0645\u0627\u0648\u0633 \u0644\u0627\u0633\u0644\u0643\u064A Logitech MK540 Advanced - \u0639\u0631\u0628\u064A / \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0623\u0635\u0644\u064A",
    specs_en: "2.4GHz Unifying Wireless \xB7 Full-Size Palm Rest \xB7 Precision Mouse \xB7 36-Month Battery",
    specs_ar: "\u0627\u062A\u0635\u0627\u0644 \u0644\u0627\u0633\u0644\u0643\u064A 2.4GHz \xB7 \u0645\u0633\u0646\u062F \u0644\u0644\u064A\u062F \xB7 \u0645\u0627\u0648\u0633 \u0645\u0631\u064A\u062D \u062F\u0642\u064A\u0642 \xB7 \u0628\u0637\u0627\u0631\u064A\u0629 \u062A\u062F\u0648\u0645 \u0637\u0648\u064A\u0644\u0627\u064B",
    category: "accessories",
    brand: "Logitech",
    condition: "New",
    model_tag: "MK540",
    price_egp: 2950,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/accessories_combo_studio_1796425695844.jpg",
    featured: true,
    cpu: "",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "BS-LOGI-MX-COMBO",
    name_en: "Logitech MX Keys S + MX Master 3S Wireless Productivity Combo - Graphite",
    name_ar: "\u0637\u0642\u0645 \u0627\u062D\u062A\u0631\u0627\u0641\u064A Logitech MX Keys S + MX Master 3S \u0644\u0627\u0633\u0644\u0643\u064A - \u0631\u0645\u0627\u062F\u064A \u062C\u0631\u0627\u0641\u064A\u062A",
    specs_en: "Smart Backlit Keys \xB7 MagSpeed Scroll Wheel \xB7 Multi-Device Bluetooth & Logi Bolt",
    specs_ar: "\u0625\u0636\u0627\u0621\u0629 \u0630\u0643\u064A\u0629 \u0644\u0644\u0645\u0641\u0627\u062A\u064A\u062D \xB7 \u0645\u0627\u0648\u0633 \u0627\u062D\u062A\u0631\u0627\u0641\u064A 8000 DPI \xB7 \u0627\u062A\u0635\u0627\u0644 \u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0628\u0644\u0648\u062A\u0648\u062B \u0648 USB",
    category: "accessories",
    brand: "Logitech",
    condition: "New",
    model_tag: "MX-COMBO",
    price_egp: 8900,
    in_stock: false,
    customizable: false,
    image_url: "/src/assets/images/accessories_combo_studio_1796425695844.jpg",
    featured: false,
    cpu: "",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "CPU-INTEL-14400F",
    name_en: "Intel Core i5-14400F 10-Core Desktop Processor LGA1700 (Supports DDR5 & DDR4)",
    name_ar: "\u0645\u0639\u0627\u0644\u062C Intel Core i5-14400F \u0644\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 LGA1700 (\u064A\u062F\u0639\u0645 DDR5 \u0648 DDR4)",
    specs_en: "Intel Core i5-14400F \xB7 10 Cores / 16 Threads \xB7 LGA1700 \xB7 DDR5 / DDR4 Support",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C \u0627\u0646\u062A\u0644 \u0627\u0644\u062C\u064A\u0644 14 \xB7 10 \u0623\u0646\u0648\u064A\u0629 \xB7 \u0633\u0648\u0643\u064A\u062A LGA1700 \xB7 \u064A\u062F\u0639\u0645 \u0631\u0627\u0645 DDR5 \u0648 DDR4",
    category: "cpus",
    brand: "Intel",
    condition: "New",
    model_tag: "14400F",
    price_egp: 9450,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "Intel Core i5-14400F",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
    spec_rows: [
      { id: "i5-1", label_ar: "\u0627\u0644\u0633\u0644\u0633\u0644\u0629", label_en: "Series", value_ar: "\u0645\u0639\u0627\u0644\u062C\u0627\u062A Intel\xAE Core\u2122 i5 (\u0627\u0644\u062C\u064A\u0644 14)", value_en: "Intel\xAE Core\u2122 i5 Processors (14th Gen)" },
      { id: "i5-2", label_ar: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0639\u0627\u0644\u062C", label_en: "Processor Number", value_ar: "i5-14400F", value_en: "i5-14400F" },
      { id: "i5-3", label_ar: "\u0633\u0648\u0643\u064A\u062A \u0627\u0644\u0645\u0639\u0627\u0644\u062C", label_en: "CPU Socket", value_ar: "FCLGA1700", value_en: "FCLGA1700" },
      { id: "i5-4", label_ar: "\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0623\u0646\u0648\u064A\u0629", label_en: "Total Cores", value_ar: "10 \u0623\u0646\u0648\u064A\u0629 (6 \u0623\u062F\u0627\u0621 + 4 \u0643\u0641\u0627\u0621\u0629)", value_en: "10 (6P + 4E)" },
      { id: "i5-5", label_ar: "\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0645\u0633\u0627\u0631\u0627\u062A", label_en: "Total Threads", value_ar: "16 \u0645\u0633\u0627\u0631", value_en: "16" },
      { id: "i5-6", label_ar: "\u0627\u0644\u0643\u0627\u0634", label_en: "Cache", value_ar: "20 MB Intel\xAE Smart Cache", value_en: "20 MB Intel\xAE Smart Cache" },
      { id: "i5-7", label_ar: "\u0627\u0644\u062A\u0631\u062F\u062F \u0627\u0644\u0623\u0633\u0627\u0633\u064A", label_en: "Base Clock", value_ar: "P-core: 2.5 GHz / E-core: 1.8 GHz", value_en: "P-core: 2.5 GHz / E-core: 1.8 GHz" },
      { id: "i5-8", label_ar: "\u0623\u0642\u0635\u0649 \u062A\u0631\u062F\u062F \u062A\u0631\u0628\u0648", label_en: "Max Turbo Frequency", value_ar: "4.7 GHz", value_en: "4.7 GHz" },
      { id: "i5-9", label_ar: "\u0627\u0633\u062A\u0647\u0644\u0627\u0643 \u0627\u0644\u0637\u0627\u0642\u0629 (TDP)", label_en: "TDP", value_ar: "65 W (\u0623\u0642\u0635\u0649 \u0637\u0627\u0642\u0629 \u062A\u0631\u0628\u0648 148 W)", value_en: "65 W (Max Turbo Power 148 W)" },
      { id: "i5-10", label_ar: "\u0623\u0646\u0648\u0627\u0639 \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u0645\u062F\u0639\u0648\u0645\u0629", label_en: "Memory Types", value_ar: "\u062D\u062A\u0649 DDR5 4800 MT/s \u0623\u0648 DDR4 3200 MT/s", value_en: "Up to DDR5 4800 MT/s, Up to DDR4 3200 MT/s" },
      { id: "i5-11", label_ar: "\u0625\u0635\u062F\u0627\u0631 PCI Express", label_en: "PCI Express Version", value_ar: "PCIe 5.0 \u0648 4.0", value_en: "PCIe 5.0 and 4.0" }
    ]
  },
  {
    sku: "CPU-AMD-R5-5600",
    name_en: "AMD Ryzen 5 5600 6-Core Desktop Processor AM4 DDR4",
    name_ar: "\u0645\u0639\u0627\u0644\u062C AMD Ryzen 5 5600 \u0644\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 \u0633\u0648\u0643\u064A\u062A AM4 DDR4",
    specs_en: "AMD Ryzen 5 5600 \xB7 6 Cores / 12 Threads \xB7 Up to 4.4GHz \xB7 AM4 DDR4",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C \u0631\u0627\u064A\u0632\u0646 5 5600 \xB7 6 \u0623\u0646\u0648\u064A\u0629 / 12 \u0645\u0633\u0627\u0631 \xB7 \u0645\u0646\u0635\u0629 AM4 DDR4",
    category: "cpus",
    brand: "AMD",
    condition: "New",
    model_tag: "R5-5600",
    price_egp: 6850,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "AMD Ryzen 5 5600",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "CPU-INTEL-14700",
    name_en: "Intel Core i7-14700 Desktop Processor LGA1700",
    name_ar: "\u0645\u0639\u0627\u0644\u062C Intel Core i7-14700 \u0644\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 LGA1700",
    specs_en: "Intel Core i7-14700 \xB7 20 Cores \xB7 LGA1700 \xB7 PCIe 5.0 and 4.0",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C \u0627\u0646\u062A\u0644 i7-14700 \xB7 20 \u0623\u0646\u0648\u064A\u0629 \xB7 \u0633\u0648\u0643\u064A\u062A LGA1700",
    category: "cpus",
    brand: "Intel",
    condition: "New",
    model_tag: "i7-14700",
    price_egp: 19500,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: true,
    cpu: "Intel Core i7-14700",
    gpu: "Intel UHD Graphics 770",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
    spec_rows: [
      { id: "i7-1", label_ar: "\u0627\u0644\u0633\u0644\u0633\u0644\u0629 / \u0627\u0644\u062C\u064A\u0644", label_en: "Series", value_ar: "\u0627\u0644\u062C\u064A\u0644 \u0627\u0644\u0631\u0627\u0628\u0639 \u0639\u0634\u0631 (14th Gen)", value_en: "Intel\xAE Core\u2122 i7 Processors (14th Gen)" },
      { id: "i7-2", label_ar: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0639\u0627\u0644\u062C", label_en: "Processor Number", value_ar: "i7-14700", value_en: "i7-14700" },
      { id: "i7-3", label_ar: "\u0645\u0642\u0628\u0633 \u0627\u0644\u0645\u0639\u0627\u0644\u062C", label_en: "CPU Socket", value_ar: "FCLGA1700", value_en: "FCLGA1700" },
      { id: "i7-4", label_ar: "\u0625\u0635\u062F\u0627\u0631 PCI Express", label_en: "PCI Express Version", value_ar: "PCIe 5.0 \u0648 4.0", value_en: "PCIe 5.0 and 4.0" },
      { id: "i7-5", label_ar: "\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0623\u0646\u0648\u064A\u0629", label_en: "Total Cores", value_ar: "20 \u0623\u0646\u0648\u064A\u0629", value_en: "20" }
    ]
  },
  {
    sku: "CPU-AMD-7800X3D",
    name_en: "AMD Ryzen 7 7800X3D 8-Core Desktop Processor AM5",
    name_ar: "\u0645\u0639\u0627\u0644\u062C AMD Ryzen 7 7800X3D \u0644\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 AM5",
    specs_en: "AMD Ryzen 7 7800X3D \xB7 8 Cores / 16 Threads \xB7 AM5 \xB7 96MB Cache",
    specs_ar: "\u0645\u0639\u0627\u0644\u062C \u0631\u0627\u064A\u0632\u0646 7 7800X3D \xB7 8 \u0623\u0646\u0648\u064A\u0629 \xB7 \u0633\u0648\u0643\u064A\u062A AM5 \xB7 \u0643\u0627\u0634 96 \u0645\u064A\u062C\u0627",
    category: "cpus",
    brand: "AMD",
    condition: "New",
    model_tag: "7800X3D",
    price_egp: 22900,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: true,
    cpu: "AMD Ryzen 7 7800X3D",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "MB-MSI-B760M-DDR5",
    name_en: "MSI PRO B760M-A WIFI Intel LGA1700 DDR5 Motherboard",
    name_ar: "\u0644\u0648\u062D\u0629 \u0623\u0645 MSI PRO B760M-A WIFI \u0627\u0646\u062A\u0644 LGA1700 \u0631\u0627\u0645 DDR5",
    specs_en: "Intel LGA1700 \xB7 4x DDR5 Slots \xB7 PCIe 4.0 \xB7 Dual M.2 NVMe \xB7 Wi-Fi 6E",
    specs_ar: "\u0644\u0648\u062D\u0629 \u0623\u0645 \u0627\u0646\u062A\u0644 LGA1700 \xB7 4 \u0633\u0644\u0648\u062A DDR5 \xB7 \u0645\u0646\u0641\u0630\u064A\u0646 NVMe \u0648\u0648\u0627\u064A \u0641\u0627\u064A 6E",
    category: "hardware",
    brand: "MSI",
    condition: "New",
    model_tag: "B760M-A-DDR5",
    price_egp: 8650,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "Intel LGA1700 B760 DDR5",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "MB-ASUS-B550M-DDR4",
    name_en: "ASUS PRIME B550M-K AMD AM4 DDR4 Motherboard",
    name_ar: "\u0644\u0648\u062D\u0629 \u0623\u0645 ASUS PRIME B550M-K AMD AM4 \u0631\u0627\u0645 DDR4",
    specs_en: "AMD AM4 \xB7 DDR4 Support \xB7 Dual M.2 \xB7 PCIe 4.0 \xB7 Micro-ATX Motherboard",
    specs_ar: "\u0644\u0648\u062D\u0629 \u0623\u0645 AMD AM4 \xB7 \u062A\u062F\u0639\u0645 \u0631\u0627\u0645 DDR4 \xB7 \u0645\u0646\u0641\u0630\u064A\u0646 M.2",
    category: "hardware",
    brand: "ASUS",
    condition: "New",
    model_tag: "B550M-K",
    price_egp: 5400,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "AMD AM4 B550 DDR4",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "MB-H81-DDR3",
    name_en: "MSI H81M-P33 Intel LGA1150 DDR3 Budget Motherboard",
    name_ar: "\u0644\u0648\u062D\u0629 \u0623\u0645 \u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629 MSI H81M-P33 \u0627\u0646\u062A\u0644 LGA1150 \u0631\u0627\u0645 DDR3",
    specs_en: "Intel LGA1150 \xB7 2x DDR3 Slots \xB7 SATA III \xB7 USB 3.0 Motherboard",
    specs_ar: "\u0644\u0648\u062D\u0629 \u0623\u0645 \u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629 \u0627\u0646\u062A\u0644 \xB7 \u062A\u062F\u0639\u0645 \u0631\u0627\u0645 DDR3",
    category: "hardware",
    brand: "MSI",
    condition: "Used",
    model_tag: "H81M-DDR3",
    price_egp: 2250,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "Intel LGA1150 H81 DDR3",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "RAM-LEXAR-16GB-DDR5",
    name_en: "Lexar THOR 16GB (1x16GB) DDR5 5600MHz Desktop RAM Memory",
    name_ar: "\u0631\u0627\u0645 \u0643\u0645\u0628\u064A\u0648\u062A\u0631 Lexar THOR 16GB DDR5 5600MHz",
    specs_en: "16GB DDR5 Desktop Memory \xB7 5600MHz \xB7 Aluminum Heatsink \xB7 UDIMM",
    specs_ar: "\u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 DDR5 \u0644\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 \u0628\u0633\u0631\u0639\u0629 5600MHz \u0645\u0639 \u0645\u0634\u062A\u062A \u062D\u0631\u0627\u0631\u064A",
    category: "hardware",
    brand: "Lexar",
    condition: "New",
    model_tag: "DDR5-16G",
    price_egp: 3150,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "DDR5 5600MHz",
    gpu: "",
    ram_gb: 16,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "RAM-KINGSTON-16GB-DDR4",
    name_en: "Kingston FURY Beast 16GB DDR4 3200MHz Desktop RAM Memory",
    name_ar: "\u0631\u0627\u0645 \u0643\u0645\u0628\u064A\u0648\u062A\u0631 Kingston FURY Beast 16GB DDR4 3200MHz",
    specs_en: "16GB DDR4 Desktop Memory \xB7 3200MHz \xB7 CL16 \xB7 Intel XMP & AMD Ryzen Ready",
    specs_ar: "\u0631\u0627\u0645 16 \u062C\u064A\u062C\u0627 DDR4 \u0644\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 \u0628\u0633\u0631\u0639\u0629 3200MHz",
    category: "hardware",
    brand: "Kingston",
    condition: "New",
    model_tag: "DDR4-16G",
    price_egp: 2150,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "DDR4 3200MHz",
    gpu: "",
    ram_gb: 16,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "RAM-KINGSTON-8GB-DDR3",
    name_en: "Kingston ValueRAM 8GB DDR3 1600MHz Desktop Memory RAM",
    name_ar: "\u0631\u0627\u0645 \u0643\u0645\u0628\u064A\u0648\u062A\u0631 Kingston 8GB DDR3 1600MHz",
    specs_en: "8GB DDR3 Desktop RAM \xB7 1600MHz \xB7 UDIMM",
    specs_ar: "\u0631\u0627\u0645 8 \u062C\u064A\u062C\u0627 DDR3 \u0644\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0645\u0643\u062A\u0628\u064A\u0629",
    category: "hardware",
    brand: "Kingston",
    condition: "Used",
    model_tag: "DDR3-8G",
    price_egp: 750,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "DDR3 1600MHz",
    gpu: "",
    ram_gb: 8,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "GPU-MSI-RTX3060-12G",
    name_en: "MSI GeForce RTX 3060 VENTUS 2X 12GB GDDR6 Graphics Card",
    name_ar: "\u0643\u0627\u0631\u062A \u0634\u0627\u0634\u0629 MSI GeForce RTX 3060 VENTUS 2X 12GB GDDR6",
    specs_en: "NVIDIA RTX 3060 \xB7 12GB GDDR6 \xB7 Dual Fan \xB7 PCIe 4.0 Graphics Card",
    specs_ar: "\u0643\u0627\u0631\u062A \u0634\u0627\u0634\u0629 RTX 3060 \xB7 \u0630\u0627\u0643\u0631\u0629 12 \u062C\u064A\u062C\u0627 GDDR6 \xB7 \u062A\u0628\u0631\u064A\u062F \u062B\u0646\u0627\u0626\u064A",
    category: "hardware",
    brand: "MSI",
    condition: "New",
    model_tag: "RTX-3060-12G",
    price_egp: 14900,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: true,
    cpu: "PCIe 4.0",
    gpu: "NVIDIA RTX 3060 12GB",
    ram_gb: 12,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "SSD-WD-1TB-NVME",
    name_en: "Western Digital WD Blue SN580 1TB M.2 NVMe PCIe 4.0 SSD",
    name_ar: "\u0647\u0627\u0631\u062F WD Blue SN580 \u0645\u0633\u0627\u062D\u0629 1 \u062A\u064A\u0631\u0627 M.2 NVMe \u0641\u0627\u0626\u0642 \u0627\u0644\u0633\u0631\u0639\u0629",
    specs_en: "1TB NVMe M.2 2280 \xB7 PCIe Gen4 \xB7 Up to 4150MB/s Read",
    specs_ar: "\u0647\u0627\u0631\u062F 1 \u062A\u064A\u0631\u0627 M.2 NVMe \u0633\u0631\u0639\u0629 \u062D\u062A\u0649 4150MB/s",
    category: "hardware",
    brand: "Western Digital",
    condition: "New",
    model_tag: "SN580-1TB",
    price_egp: 3450,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "PCIe 4.0 NVMe",
    gpu: "",
    ram_gb: 0,
    storage_gb: 1024,
    refresh_hz: 0
  },
  {
    sku: "PSU-MSI-650W",
    name_en: "MSI MAG A650BN 650W 80+ Bronze Power Supply Unit (PSU)",
    name_ar: "\u0628\u0627\u0648\u0631 \u0633\u0628\u0644\u0627\u064A MSI MAG A650BN \u0628\u0642\u062F\u0631\u0629 650W \u0645\u0639\u062A\u0645\u062F 80+ Bronze",
    specs_en: "650W Real Wattage \xB7 80 Plus Bronze Certified \xB7 Active PFC \xB7 120mm Low-Noise Fan",
    specs_ar: "\u0628\u0627\u0648\u0631 \u0633\u0628\u0644\u0627\u064A 650 \u0648\u0627\u062A \u0641\u0639\u0644\u064A \xB7 \u0643\u0641\u0627\u0621\u0629 80+ \u0628\u0631\u0648\u0646\u0632 \xB7 \u0645\u0631\u0648\u062D\u0629 \u0647\u0627\u062F\u0626\u0629",
    category: "hardware",
    brand: "MSI",
    condition: "New",
    model_tag: "A650BN",
    price_egp: 3100,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg",
    featured: false,
    cpu: "650W 80+ Bronze",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  },
  {
    sku: "CASE-PCZ-ATX-RGB",
    name_en: "MSI MAG FORGE 112R Tempered Glass Mid-Tower Gaming PC Case (4x ARGB Fans)",
    name_ar: "\u0643\u064A\u0633\u0629 \u0643\u0645\u0628\u064A\u0648\u062A\u0631 \u0642\u064A\u0645\u0646\u062C MSI MAG FORGE 112R \u0632\u062C\u0627\u062C \u0645\u0642\u0648\u0649 + 4 \u0645\u0631\u0627\u0648\u062D ARGB",
    specs_en: "Mid-Tower ATX / Micro-ATX Chassis \xB7 4x ARGB Cooling Fans \xB7 Mesh Airflow Front",
    specs_ar: "\u0643\u064A\u0633\u0629 Mid-Tower \u062A\u062F\u0639\u0645 ATX \u0648 mATX \xB7 4 \u0645\u0631\u0627\u0648\u062D ARGB \xB7 \u062A\u0647\u0648\u064A\u0629 \u0645\u0645\u062A\u0627\u0632\u0629",
    category: "hardware",
    brand: "MSI",
    condition: "New",
    model_tag: "FORGE-112R",
    price_egp: 3650,
    in_stock: true,
    customizable: false,
    image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg",
    featured: false,
    cpu: "ATX Mid-Tower Case",
    gpu: "",
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0
  }
];
var seeded = false;
var seedPromise = null;
async function seedDatabase() {
  if (seeded) return;
  if (seedPromise) return seedPromise;
  seedPromise = runSeedDatabase();
  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}
async function runSeedDatabase() {
  if (seeded) return;
  await initializeDatabase();
  const pool = getPool();
  const existingCount = await pool.query("SELECT COUNT(*) AS count FROM products");
  if (Number(existingCount.rows[0]?.count ?? 0) === 0) {
    for (const p of SEED_PRODUCTS) {
      const bench = estimateHardwareBenchmark({
        category: p.category,
        cpu: p.cpu,
        gpu: p.gpu,
        ram_gb: p.ram_gb,
        storage_gb: p.storage_gb,
        refresh_hz: p.refresh_hz,
        name_en: p.name_en,
        specs_en: p.specs_en
      });
      await pool.query(
        `INSERT INTO products (
          sku, name_en, name_ar, specs_en, specs_ar, spec_rows, category, brand,
          condition, model_tag, price_egp, in_stock, customizable, image_url, featured,
          cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score, gaming_score,
          productivity_score, performance_tier
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
        ON CONFLICT (sku) DO NOTHING`,
        [
          p.sku,
          p.name_en,
          p.name_ar,
          p.specs_en,
          p.specs_ar,
          JSON.stringify(p.spec_rows || []),
          p.category,
          p.brand,
          p.condition,
          p.model_tag,
          p.price_egp,
          p.in_stock,
          p.customizable,
          p.image_url,
          p.featured,
          bench.cpu,
          bench.gpu,
          bench.ram_gb,
          bench.storage_gb,
          bench.refresh_hz,
          bench.benchmark_score,
          bench.gaming_score,
          bench.productivity_score,
          bench.performance_tier
        ]
      );
    }
  } else {
    for (const p of SEED_PRODUCTS) {
      const seedRows = p.spec_rows;
      if (Array.isArray(seedRows) && seedRows.length > 0) {
        await pool.query(
          `UPDATE products SET spec_rows = $1 WHERE sku = $2 AND (spec_rows IS NULL OR spec_rows = '' OR spec_rows = '[]')`,
          [JSON.stringify(seedRows), p.sku]
        );
      }
    }
    const unbenchmarked = await pool.query(
      "SELECT id, sku, category, name_en, specs_en, cpu, gpu, ram_gb, storage_gb, refresh_hz FROM products WHERE benchmark_score IS NULL OR benchmark_score = 0"
    );
    for (const row of unbenchmarked.rows) {
      const seedMatch = SEED_PRODUCTS.find((s) => s.sku === row.sku);
      const bench = estimateHardwareBenchmark({
        category: row.category,
        cpu: row.cpu || seedMatch?.cpu,
        gpu: row.gpu || seedMatch?.gpu,
        ram_gb: row.ram_gb || seedMatch?.ram_gb,
        storage_gb: row.storage_gb || seedMatch?.storage_gb,
        refresh_hz: row.refresh_hz || seedMatch?.refresh_hz,
        name_en: row.name_en,
        specs_en: row.specs_en
      });
      await pool.query(
        `UPDATE products
         SET cpu = $1, gpu = $2, ram_gb = $3, storage_gb = $4, refresh_hz = $5,
             benchmark_score = $6, gaming_score = $7, productivity_score = $8, performance_tier = $9
         WHERE id = $10`,
        [
          bench.cpu,
          bench.gpu,
          bench.ram_gb,
          bench.storage_gb,
          bench.refresh_hz,
          bench.benchmark_score,
          bench.gaming_score,
          bench.productivity_score,
          bench.performance_tier,
          row.id
        ]
      );
    }
  }
  const primaryAdminEmail = "youseftawfi454@gmail.com";
  const primaryAdminHash = await bcrypt.hash("yousef67890", 10);
  await pool.query(
    `INSERT INTO users (name, phone, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, $4, 'admin', true)
     ON CONFLICT (email) DO UPDATE
     SET name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         role = 'admin',
         is_active = true`,
    ["Primary Admin", "01000000000", primaryAdminEmail, primaryAdminHash]
  );
  const envAdminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD || "";
  const envAdminName = (process.env.ADMIN_NAME || "Store Admin").trim();
  if (envAdminEmail && envAdminEmail !== primaryAdminEmail && envAdminPassword.length >= 6) {
    const hash = await bcrypt.hash(envAdminPassword, 10);
    await pool.query(
      `INSERT INTO users (name, phone, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'admin', true)
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = 'admin',
           name = EXCLUDED.name,
           is_active = true`,
      [envAdminName, "01000000000", envAdminEmail, hash]
    );
  }
  const envStaffEmail = (process.env.STAFF_EMAIL || "").trim().toLowerCase();
  const envStaffPassword = process.env.STAFF_PASSWORD || "";
  const envStaffName = (process.env.STAFF_NAME || "Support Staff").trim();
  if (envStaffEmail && envStaffEmail !== primaryAdminEmail && envStaffPassword.length >= 6) {
    const hash = await bcrypt.hash(envStaffPassword, 10);
    await pool.query(
      `INSERT INTO users (name, phone, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'staff', true)
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = 'staff',
           name = EXCLUDED.name,
           is_active = true`,
      [envStaffName, "01000000001", envStaffEmail, hash]
    );
  }
  await pool.query("DELETE FROM payment_methods WHERE code = 'mobile_wallet'");
  const existingPayMethods = await pool.query(
    "SELECT COUNT(*) AS count FROM payment_methods"
  );
  if (Number(existingPayMethods.rows[0]?.count ?? 0) === 0) {
    const instapayHandle = process.env.INSTAPAY_HANDLE || "pczonestore@instapay";
    const defaultMethods = [
      {
        code: "instapay",
        name_en: "InstaPay",
        name_ar: "\u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A (InstaPay)",
        description_en: "Instant IPA bank transfer",
        description_ar: "\u062A\u062D\u0648\u064A\u0644 \u0641\u0648\u0631\u064A \u0639\u0628\u0631 \u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A",
        instructions_en: "Transfer to our InstaPay handle below, enter your sender account name, and attach the transfer screenshot.",
        instructions_ar: "\u0642\u0645 \u0628\u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u0639\u0644\u0649 \u062D\u0633\u0627\u0628 \u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A \u0623\u062F\u0646\u0627\u0647 \u0648\u0623\u062F\u062E\u0644 \u0627\u0633\u0645 \u062D\u0633\u0627\u0628\u0643 \u0648\u0623\u0631\u0641\u0642 \u0633\u0643\u0631\u064A\u0646 \u0627\u0644\u062A\u062D\u0648\u064A\u0644.",
        account_label_en: "InstaPay Handle (IPA)",
        account_label_ar: "\u062D\u0633\u0627\u0628 \u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A \u0644\u0644\u062A\u062D\u0648\u064A\u0644",
        account_value: instapayHandle,
        icon_type: "instapay",
        requires_sender_name: true,
        requires_sender_phone: false,
        requires_tx_ref: false,
        requires_screenshot: true,
        is_active: true,
        sort_order: 1
      },
      {
        code: "visa_mastercard",
        name_en: "Visa & Mastercard",
        name_ar: "\u0641\u064A\u0632\u0627 \u0648\u0645\u0627\u0633\u062A\u0631\u0643\u0627\u0631\u062F",
        description_en: "Bank Card \xB7 POS / Payment Link",
        description_ar: "\u0628\u0637\u0627\u0642\u0629 \u0628\u0646\u0643\u064A\u0629 (Visa / Mastercard)",
        instructions_en: "Pay securely using your Visa or Mastercard debit/credit card. Enter cardholder name and last 4 digits for order verification.",
        instructions_ar: "\u0627\u062F\u0641\u0639 \u0628\u0623\u0645\u0627\u0646 \u0628\u0628\u0637\u0627\u0642\u0629 \u0641\u064A\u0632\u0627 \u0623\u0648 \u0645\u0627\u0633\u062A\u0631\u0643\u0627\u0631\u062F. \u0623\u062F\u062E\u0644 \u0627\u0633\u0645 \u062D\u0627\u0645\u0644 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0648\u0622\u062E\u0631 4 \u0623\u0631\u0642\u0627\u0645 \u0644\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0637\u0644\u0628.",
        account_label_en: "Accepted Cards",
        account_label_ar: "\u0627\u0644\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u0642\u0628\u0648\u0644\u0629",
        account_value: "VISA / MASTERCARD (EGP)",
        icon_type: "card",
        requires_sender_name: true,
        requires_sender_phone: false,
        requires_tx_ref: false,
        requires_screenshot: false,
        is_active: true,
        sort_order: 2
      },
      {
        code: "cod",
        name_en: "Cash on Delivery",
        name_ar: "\u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645",
        description_en: "Pay cash to courier",
        description_ar: "\u0646\u0642\u062F\u0627\u064B \u0639\u0646\u062F \u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0637\u0644\u0628",
        instructions_en: "Inspect your order on delivery before paying cash to the courier.",
        instructions_ar: "\u064A\u0645\u0643\u0646\u0643 \u0641\u062D\u0635 \u0627\u0644\u062C\u0647\u0627\u0632 \u0648\u0627\u0644\u062A\u0623\u0643\u062F \u0645\u0646 \u0645\u0637\u0627\u0628\u0642\u062A\u0647 \u0644\u0644\u0645\u0648\u0627\u0635\u0641\u0627\u062A \u0642\u0628\u0644 \u0627\u0644\u062F\u0641\u0639 \u0646\u0642\u062F\u0627\u064B \u0644\u0644\u0645\u0646\u062F\u0648\u0628.",
        account_label_en: "",
        account_label_ar: "",
        account_value: "",
        icon_type: "cod",
        requires_sender_name: false,
        requires_sender_phone: false,
        requires_tx_ref: false,
        requires_screenshot: false,
        is_active: true,
        sort_order: 3
      }
    ];
    for (const m of defaultMethods) {
      await pool.query(
        `INSERT INTO payment_methods (
          code, name_en, name_ar, description_en, description_ar,
          instructions_en, instructions_ar, account_label_en, account_label_ar,
          account_value, icon_type, requires_sender_name, requires_sender_phone,
          requires_tx_ref, requires_screenshot, is_active, sort_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (code) DO NOTHING`,
        [
          m.code,
          m.name_en,
          m.name_ar,
          m.description_en,
          m.description_ar,
          m.instructions_en,
          m.instructions_ar,
          m.account_label_en,
          m.account_label_ar,
          m.account_value,
          m.icon_type,
          m.requires_sender_name,
          m.requires_sender_phone,
          m.requires_tx_ref,
          m.requires_screenshot,
          m.is_active,
          m.sort_order
        ]
      );
    }
  }
  const existingCats = await pool.query("SELECT COUNT(*) AS count FROM categories");
  if (Number(existingCats.rows[0]?.count ?? 0) === 0) {
    const defaultCats = [
      { slug: "laptops", route_path: "/category/laptops", name_ar: "\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628", name_en: "Laptops", image_url: "/src/assets/images/gaming_laptop_studio_1796425693713.jpg", filter_category: "laptops", filter_keywords: "", sort_order: 1 },
      { slug: "desktops", route_path: "/category/desktops", name_ar: "\u062A\u062C\u0645\u064A\u0639\u0627\u062A \u0627\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628", name_en: "Desktop PCs", image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg", filter_category: "desktops", filter_keywords: "", sort_order: 2 },
      { slug: "vga", route_path: "/category/vga", name_ar: "\u0643\u0631\u0648\u062A \u0627\u0644\u0634\u0627\u0634\u0629", name_en: "Graphics Cards (VGA)", image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg", filter_category: "hardware", filter_keywords: "rtx,gtx,radeon,quadro,graphics card,\u0643\u0627\u0631\u062A \u0634\u0627\u0634\u0629", sort_order: 3 },
      { slug: "workstations", route_path: "/category/workstations", name_ar: "\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0648\u0631\u0643\u0633\u062A\u064A\u0634\u0646", name_en: "Workstations", image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg", filter_category: "workstations", filter_keywords: "", sort_order: 4 },
      { slug: "all_in_one", route_path: "/category/all_in_one", name_ar: "\u0627\u0644\u0643\u0644 \u0641\u064A \u0648\u0627\u062D\u062F (AIO)", name_en: "All-in-One", image_url: "/src/assets/images/monitor_ips_studio_1796425695687.jpg", filter_category: "all_in_one", filter_keywords: "", sort_order: 5 },
      { slug: "monitors", route_path: "/category/monitors", name_ar: "\u0627\u0644\u0634\u0627\u0634\u0627\u062A", name_en: "Monitors", image_url: "/src/assets/images/monitor_ips_studio_1796425695687.jpg", filter_category: "monitors", filter_keywords: "", sort_order: 6 },
      { slug: "hardware", route_path: "/category/hardware", name_ar: "\u0645\u0643\u0648\u0646\u0627\u062A \u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631", name_en: "PC Hardware", image_url: "/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg", filter_category: "hardware", filter_keywords: "", sort_order: 7 },
      { slug: "accessories", route_path: "/category/accessories", name_ar: "\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A", name_en: "Accessories", image_url: "/src/assets/images/accessories_combo_studio_1796425695844.jpg", filter_category: "accessories", filter_keywords: "", sort_order: 8 }
    ];
    for (const c of defaultCats) {
      await pool.query(
        `INSERT INTO categories (slug, route_path, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,true,true,$8)
         ON CONFLICT (slug) DO NOTHING`,
        [c.slug, c.route_path, c.name_ar, c.name_en, c.image_url, c.filter_category, c.filter_keywords, c.sort_order]
      );
    }
  }
  const existingBrands = await pool.query("SELECT COUNT(*) AS count FROM brands");
  if (Number(existingBrands.rows[0]?.count ?? 0) === 0) {
    const defaultBrands = [
      { slug: "lenovo", route_path: "/mark/lenovo", name_ar: "\u0644\u064A\u0646\u0648\u0641\u0648 (Lenovo)", name_en: "Lenovo", description_ar: "\u0623\u062C\u0647\u0632\u0629 \u0644\u0627\u0628\u062A\u0648\u0628 LOQ \u0644\u0644\u0623\u0644\u0639\u0627\u0628 \u0648\u0623\u062C\u0647\u0632\u0629 ThinkCentre \u0644\u0644\u0623\u0639\u0645\u0627\u0644 \u0628\u0636\u0645\u0627\u0646 \u0634\u0627\u0645\u0644.", description_en: "Lenovo LOQ gaming laptops and ThinkCentre business desktops.", logo_url: "/brands/lenovo.png", featured_category: "laptops", sort_order: 1 },
      { slug: "dell", route_path: "/mark/dell", name_ar: "\u062F\u064A\u0644 (Dell)", name_en: "Dell", description_ar: "\u0644\u0627\u0628\u062A\u0648\u0628 Latitude \u0648\u0634\u0627\u0634\u0627\u062A UltraSharp \u0648\u0623\u062C\u0647\u0632\u0629 OptiPlex \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629.", description_en: "Dell Latitude, OptiPlex & IPS Monitors.", logo_url: "/brands/dell.png", featured_category: "desktops", sort_order: 2 },
      { slug: "hp", route_path: "/mark/hp", name_ar: "\u0625\u062A\u0634 \u0628\u064A (HP)", name_en: "HP", description_ar: "\u0645\u062D\u0637\u0627\u062A \u0639\u0645\u0644 HP Z-Series \u0644\u0644\u0631\u0646\u062F\u0631 \u0648\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u0647\u0646\u062F\u0633\u064A.", description_en: "HP Z-Series Workstations & Business PCs.", logo_url: "/brands/hp.png", featured_category: "workstations", sort_order: 3 },
      { slug: "asus", route_path: "/mark/asus", name_ar: "\u0623\u0633\u0648\u0633 (ASUS)", name_en: "ASUS", description_ar: "\u0633\u0644\u0633\u0644\u0629 ROG Strix \u0644\u0644\u0623\u0644\u0639\u0627\u0628 \u0648\u0644\u0648\u062D\u0627\u062A \u0623\u0645 PRIME \u0627\u0644\u0645\u062A\u0637\u0648\u0631\u0629.", description_en: "ASUS ROG Strix laptops & PRIME motherboards.", logo_url: "/brands/asus.png", featured_category: "laptops", sort_order: 4 },
      { slug: "msi", route_path: "/mark/msi", name_ar: "\u0625\u0645 \u0625\u0633 \u0622\u064A (MSI)", name_en: "MSI", description_ar: "\u0643\u0631\u0648\u062A \u0634\u0627\u0634\u0629 RTX \u0648\u0644\u0648\u062D\u0627\u062A \u0623\u0645 \u0648\u0643\u064A\u0633\u0627\u062A \u0648\u0628\u0627\u0648\u0631 \u0633\u0628\u0644\u0627\u064A MSI.", description_en: "MSI GeForce RTX GPUs, motherboards & gaming cases.", logo_url: "/brands/msi.png", featured_category: "hardware", sort_order: 5 },
      { slug: "wd", route_path: "/mark/wd", name_ar: "\u0648\u064A\u0633\u062A\u0631\u0646 \u062F\u064A\u062C\u064A\u062A\u0627\u0644 (WD)", name_en: "Western Digital", description_ar: "\u0648\u062D\u062F\u0627\u062A \u062A\u062E\u0632\u064A\u0646 NVMe \u0648 SSD \u0639\u0627\u0644\u064A\u0629 \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F\u064A\u0629.", description_en: "WD Blue & Black NVMe SSD storage.", logo_url: "/brands/wd.png", featured_category: "hardware", sort_order: 6 },
      { slug: "lexar", route_path: "/mark/lexar", name_ar: "\u0644\u064A\u0643\u0633\u0627\u0631 (Lexar)", name_en: "Lexar", description_ar: "\u0631\u0627\u0645\u0627\u062A DDR5 \u0648 DDR4 \u0648\u0623\u0642\u0631\u0627\u0635 SSD \u0641\u0627\u0626\u0642\u0629 \u0627\u0644\u0633\u0631\u0639\u0629.", description_en: "Lexar DDR5 RAM and SATA/NVMe SSDs.", logo_url: "/brands/lexar.png", featured_category: "hardware", sort_order: 7 },
      { slug: "logitech", route_path: "/mark/logitech", name_ar: "\u0644\u0648\u062C\u064A\u062A\u0643 (Logitech)", name_en: "Logitech", description_ar: "\u0645\u0627\u0648\u0633 \u0648\u0643\u064A\u0628\u0648\u0631\u062F \u0648\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A \u0623\u0644\u0639\u0627\u0628 \u0648\u0623\u0639\u0645\u0627\u0644 \u0623\u0635\u0644\u064A\u0629.", description_en: "Logitech wireless keyboards, mice & peripherals.", logo_url: "/brands/logitech.jpeg", featured_category: "accessories", sort_order: 8 }
    ];
    for (const b of defaultBrands) {
      await pool.query(
        `INSERT INTO brands (slug, route_path, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true,$9)
         ON CONFLICT (slug) DO NOTHING`,
        [b.slug, b.route_path, b.name_ar, b.name_en, b.description_ar, b.description_en, b.logo_url, b.featured_category, b.sort_order]
      );
    }
  }
  const existingSettings = await pool.query(
    "SELECT config_json FROM site_settings WHERE id = 1"
  );
  if (existingSettings.rows.length === 0 || !existingSettings.rows[0].config_json || existingSettings.rows[0].config_json === "{}") {
    await pool.query(
      `INSERT INTO site_settings (id, config_json)
       VALUES (1, $1)
       ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json`,
      [JSON.stringify(DEFAULT_SITE_SETTINGS)]
    );
  }
  const existingPages = await pool.query("SELECT COUNT(*) AS count FROM pages");
  if (Number(existingPages.rows[0]?.count ?? 0) === 0) {
    const defaultPages = [
      {
        slug: "about",
        title_ar: "\u0645\u0646 \u0646\u062D\u0646",
        title_en: "About Us",
        sort_order: 1,
        blocks: [
          {
            id: "blk-about-hero",
            type: "hero",
            heading_ar: "\u0639\u0646 \u0645\u062A\u062C\u0631 PC Zone Store",
            heading_en: "About PC Zone Store",
            body_ar: "\u0646\u062D\u0646 \u0645\u062A\u062C\u0631 \u0645\u062A\u062E\u0635\u0635 \u0641\u064A \u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0643\u0645\u0628\u064A\u0648\u062A\u0631 \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629\u060C \u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628\u060C \u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0627\u062A \u0627\u0644\u0645\u062E\u0635\u0635\u0629\u060C \u0648\u0643\u0631\u0648\u062A \u0627\u0644\u0634\u0627\u0634\u0629 \u0648\u0627\u0644\u0647\u0627\u0631\u062F\u0648\u064A\u0631 \u0627\u0644\u0623\u0635\u0644\u064A \u0641\u064A \u0645\u0635\u0631 \u0645\u0639 \u0641\u062D\u0635 \u0647\u0646\u062F\u0633\u064A \u0648\u0636\u0645\u0627\u0646 \u062D\u0642\u064A\u0642\u064A.",
            body_en: "Specialized destination for laptops, custom PC builds, workstations, graphics cards, and tested hardware in Egypt.",
            image_url: "/src/assets/images/desktop_tower_studio_1796425694716.jpg",
            bg_color: "#162A45",
            text_color: "#FFFFFF",
            font_size: "lg",
            font_weight: "extrabold",
            text_align: "start"
          },
          {
            id: "blk-about-pricing",
            type: "pricing_grid",
            heading_ar: "\u0628\u0627\u0642\u0627\u062A \u0627\u0644\u062A\u062C\u0645\u064A\u0639 \u0648\u0627\u0644\u062E\u062F\u0645\u0629 \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u0629",
            heading_en: "Service & Assembly Packages",
            body_ar: "\u062E\u062F\u0645\u0627\u062A \u062A\u062C\u0645\u064A\u0639 \u0648\u0641\u062D\u0635 \u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629 \u0644\u0643\u0644 \u0627\u062D\u062A\u064A\u0627\u062C\u0627\u062A\u0643",
            body_en: "Professional hardware testing & assembly tiers",
            bg_color: "#FFFFFF",
            text_color: "#0F172A",
            font_size: "base",
            font_weight: "bold",
            text_align: "center",
            pricing_items: [
              {
                id: "pr-1",
                title_ar: "\u062A\u062C\u0645\u064A\u0639 \u0648\u0641\u062D\u0635 \u0642\u064A\u0627\u0633\u064A",
                title_en: "Standard Build & Stress Test",
                price_text: "\u0645\u0634\u0645\u0648\u0644 \u0645\u0639 \u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0629",
                features_ar: "\u062A\u0631\u062A\u064A\u0628 \u0643\u0627\u0628\u0644\u0627\u062A \u0627\u062D\u062A\u0631\u0627\u0641\u064A \xB7 \u062A\u062D\u062F\u064A\u062B BIOS \xB7 \u0627\u062E\u062A\u0628\u0627\u0631 \u062D\u0631\u0627\u0631\u0629 \u0648\u0623\u062F\u0627\u0621 24 \u0633\u0627\u0639\u0629",
                features_en: "Cable management \xB7 BIOS update \xB7 24h stability stress test",
                cta_label_ar: "\u0627\u0628\u0646\u064A \u062A\u062C\u0645\u064A\u0639\u062A\u0643",
                cta_label_en: "Open PC Builder",
                cta_link: "/",
                highlight_color: "#1CA3EC"
              },
              {
                id: "pr-2",
                title_ar: "\u0636\u0645\u0627\u0646 \u0648\u0635\u064A\u0627\u0646\u0629 \u0627\u0644\u0623\u0639\u0645\u0627\u0644",
                title_en: "Business & Studio Warranty",
                price_text: "EGP 1,500",
                features_ar: "\u0623\u0648\u0644\u0648\u064A\u0629 \u0635\u064A\u0627\u0646\u0629 \u062E\u0644\u0627\u0644 24 \u0633\u0627\u0639\u0629 \xB7 \u062F\u0639\u0645 \u0641\u0646\u064A \u0645\u0628\u0627\u0634\u0631 \xB7 \u0635\u064A\u0627\u0646\u0629 \u0648\u0642\u0627\u0626\u064A\u0629 \u0633\u0646\u0648\u064A\u0629",
                features_en: "24h priority replacement \xB7 Direct technical support",
                cta_label_ar: "\u062A\u0648\u0627\u0635\u0644 \u0645\u0639\u0646\u0627",
                cta_label_en: "Contact Sales",
                cta_link: "/page/contact",
                highlight_color: "#162A45"
              }
            ]
          }
        ]
      },
      {
        slug: "contact",
        title_ar: "\u0627\u062A\u0635\u0644 \u0628\u0646\u0627",
        title_en: "Contact Us",
        sort_order: 2,
        blocks: [
          {
            id: "blk-contact-hero",
            type: "hero",
            heading_ar: "\u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0641\u0631\u064A\u0642 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u0641\u0646\u064A",
            heading_en: "Contact Sales & Technical Support",
            body_ar: "\u0641\u0631\u064A\u0642\u0646\u0627 \u062C\u0627\u0647\u0632 \u0644\u0645\u0633\u0627\u0639\u062F\u062A\u0643 \u0641\u064A \u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u062A\u062C\u0645\u064A\u0639\u0629 \u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0629\u060C \u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u0634\u062D\u0646\u060C \u0648\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0634\u0631\u0643\u0627\u062A \u0641\u064A \u062C\u0645\u064A\u0639 \u0645\u062D\u0627\u0641\u0638\u0627\u062A \u0645\u0635\u0631.",
            body_en: "Our hardware team is ready to assist with builds, shipping, and corporate quotes.",
            bg_color: "#1D3557",
            text_color: "#FFFFFF",
            font_size: "lg",
            font_weight: "bold",
            text_align: "start"
          },
          {
            id: "blk-contact-body",
            type: "richtext",
            heading_ar: "\u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u0639\u0645\u0644 \u0648\u0642\u0646\u0648\u0627\u062A \u0627\u0644\u062A\u0648\u0627\u0635\u0644",
            heading_en: "Working Hours & Channels",
            body_ar: "\u064A\u0648\u0645\u064A\u0627\u064B \u0645\u0646 11 \u0635\u0628\u0627\u062D\u0627\u064B \u062D\u062A\u0649 10 \u0645\u0633\u0627\u0621\u064B \xB7 \u0627\u0644\u0642\u0627\u0647\u0631\u0629\u060C \u0645\u0635\u0631 \u2014 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0627\u0644\u0633\u0631\u064A\u0639 \u062E\u0644\u0627\u0644 24-48 \u0633\u0627\u0639\u0629 \u0644\u0644\u0642\u0627\u0647\u0631\u0629 \u0648\u0627\u0644\u062C\u064A\u0632\u0629 \u0648\u0627\u0644\u0625\u0633\u0643\u0646\u062F\u0631\u064A\u0629 \u0648\u0628\u0627\u0642\u064A \u0627\u0644\u0645\u062D\u0627\u0641\u0638\u0627\u062A.",
            body_en: "Daily 11 AM - 10 PM \xB7 Cairo, Egypt \u2014 Fast courier delivery across Egypt.",
            bg_color: "#FFFFFF",
            text_color: "#1E293B",
            font_size: "base",
            font_weight: "normal",
            text_align: "start"
          }
        ]
      },
      {
        slug: "privacy-policy",
        title_ar: "\u0633\u064A\u0627\u0633\u0629 \u0627\u0644\u062E\u0635\u0648\u0635\u064A\u0629",
        title_en: "Privacy Policy",
        sort_order: 3,
        blocks: [
          {
            id: "blk-priv-1",
            type: "richtext",
            heading_ar: "\u0633\u064A\u0627\u0633\u0629 \u0627\u0644\u062E\u0635\u0648\u0635\u064A\u0629 \u0648\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
            heading_en: "Privacy Policy & Data Protection",
            body_ar: "\u0646\u0644\u062A\u0632\u0645 \u0641\u064A PC Zone Store \u0628\u062D\u0645\u0627\u064A\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0639\u0645\u0644\u0627\u0621 \u0627\u0644\u0634\u062E\u0635\u064A\u0629 (\u0627\u0644\u0627\u0633\u0645\u060C \u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641\u060C \u0627\u0644\u0639\u0646\u0648\u0627\u0646\u060C \u0648\u0633\u062C\u0644 \u0627\u0644\u0637\u0644\u0628\u0627\u062A) \u0648\u062A\u064F\u0633\u062A\u062E\u062F\u0645 \u0641\u0642\u0637 \u0644\u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0648\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0648\u062E\u062F\u0645\u0629 \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u0641\u0646\u064A \u0648\u0644\u0627 \u062A\u062A\u0645 \u0645\u0634\u0627\u0631\u0643\u062A\u0647\u0627 \u0645\u0639 \u0623\u064A \u0637\u0631\u0641 \u062B\u0627\u0644\u062B \u063A\u064A\u0631 \u0634\u0631\u0643\u0627\u062A \u0627\u0644\u0634\u062D\u0646 \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u0629.",
            body_en: "PC Zone Store protects all customer information and uses it exclusively for order fulfillment, shipping, warranty, and customer support.",
            bg_color: "#FFFFFF",
            text_color: "#1E293B",
            font_size: "base",
            font_weight: "normal",
            text_align: "start"
          }
        ]
      },
      {
        slug: "return-policy",
        title_ar: "\u0633\u064A\u0627\u0633\u0629 \u0627\u0644\u0627\u0633\u062A\u0631\u062C\u0627\u0639 \u0648\u0627\u0644\u0636\u0645\u0627\u0646",
        title_en: "Return & Warranty Policy",
        sort_order: 4,
        blocks: [
          {
            id: "blk-ret-1",
            type: "richtext",
            heading_ar: "\u0636\u0645\u0627\u0646 \u062D\u0642\u064A\u0642\u064A \u0648\u0627\u0633\u062A\u0628\u062F\u0627\u0644 \u0645\u0631\u0646",
            heading_en: "Warranty & Return Guarantee",
            body_ar: "\u062C\u0645\u064A\u0639 \u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u0628\u0636\u0645\u0627\u0646 \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u060C \u0648\u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0628\u0636\u0645\u0627\u0646 \u0627\u062E\u062A\u0628\u0627\u0631 \u0648\u0627\u0633\u062A\u0628\u062F\u0627\u0644 \u0634\u0627\u0645\u0644 \u0636\u062F \u0639\u064A\u0648\u0628 \u0627\u0644\u0635\u0646\u0627\u0639\u0629 \u0645\u0639 \u062D\u0642 \u0627\u0644\u0641\u062D\u0635 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 \u0648\u0627\u0644\u0627\u0633\u062A\u0631\u062C\u0627\u0639 \u062E\u0644\u0627\u0644 14 \u064A\u0648\u0645\u0627\u064B \u0648\u0641\u0642 \u0634\u0631\u0648\u0637 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629.",
            body_en: "New items carry official warranty; tested import business units include replacement warranty and 14-day return eligibility.",
            bg_color: "#FFFFFF",
            text_color: "#1E293B",
            font_size: "base",
            font_weight: "normal",
            text_align: "start"
          }
        ]
      },
      {
        slug: "terms",
        title_ar: "\u0634\u0631\u0648\u0637 \u0627\u0644\u062E\u062F\u0645\u0629",
        title_en: "Terms of Service",
        sort_order: 5,
        blocks: [
          {
            id: "blk-terms-1",
            type: "richtext",
            heading_ar: "\u0627\u0644\u0634\u0631\u0648\u0637 \u0648\u0627\u0644\u0623\u062D\u0643\u0627\u0645",
            heading_en: "Terms of Service",
            body_ar: "\u062A\u062E\u0636\u0639 \u0643\u0627\u0641\u0629 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0644\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u0648\u0627\u0641\u0631 \u0641\u064A \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u062A\u064F\u0639\u062A\u0645\u062F \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0628\u0627\u0644\u062C\u0646\u064A\u0647 \u0627\u0644\u0645\u0635\u0631\u064A \u0648\u0642\u062A \u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628. \u0641\u064A \u062D\u0627\u0644\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u0639\u0628\u0631 \u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A \u064A\u064F\u0631\u062C\u0649 \u0625\u0631\u0641\u0627\u0642 \u0635\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u0644\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0634\u062D\u0646 \u0627\u0644\u0641\u0648\u0631\u064A.",
            body_en: "All orders are subject to stock verification at confirmation. EGP prices apply at checkout.",
            bg_color: "#FFFFFF",
            text_color: "#1E293B",
            font_size: "base",
            font_weight: "normal",
            text_align: "start"
          }
        ]
      }
    ];
    for (const pg2 of defaultPages) {
      await pool.query(
        `INSERT INTO pages (slug, title_ar, title_en, blocks_json, is_published, show_in_footer, sort_order)
         VALUES ($1,$2,$3,$4,true,true,$5)
         ON CONFLICT (slug) DO NOTHING`,
        [pg2.slug, pg2.title_ar, pg2.title_en, JSON.stringify(pg2.blocks), pg2.sort_order]
      );
    }
  }
  const chatCount = await pool.query("SELECT COUNT(*) AS count FROM chat_rooms");
  if (Number(chatCount.rows[0]?.count ?? 0) === 0) {
    const roomInsert = await pool.query(
      `INSERT INTO chat_rooms (room_code, customer_name, customer_phone, status)
       VALUES ($1, $2, $3, 'open') RETURNING id`,
      ["ROOM-DEMO-1", "\u0623\u062D\u0645\u062F \u0645\u062D\u0645\u0648\u062F", "01012345678"]
    );
    const roomId = roomInsert.rows[0]?.id;
    if (roomId) {
      await pool.query(
        `INSERT INTO chat_messages (room_id, sender_type, sender_name, message_text)
         VALUES ($1, 'customer', '\u0623\u062D\u0645\u062F \u0645\u062D\u0645\u0648\u062F', '\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u064A\u0643\u0645\u060C \u0647\u0644 \u0644\u0627\u0628\u062A\u0648\u0628 Lenovo LOQ \u0645\u062A\u0648\u0641\u0631 \u0645\u0639 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0644\u0644\u0642\u0627\u0647\u0631\u0629\u061F')`,
        [roomId]
      );
      await pool.query(
        `INSERT INTO chat_messages (room_id, sender_type, sender_name, message_text)
         VALUES ($1, 'staff', '\u0641\u0631\u064A\u0642 PC Zone Store', '\u0648\u0639\u0644\u064A\u0643\u0645 \u0627\u0644\u0633\u0644\u0627\u0645! \u0646\u0639\u0645 \u0645\u062A\u0648\u0641\u0631 \u062D\u0627\u0644\u064A\u0627\u064B \u0648\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0644\u0644\u0642\u0627\u0647\u0631\u0629 \u062E\u0644\u0627\u0644 24 \u0633\u0627\u0639\u0629 \u0628\u062F\u0648\u0646 \u0631\u0633\u0648\u0645 \u0634\u062D\u0646 \u0625\u0636\u0627\u0641\u064A\u0629 \u0644\u0644\u0637\u0644\u0628\u0627\u062A \u0641\u0648\u0642 25,000 \u062C\u0646\u064A\u0647.')`,
        [roomId]
      );
    }
  }
  seeded = true;
}

// src/server/auth.ts
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import jwt from "jsonwebtoken";

// src/shared/permissions.ts
var ALL_PERMISSION_KEYS = [
  "manage_products",
  "manage_orders",
  "manage_chat",
  "view_customers",
  "manage_payments",
  "manage_staff",
  "manage_settings"
];
var DEFAULT_STAFF_PERMISSIONS = {
  manage_products: true,
  manage_orders: true,
  manage_chat: true,
  view_customers: true,
  manage_payments: false,
  manage_staff: false,
  manage_settings: false
};
var ADMIN_FULL_PERMISSIONS = {
  manage_products: true,
  manage_orders: true,
  manage_chat: true,
  view_customers: true,
  manage_payments: true,
  manage_staff: true,
  manage_settings: true
};
function normalizePermissions(raw, role = "staff") {
  if (role === "admin") {
    return { ...ADMIN_FULL_PERMISSIONS };
  }
  if (role === "customer") {
    return {
      manage_products: false,
      manage_orders: false,
      manage_chat: false,
      view_customers: false,
      manage_payments: false,
      manage_staff: false,
      manage_settings: false
    };
  }
  let parsed = {};
  if (typeof raw === "string") {
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === "object") parsed = obj;
    } catch {
      parsed = {};
    }
  } else if (raw && typeof raw === "object") {
    parsed = raw;
  }
  const out = { ...DEFAULT_STAFF_PERMISSIONS };
  for (const key of ALL_PERMISSION_KEYS) {
    if (typeof parsed[key] === "boolean") {
      out[key] = parsed[key];
    }
  }
  return out;
}
function hasPermission(user, permission) {
  if (!user || user.is_active === false) return false;
  if (user.role === "admin") return true;
  if (user.role !== "staff") return false;
  const perms = normalizePermissions(user.permissions, "staff");
  return perms[permission] === true;
}
function normalizePhoneKey(phone) {
  return String(phone || "").replace(/[\s\-+]/g, "").replace(/^0020/, "0").replace(/^20/, "0");
}
function aggregateCustomersCrm(users, orders, chatRooms = []) {
  const map = /* @__PURE__ */ new Map();
  const userIdToKey = /* @__PURE__ */ new Map();
  const emailToKey = /* @__PURE__ */ new Map();
  const phoneToKey = /* @__PURE__ */ new Map();
  for (const u of users) {
    const emailNorm = String(u.email || "").trim().toLowerCase();
    const phoneNorm = normalizePhoneKey(u.phone);
    const key = `user:${u.id}`;
    const room = chatRooms.find(
      (r) => r.user_id === u.id || phoneNorm && normalizePhoneKey(r.customer_phone) === phoneNorm
    );
    map.set(key, {
      key,
      userId: u.id,
      isRegistered: true,
      name: u.name,
      phone: u.phone,
      email: u.email,
      defaultAddress: u.default_address || "",
      orderCount: 0,
      totalSpentEgp: 0,
      lastOrderAt: null,
      chatRoomCode: room?.room_code || null,
      orders: []
    });
    userIdToKey.set(u.id, key);
    if (emailNorm) emailToKey.set(emailNorm, key);
    if (phoneNorm) phoneToKey.set(phoneNorm, key);
  }
  for (const o of orders) {
    const emailNorm = String(o.customer_email || "").trim().toLowerCase();
    const phoneNorm = normalizePhoneKey(o.customer_phone);
    let key = (o.user_id ? userIdToKey.get(o.user_id) : void 0) || (emailNorm ? emailToKey.get(emailNorm) : void 0) || (phoneNorm ? phoneToKey.get(phoneNorm) : void 0);
    if (!key) {
      key = emailNorm ? `guest-email:${emailNorm}` : phoneNorm ? `guest-phone:${phoneNorm}` : `order:${o.id}`;
      const room = chatRooms.find((r) => phoneNorm && normalizePhoneKey(r.customer_phone) === phoneNorm);
      map.set(key, {
        key,
        userId: null,
        isRegistered: false,
        name: o.customer_name,
        phone: o.customer_phone,
        email: o.customer_email || "",
        defaultAddress: [o.city, o.address].filter(Boolean).join(" \u2014 "),
        orderCount: 0,
        totalSpentEgp: 0,
        lastOrderAt: null,
        chatRoomCode: room?.room_code || null,
        orders: []
      });
      if (emailNorm) emailToKey.set(emailNorm, key);
      if (phoneNorm) phoneToKey.set(phoneNorm, key);
    }
    const rec = map.get(key);
    rec.orders.push(o);
    rec.orderCount += 1;
    if (String(o.status || "").toLowerCase() !== "cancelled") {
      rec.totalSpentEgp += Number(o.total_egp || 0);
    }
    if (!rec.lastOrderAt || o.created_at && new Date(o.created_at).getTime() > new Date(rec.lastOrderAt).getTime()) {
      rec.lastOrderAt = o.created_at;
    }
    if (!rec.defaultAddress && o.address) {
      rec.defaultAddress = [o.city, o.address].filter(Boolean).join(" \u2014 ");
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const tA = a.lastOrderAt ? new Date(a.lastOrderAt).getTime() : 0;
    const tB = b.lastOrderAt ? new Date(b.lastOrderAt).getTime() : 0;
    if (tB !== tA) return tB - tA;
    return b.totalSpentEgp - a.totalSpentEgp;
  });
}

// src/server/auth.ts
function resolveFallbackSecret() {
  const secretFile = path.join(os.tmpdir(), "pczone_store_dev_jwt_secret");
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, "utf8").trim();
      if (existing.length >= 32) return existing;
    }
    const created = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretFile, created, { mode: 384 });
    return created;
  } catch {
    return crypto.randomBytes(32).toString("hex");
  }
}
var EPHEMERAL_FALLBACK_SECRET = resolveFallbackSecret();
function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  return EPHEMERAL_FALLBACK_SECRET;
}
function signAuthToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}
function verifyAuthToken(token) {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || typeof decoded.userId !== "number") return null;
    return decoded;
  } catch {
    return null;
  }
}
function parseCookieHeader(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}
function setAuthCookie(req, res, token) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https" || (process.env.APP_URL || "").startsWith("https://");
  const parts = [
    `betar_token=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "Max-Age=604800"
  ];
  if (isHttps) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}
function clearAuthCookie(req, res) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https" || (process.env.APP_URL || "").startsWith("https://");
  const parts = ["betar_token=", "Path=/", "HttpOnly", "Max-Age=0"];
  if (isHttps) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}
function isSameOriginMutationSafe(req) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  if (req.headers.authorization?.startsWith("Bearer ")) return true;
  if (req.headers["x-requested-with"] === "XMLHttpRequest") return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "").toString().split(",")[0].trim();
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}
function attachAuthUser(req, _res, next) {
  const authHeader = req.headers.authorization;
  let token;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  } else if (isSameOriginMutationSafe(req)) {
    const cookies = parseCookieHeader(req.headers.cookie);
    token = cookies.betar_token;
  }
  if (token) {
    const payload = verifyAuthToken(token);
    if (payload) {
      req.authUser = payload;
    }
  }
  next();
}
async function loadActiveUser(req, res) {
  if (!req.authUser) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
  try {
    const pool = getPool();
    const result = await pool.query("SELECT id, role, is_active, name, permissions FROM users WHERE id = $1", [req.authUser.userId]);
    if (result.rows.length === 0) {
      res.status(401).json({ error: "Account no longer exists" });
      return null;
    }
    const dbUser = result.rows[0];
    if (dbUser.is_active === false) {
      res.status(403).json({ error: "Account is suspended. Please contact an administrator." });
      return null;
    }
    const normalizedPerms = normalizePermissions(dbUser.permissions, dbUser.role);
    req.authUser.role = dbUser.role;
    req.authUser.name = dbUser.name;
    req.authUser.permissions = normalizedPerms;
    return {
      id: dbUser.id,
      role: dbUser.role,
      is_active: dbUser.is_active,
      name: dbUser.name,
      permissions: normalizedPerms
    };
  } catch (error) {
    console.error("Auth verification error:", error);
    res.status(500).json({ error: "Authentication verification failed" });
    return null;
  }
}
async function requireAuth(req, res, next) {
  const dbUser = await loadActiveUser(req, res);
  if (!dbUser) return;
  next();
}
async function requireStaffOrAdmin(req, res, next) {
  const dbUser = await loadActiveUser(req, res);
  if (!dbUser) return;
  if (dbUser.role !== "admin" && dbUser.role !== "staff") {
    res.status(403).json({ error: "Admin or staff access required" });
    return;
  }
  next();
}
function requirePermission(permission) {
  return async (req, res, next) => {
    const dbUser = await loadActiveUser(req, res);
    if (!dbUser) return;
    if (!hasPermission(dbUser, permission)) {
      res.status(403).json({
        error: `Permission denied: ${permission}`,
        errorAr: "\u0644\u064A\u0633 \u0644\u062F\u064A\u0643 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0644\u0627\u0632\u0645\u0629 \u0644\u062A\u0646\u0641\u064A\u0630 \u0647\u0630\u0627 \u0627\u0644\u0625\u062C\u0631\u0627\u0621."
      });
      return;
    }
    next();
  };
}

// src/shared/catalogLogic.ts
var SHIPPING_RATES_EGP = {
  Cairo: 95,
  Giza: 95,
  Qalyubia: 110,
  Alexandria: 130,
  Dakahlia: 140,
  Sharqia: 140,
  Gharbia: 140,
  Other: 180
};
var FREE_SHIPPING_THRESHOLD_EGP = 25e3;
function sanitizeText(value, maxLength = 500) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, "").replace(/[<>]/g, "").trim().slice(0, maxLength);
}
function isSingleValidImageUrl(url) {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function isValidImageUrl(url) {
  if (!url || typeof url !== "string") return false;
  const parts = url.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every((part) => isSingleValidImageUrl(part));
}
function isValidEgyptianPhone(phone) {
  const cleaned = phone.replace(/[\s-]/g, "");
  return /^(\+20|0020|0)?1[0125][0-9]{8}$/.test(cleaned);
}
function calculateOrderTotals(items, city, couponCode) {
  const subtotalEgp = items.reduce((sum, item) => {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const price = Math.max(0, Math.round(Number(item.unitPriceEgp) || 0));
    return sum + price * qty;
  }, 0);
  const normalizedCoupon = sanitizeText(couponCode, 32).toUpperCase();
  const baseShipping = SHIPPING_RATES_EGP[city] ?? SHIPPING_RATES_EGP.Other;
  const freeShipping = subtotalEgp === 0 || subtotalEgp >= FREE_SHIPPING_THRESHOLD_EGP || normalizedCoupon === "FIRST";
  const shippingEgp = freeShipping ? 0 : baseShipping;
  const discountEgp = normalizedCoupon === "PCZONE5" || normalizedCoupon === "BETAR5" ? Math.round(subtotalEgp * 0.05) : 0;
  const totalEgp = Math.max(0, subtotalEgp - discountEgp + shippingEgp);
  return { subtotalEgp, shippingEgp, discountEgp, totalEgp };
}
function validateCheckoutInput(input) {
  const name = sanitizeText(input.customerName, 120);
  const phone = sanitizeText(input.customerPhone, 30);
  const address = sanitizeText(input.address, 300);
  if (name.length < 2) {
    return {
      valid: false,
      errorEn: "Please enter your full name.",
      errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0627\u0633\u0645 \u0628\u0627\u0644\u0643\u0627\u0645\u0644."
    };
  }
  if (!isValidEgyptianPhone(phone)) {
    return {
      valid: false,
      errorEn: "Please enter a valid Egyptian mobile number (e.g. 01012345678).",
      errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0645\u0648\u0628\u0627\u064A\u0644 \u0645\u0635\u0631\u064A \u0635\u062D\u064A\u062D (\u0645\u062B\u0627\u0644: 01012345678)."
    };
  }
  if (address.length < 6) {
    return {
      valid: false,
      errorEn: "Please enter a complete delivery address.",
      errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0628\u0627\u0644\u062A\u0641\u0635\u064A\u0644."
    };
  }
  const method = sanitizeText(input.paymentMethod, 40).toLowerCase();
  if (!method || method === "mobile_wallet") {
    return {
      valid: false,
      errorEn: "Please select an active payment method (InstaPay, Visa & Mastercard, or Cash on Delivery).",
      errorAr: "\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0637\u0631\u064A\u0642\u0629 \u062F\u0641\u0639 \u0645\u062A\u0627\u062D\u0629 (\u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A\u060C \u0641\u064A\u0632\u0627 \u0648\u0645\u0627\u0633\u062A\u0631\u0643\u0627\u0631\u062F\u060C \u0623\u0648 \u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645)."
    };
  }
  if (method === "instapay") {
    const senderName = sanitizeText(input.paymentSenderName || input.senderPhone, 100);
    if (senderName.length < 2) {
      return {
        valid: false,
        errorEn: "Please enter the sender InstaPay account name or handle.",
        errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645 \u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u064F\u062D\u0648\u0651\u064E\u0644 \u0645\u0646\u0647 \u0641\u064A \u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A."
      };
    }
  } else if (method === "visa_mastercard") {
    const cardHolder = sanitizeText(input.paymentSenderName, 100);
    if (cardHolder.length < 2) {
      return {
        valid: false,
        errorEn: "Please enter the cardholder name for Visa / Mastercard payment.",
        errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645 \u062D\u0627\u0645\u0644 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0644\u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062F\u0641\u0639 \u0639\u0628\u0631 \u0641\u064A\u0632\u0627 / \u0645\u0627\u0633\u062A\u0631\u0643\u0627\u0631\u062F."
      };
    }
    const cardLast4 = sanitizeText(input.cardLast4, 10);
    if (cardLast4 && !/^\d{4}$/.test(cardLast4)) {
      return {
        valid: false,
        errorEn: "Please enter only the last 4 digits of your card.",
        errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0622\u062E\u0631 4 \u0623\u0631\u0642\u0627\u0645 \u0645\u0646 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0641\u0642\u0637."
      };
    }
  } else if (method !== "cod" && input.methodConfig) {
    if (input.methodConfig.requires_sender_name && sanitizeText(input.paymentSenderName, 100).length < 2) {
      return {
        valid: false,
        errorEn: "Please enter the sender / payer name.",
        errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645 \u0627\u0644\u0645\u062D\u0648\u0651\u0644 \u0623\u0648 \u0635\u0627\u062D\u0628 \u0627\u0644\u062F\u0641\u0639."
      };
    }
    if (input.methodConfig.requires_sender_phone && !isValidEgyptianPhone(sanitizeText(input.paymentSenderPhone || input.senderPhone, 30))) {
      return {
        valid: false,
        errorEn: "Please enter a valid sender phone number.",
        errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0645\u062D\u0648\u0651\u0644 \u0635\u062D\u064A\u062D."
      };
    }
    if (input.methodConfig.requires_tx_ref && sanitizeText(input.txReference, 80).length < 2) {
      return {
        valid: false,
        errorEn: "Please enter the payment transaction reference.",
        errorAr: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0645\u0631\u062C\u0639 \u0627\u0644\u0639\u0645\u0644\u064A\u0629."
      };
    }
  } else if (method !== "cod" && !input.methodConfig) {
    return { valid: true };
  }
  return { valid: true };
}

// src/shared/richText.ts
var ALLOWED_TAGS = /* @__PURE__ */ new Set([
  "p",
  "br",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "hr",
  "blockquote",
  "span"
]);
var VOID_TAGS = /* @__PURE__ */ new Set(["br", "hr"]);
var DANGEROUS_WITH_BODY_RE = /<\s*(script|style|iframe|object|embed|svg|form|noscript|template)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
var DANGEROUS_SINGLE_RE = /<\s*\/?\s*(script|style|iframe|object|embed|svg|form|input|textarea|select|button|meta|link|base|noscript|template)[^>]*>/gi;
function decodeHtmlEntities(input) {
  return input.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
}
function stripHtmlTags(input) {
  if (typeof input !== "string") return "";
  const withoutDangerous = input.replace(DANGEROUS_WITH_BODY_RE, " ").replace(DANGEROUS_SINGLE_RE, " ");
  const withBreaks = withoutDangerous.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/\s*(p|div|li|tr|h[1-6]|blockquote)\s*>/gi, "\n").replace(/<\/\s*(td|th)\s*>/gi, " | ").replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(withBreaks).replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
function normalizeTagAlias(tag) {
  if (tag === "b") return "strong";
  if (tag === "i") return "em";
  return tag;
}
function extractSafeAttributes(attrString) {
  if (!attrString) return "";
  const parts = [];
  const dirMatch = attrString.match(/\bdir\s*=\s*(?:"(rtl|ltr)"|'(rtl|ltr)'|(rtl|ltr))/i);
  if (dirMatch) {
    const dirVal = (dirMatch[1] || dirMatch[2] || dirMatch[3] || "").toLowerCase();
    if (dirVal === "rtl" || dirVal === "ltr") {
      parts.push(`dir="${dirVal}"`);
    }
  }
  const colMatch = attrString.match(/\bcolspan\s*=\s*(?:"(\d+)"|'(\d+)'|(\d+))/i);
  if (colMatch) {
    const val = Math.max(1, Math.min(12, Number(colMatch[1] || colMatch[2] || colMatch[3])));
    if (Number.isFinite(val)) parts.push(`colspan="${val}"`);
  }
  const rowMatch = attrString.match(/\browspan\s*=\s*(?:"(\d+)"|'(\d+)'|(\d+))/i);
  if (rowMatch) {
    const val = Math.max(1, Math.min(20, Number(rowMatch[1] || rowMatch[2] || rowMatch[3])));
    if (Number.isFinite(val)) parts.push(`rowspan="${val}"`);
  }
  return parts.length > 0 ? ` ${parts.join(" ")}` : "";
}
function sanitizeRichHtml(input, maxLength = 25e3) {
  if (typeof input !== "string") return "";
  let cleaned = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").replace(/<!DOCTYPE[^>]*>/gi, "").replace(DANGEROUS_WITH_BODY_RE, "").replace(DANGEROUS_SINGLE_RE, "");
  cleaned = cleaned.replace(/<\s*(\/?)\s*([a-zA-Z0-9]+)([^>]*)>/g, (_full, slash, rawTag, attrs) => {
    const lowerTag = String(rawTag || "").toLowerCase();
    if (!ALLOWED_TAGS.has(lowerTag)) {
      return "";
    }
    const tag = normalizeTagAlias(lowerTag);
    if (slash) {
      return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
    }
    if (VOID_TAGS.has(tag)) {
      return `<${tag}>`;
    }
    const safeAttrs = extractSafeAttributes(String(attrs || ""));
    return `<${tag}${safeAttrs}>`;
  });
  cleaned = cleaned.trim();
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
  }
  return cleaned;
}

// src/shared/specSheet.ts
function cleanSpecField(value, maxLength = 400) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}
function sanitizeSpecRows(input, maxRows = 120) {
  let rawArray = [];
  if (Array.isArray(input)) {
    rawArray = input;
  } else if (typeof input === "string" && input.trim()) {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) rawArray = parsed;
    } catch {
      return [];
    }
  } else {
    return [];
  }
  const out = [];
  for (let i = 0; i < rawArray.length && out.length < maxRows; i++) {
    const item = rawArray[i];
    if (!item || typeof item !== "object") continue;
    const rawLabelAr = cleanSpecField(item.label_ar, 180);
    const rawLabelEn = cleanSpecField(item.label_en, 180);
    const rawValueAr = cleanSpecField(item.value_ar, 500);
    const rawValueEn = cleanSpecField(item.value_en, 500);
    const label_en = rawLabelEn || rawLabelAr;
    const label_ar = rawLabelAr || rawLabelEn;
    const value_en = rawValueEn || rawValueAr;
    const value_ar = rawValueAr || rawValueEn;
    if (!label_en && !label_ar && !value_en && !value_ar) continue;
    const id = cleanSpecField(item.id, 64) || `spec-row-${i + 1}`;
    out.push({
      id,
      label_ar,
      label_en,
      value_ar,
      value_en
    });
  }
  return out;
}

// src/server/push.ts
import crypto2 from "node:crypto";
function toBase64Url(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64Url(str) {
  let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  return Buffer.from(b64, "base64");
}
async function getOrCreateVapidKeys() {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv };
  }
  const pool = getPool();
  const rowRes = await pool.query(
    "SELECT vapid_public_key, vapid_private_key FROM site_settings WHERE id = 1"
  );
  const existing = rowRes.rows[0];
  if (existing?.vapid_public_key && existing?.vapid_private_key) {
    return {
      publicKey: existing.vapid_public_key,
      privateKey: existing.vapid_private_key
    };
  }
  const ecdh = crypto2.createECDH("prime256v1");
  ecdh.generateKeys();
  const publicKey = toBase64Url(ecdh.getPublicKey());
  const keyObj = crypto2.createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      d: toBase64Url(ecdh.getPrivateKey()),
      x: toBase64Url(ecdh.getPublicKey().subarray(1, 33)),
      y: toBase64Url(ecdh.getPublicKey().subarray(33, 65))
    },
    format: "jwk"
  });
  const privateKey = keyObj.export({ type: "pkcs8", format: "pem" }).toString();
  await pool.query(
    `INSERT INTO site_settings (id, config_json, vapid_public_key, vapid_private_key)
     VALUES (1, '{}', $1, $2)
     ON CONFLICT (id) DO UPDATE
     SET vapid_public_key = EXCLUDED.vapid_public_key,
         vapid_private_key = EXCLUDED.vapid_private_key`,
    [publicKey, privateKey]
  );
  return { publicKey, privateKey };
}
function createVapidAuthHeader(endpoint, subject, publicKey, privateKeyPem) {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const exp = Math.floor(Date.now() / 1e3) + 12 * 60 * 60;
  const headerB64 = toBase64Url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payloadB64 = toBase64Url(Buffer.from(JSON.stringify({ aud: audience, exp, sub: subject })));
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = crypto2.sign("sha256", Buffer.from(signingInput), {
    key: privateKeyPem,
    dsaEncoding: "ieee-p1363"
  });
  const jwt2 = `${signingInput}.${toBase64Url(signature)}`;
  return `vapid t=${jwt2}, k=${publicKey}`;
}
function encryptRfc8291Payload(plaintext, subscriberP256dh, subscriberAuth) {
  const uaPublic = fromBase64Url(subscriberP256dh);
  const authSecret = fromBase64Url(subscriberAuth);
  const salt = crypto2.randomBytes(16);
  const asEcdh = crypto2.createECDH("prime256v1");
  asEcdh.generateKeys();
  const asPublic = asEcdh.getPublicKey();
  const sharedSecret = asEcdh.computeSecret(uaPublic);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto2.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32));
  const cekInfo = Buffer.from("Content-Encoding: aes128gcm\0");
  const cek = Buffer.from(crypto2.hkdfSync("sha256", ikm, salt, cekInfo, 16));
  const nonceInfo = Buffer.from("Content-Encoding: nonce\0");
  const nonce = Buffer.from(crypto2.hkdfSync("sha256", ikm, salt, nonceInfo, 12));
  const paddedPlaintext = Buffer.concat([plaintext, Buffer.from([2])]);
  const cipher = crypto2.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(paddedPlaintext), cipher.final(), cipher.getAuthTag()]);
  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const header = Buffer.concat([salt, rsBuf, Buffer.from([asPublic.length]), asPublic]);
  return Buffer.concat([header, encrypted]);
}
async function createAndDispatchNotification(input) {
  try {
    const pool = getPool();
    const inserted = await pool.query(
      `INSERT INTO notifications (
        target_role, target_user_id, target_room_code, event_type,
        title_ar, title_en, body_ar, body_en, link_url
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id`,
      [
        input.targetRole,
        input.targetUserId ?? null,
        input.targetRoomCode || "",
        input.eventType,
        input.titleAr,
        input.titleEn,
        input.bodyAr,
        input.bodyEn,
        input.linkUrl || "/"
      ]
    );
    const notifId = inserted.rows[0]?.id ?? null;
    const subRows = input.targetRole === "admin_staff" ? await pool.query(
      "SELECT * FROM push_subscriptions WHERE role IN ('admin', 'staff')"
    ) : await pool.query(
      `SELECT * FROM push_subscriptions
             WHERE role = 'customer'
               AND (($1::integer IS NOT NULL AND user_id = $1) OR ($2 <> '' AND chat_room_code = $2))`,
      [input.targetUserId ?? null, input.targetRoomCode || ""]
    );
    if (subRows.rows.length > 0) {
      const { publicKey, privateKey } = await getOrCreateVapidKeys();
      const subject = process.env.VAPID_SUBJECT || "mailto:support@pczonestore.com";
      const payload = Buffer.from(
        JSON.stringify({
          title: input.titleAr,
          body: input.bodyAr,
          url: input.linkUrl || (input.targetRole === "admin_staff" ? "/admin" : "/account"),
          tag: `pczone-${input.eventType}-${notifId || Date.now()}`
        })
      );
      await Promise.allSettled(
        subRows.rows.map(async (sub) => {
          if (!sub.endpoint || !sub.p256dh || !sub.auth) return;
          try {
            const encrypted = encryptRfc8291Payload(payload, sub.p256dh, sub.auth);
            const authHeader = createVapidAuthHeader(sub.endpoint, subject, publicKey, privateKey);
            const resp = await fetch(sub.endpoint, {
              method: "POST",
              headers: {
                Authorization: authHeader,
                TTL: "3600",
                "Content-Encoding": "aes128gcm",
                "Content-Type": "application/octet-stream",
                "Content-Length": String(encrypted.length)
              },
              body: new Uint8Array(encrypted)
            });
            if (resp.status === 404 || resp.status === 410) {
              await pool.query("DELETE FROM push_subscriptions WHERE id = $1", [sub.id]);
            }
          } catch {
          }
        })
      );
    }
    return notifId;
  } catch (err) {
    console.error("Notification dispatch failed:", err);
    return null;
  }
}

// src/server/routes.ts
function mapProductRow(row) {
  if (!row || typeof row !== "object") return row;
  return {
    ...row,
    spec_rows: sanitizeSpecRows(row.spec_rows)
  };
}
var VALID_TIERS = /* @__PURE__ */ new Set(["Entry", "Mid-Range", "High-End", "Flagship"]);
function clampBenchScore(val) {
  if (val === void 0 || val === null || val === "") return null;
  const num = Math.round(Number(val));
  if (!Number.isFinite(num)) return null;
  return Math.max(10, Math.min(99, num));
}
var VALID_CATEGORIES = /* @__PURE__ */ new Set([
  "laptops",
  "desktops",
  "workstations",
  "all_in_one",
  "monitors",
  "cpus",
  "vga",
  "hardware",
  "accessories"
]);
var VALID_ORDER_STATUSES = /* @__PURE__ */ new Set([
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled"
]);
function requireAnyPermission(...permissions) {
  return async (req, res, next) => {
    if (!req.authUser) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      const pool = getPool();
      const result = await pool.query("SELECT role, is_active, permissions FROM users WHERE id = $1", [req.authUser.userId]);
      const user = result.rows[0];
      if (!user) {
        res.status(401).json({ error: "User account no longer exists." });
        return;
      }
      if (user.is_active === false) {
        res.status(403).json({ error: "Account is suspended or disabled." });
        return;
      }
      const allowed = permissions.some((p) => hasPermission(user, p));
      if (!allowed) {
        res.status(403).json({ error: "Insufficient permissions for this action." });
        return;
      }
      req.authUser.role = user.role;
      req.authUser.permissions = normalizePermissions(user.permissions, user.role);
      next();
    } catch {
      res.status(500).json({ error: "Authorization check failed" });
    }
  };
}
function sanitizeHexColor(raw, fallback) {
  const s = sanitizeText(raw, 24);
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
}
function parseJsonSafe(raw, fallback) {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  if (raw && typeof raw === "object") return raw;
  return fallback;
}
function sanitizeSiteSettingsInput(raw, base) {
  if (!raw || typeof raw !== "object") return base;
  const navItems = Array.isArray(raw.nav_items) ? raw.nav_items.map((item, idx) => ({
    id: sanitizeText(item?.id, 60) || `nav-${idx + 1}`,
    type: ["pc_builder", "category", "page", "all_products"].includes(item?.type) ? item.type : "category",
    target: sanitizeText(item?.target, 80) || "all",
    label_ar: sanitizeText(item?.label_ar, 80) || sanitizeText(item?.label_en, 80) || "\u0631\u0627\u0628\u0637",
    label_en: sanitizeText(item?.label_en, 80) || sanitizeText(item?.label_ar, 80) || "Link",
    visible: item?.visible !== false,
    sort_order: Number.isFinite(Number(item?.sort_order)) ? Number(item.sort_order) : idx + 1
  })).sort((a, b) => a.sort_order - b.sort_order) : base.nav_items;
  const homeSections = Array.isArray(raw.home_sections) ? raw.home_sections.map((sec, idx) => ({
    id: sanitizeText(sec?.id, 60) || `sec-${idx + 1}`,
    kind: sanitizeText(sec?.kind, 40) || "category_showcase",
    title_ar: sanitizeText(sec?.title_ar, 120) || "\u0642\u0633\u0645 \u0627\u0644\u0645\u062A\u062C\u0631",
    title_en: sanitizeText(sec?.title_en, 120) || "Store Section",
    subtitle_ar: sanitizeText(sec?.subtitle_ar, 240) || "",
    subtitle_en: sanitizeText(sec?.subtitle_en, 240) || "",
    category_slug: sanitizeText(sec?.category_slug, 60) || "",
    layout_style: ["carousel", "curved_slider", "style_3_banner", "grid"].includes(sec?.layout_style) ? sec.layout_style : "carousel",
    banner_image_url: sanitizeText(sec?.banner_image_url, 1e3),
    visible: sec?.visible !== false,
    sort_order: Number.isFinite(Number(sec?.sort_order)) ? Number(sec.sort_order) : idx + 1
  })).sort((a, b) => a.sort_order - b.sort_order) : base.home_sections;
  const validActivities = /* @__PURE__ */ new Set([
    "full_pc_store",
    "laptops_only",
    "pc_builds_only",
    "import_monitors",
    "import_desktops"
  ]);
  const imgOrKeep = (val, fallback) => {
    if (val === void 0) return fallback;
    const s = sanitizeText(val, 1e3);
    if (s === "") return "";
    return isValidImageUrl(s) ? s : fallback;
  };
  return {
    store_name_ar: sanitizeText(raw.store_name_ar, 100) || base.store_name_ar,
    store_name_en: sanitizeText(raw.store_name_en, 100) || base.store_name_en,
    tagline_ar: raw.tagline_ar !== void 0 ? sanitizeText(raw.tagline_ar, 220) : base.tagline_ar,
    tagline_en: raw.tagline_en !== void 0 ? sanitizeText(raw.tagline_en, 220) : base.tagline_en,
    primary_color: sanitizeHexColor(raw.primary_color, base.primary_color),
    accent_color: sanitizeHexColor(raw.accent_color, base.accent_color),
    secondary_color: sanitizeHexColor(raw.secondary_color, base.secondary_color),
    logo_desktop_light: imgOrKeep(raw.logo_desktop_light, base.logo_desktop_light),
    logo_desktop_dark: imgOrKeep(raw.logo_desktop_dark, base.logo_desktop_dark),
    logo_mobile_light: imgOrKeep(raw.logo_mobile_light, base.logo_mobile_light),
    logo_mobile_dark: imgOrKeep(raw.logo_mobile_dark, base.logo_mobile_dark),
    seo_title_ar: raw.seo_title_ar !== void 0 ? sanitizeText(raw.seo_title_ar, 160) : base.seo_title_ar,
    seo_title_en: raw.seo_title_en !== void 0 ? sanitizeText(raw.seo_title_en, 160) : base.seo_title_en,
    seo_description_ar: raw.seo_description_ar !== void 0 ? sanitizeText(raw.seo_description_ar, 320) : base.seo_description_ar,
    seo_description_en: raw.seo_description_en !== void 0 ? sanitizeText(raw.seo_description_en, 320) : base.seo_description_en,
    seo_keywords: raw.seo_keywords !== void 0 ? sanitizeText(raw.seo_keywords, 320) : base.seo_keywords,
    contact_phone: raw.contact_phone !== void 0 ? sanitizeText(raw.contact_phone, 40) : base.contact_phone,
    contact_email: raw.contact_email !== void 0 ? sanitizeText(raw.contact_email, 160) : base.contact_email,
    contact_address_ar: raw.contact_address_ar !== void 0 ? sanitizeText(raw.contact_address_ar, 200) : base.contact_address_ar,
    contact_address_en: raw.contact_address_en !== void 0 ? sanitizeText(raw.contact_address_en, 200) : base.contact_address_en,
    whatsapp_number: raw.whatsapp_number !== void 0 ? sanitizeText(raw.whatsapp_number, 30) : base.whatsapp_number,
    facebook_url: raw.facebook_url !== void 0 ? sanitizeText(raw.facebook_url, 300) : base.facebook_url,
    telegram_url: raw.telegram_url !== void 0 ? sanitizeText(raw.telegram_url, 300) : base.telegram_url,
    youtube_url: raw.youtube_url !== void 0 ? sanitizeText(raw.youtube_url, 300) : base.youtube_url,
    instagram_url: raw.instagram_url !== void 0 ? sanitizeText(raw.instagram_url, 300) : base.instagram_url,
    store_activity: validActivities.has(raw.store_activity) ? raw.store_activity : base.store_activity,
    pc_builder_enabled: typeof raw.pc_builder_enabled === "boolean" ? raw.pc_builder_enabled : base.pc_builder_enabled,
    nav_items: navItems,
    home_sections: homeSections
  };
}
function sanitizePageBlocks(rawBlocks) {
  if (!Array.isArray(rawBlocks)) return [];
  const validTypes = /* @__PURE__ */ new Set(["hero", "richtext", "image_text", "pricing_grid", "cta_banner"]);
  const validSizes = /* @__PURE__ */ new Set(["sm", "base", "lg", "xl", "2xl"]);
  const validWeights = /* @__PURE__ */ new Set(["normal", "semibold", "bold", "extrabold"]);
  return rawBlocks.slice(0, 30).map((b, idx) => ({
    id: sanitizeText(b?.id, 60) || `blk-${Date.now()}-${idx + 1}`,
    type: validTypes.has(b?.type) ? b.type : "richtext",
    heading_ar: sanitizeText(b?.heading_ar, 240),
    heading_en: sanitizeText(b?.heading_en, 240),
    body_ar: sanitizeText(b?.body_ar, 4e3),
    body_en: sanitizeText(b?.body_en, 4e3),
    image_url: sanitizeText(b?.image_url, 1e3),
    cta_label_ar: sanitizeText(b?.cta_label_ar, 80),
    cta_label_en: sanitizeText(b?.cta_label_en, 80),
    cta_link: sanitizeText(b?.cta_link, 300),
    bg_color: sanitizeHexColor(b?.bg_color, "#ffffff"),
    text_color: sanitizeHexColor(b?.text_color, "#0f172a"),
    font_size: validSizes.has(b?.font_size) ? b.font_size : "base",
    font_weight: validWeights.has(b?.font_weight) ? b.font_weight : "normal",
    text_align: b?.text_align === "center" ? "center" : "start",
    pricing_items: Array.isArray(b?.pricing_items) ? b.pricing_items.slice(0, 12).map((p, pIdx) => ({
      id: sanitizeText(p?.id, 50) || `price-${idx}-${pIdx}`,
      title_ar: sanitizeText(p?.title_ar, 120),
      title_en: sanitizeText(p?.title_en, 120),
      price_text: sanitizeText(p?.price_text, 60),
      features_ar: sanitizeText(p?.features_ar, 1e3),
      features_en: sanitizeText(p?.features_en, 1e3),
      cta_label_ar: sanitizeText(p?.cta_label_ar, 60) || "\u0627\u0637\u0644\u0628 \u0627\u0644\u0622\u0646",
      cta_label_en: sanitizeText(p?.cta_label_en, 60) || "Order Now",
      cta_link: sanitizeText(p?.cta_link, 200) || "/",
      highlight_color: sanitizeHexColor(p?.highlight_color, "#1CA3EC")
    })) : []
  }));
}
async function isCategoryAllowed(pool, categorySlug) {
  const clean = categorySlug.trim().toLowerCase();
  if (!clean) return false;
  if (VALID_CATEGORIES.has(clean)) return true;
  const res = await pool.query(
    "SELECT id FROM categories WHERE slug = $1 OR filter_category = $1 LIMIT 1",
    [clean]
  );
  return res.rows.length > 0;
}
async function persistGlobalProductOrder(pool, orderedRows) {
  for (let idx = 0; idx < orderedRows.length; idx++) {
    const targetSort = (idx + 1) * 10;
    if (Number(orderedRows[idx].sort_order) !== targetSort) {
      await pool.query("UPDATE products SET sort_order = $1 WHERE id = $2", [
        targetSort,
        orderedRows[idx].id
      ]);
    }
  }
}
async function applyCategoryProductPlacement(pool, productId, category, placement = "end", afterProductId) {
  const allRes = await pool.query(
    "SELECT id, category, sort_order FROM products ORDER BY sort_order ASC, id ASC"
  );
  const allRows = allRes.rows.map((r) => ({
    id: Number(r.id),
    category: String(r.category || "").trim().toLowerCase(),
    sort_order: Number(r.sort_order || 0)
  }));
  const normCat = category.trim().toLowerCase();
  const withoutTarget = allRows.filter((r) => r.id !== productId);
  const catIds = withoutTarget.filter((r) => r.category === normCat).map((r) => r.id);
  const nextCatIds = computePlacedProductOrder(catIds, productId, placement, afterProductId ?? void 0);
  const catPositions = [];
  for (let i = 0; i < withoutTarget.length; i++) {
    if (withoutTarget[i].category === normCat) {
      catPositions.push(i);
    }
  }
  let nextGlobalIds;
  if (placement === "end") {
    if (catPositions.length > 0) {
      const lastCatIdx = catPositions[catPositions.length - 1];
      const base = withoutTarget.map((r) => r.id);
      base.splice(lastCatIdx + 1, 0, productId);
      nextGlobalIds = base;
    } else {
      nextGlobalIds = [...withoutTarget.map((r) => r.id), productId];
    }
  } else if (placement === "start") {
    if (catPositions.length > 0) {
      const firstCatIdx = catPositions[0];
      const base = withoutTarget.map((r) => r.id);
      base.splice(firstCatIdx, 0, productId);
      nextGlobalIds = base;
    } else {
      nextGlobalIds = [productId, ...withoutTarget.map((r) => r.id)];
    }
  } else {
    const anchorTargetId = afterProductId && afterProductId !== productId && nextCatIds.includes(afterProductId) ? afterProductId : null;
    const anchorGlobalIdx = anchorTargetId ? withoutTarget.findIndex((r) => r.id === anchorTargetId) : -1;
    if (anchorGlobalIdx >= 0) {
      const base = withoutTarget.map((r) => r.id);
      base.splice(anchorGlobalIdx + 1, 0, productId);
      nextGlobalIds = base;
    } else if (catPositions.length > 0) {
      const lastCatIdx = catPositions[catPositions.length - 1];
      const base = withoutTarget.map((r) => r.id);
      base.splice(lastCatIdx + 1, 0, productId);
      nextGlobalIds = base;
    } else {
      nextGlobalIds = [...withoutTarget.map((r) => r.id), productId];
    }
  }
  const sortMap = new Map(allRows.map((r) => [r.id, r.sort_order]));
  const finalOrdered = nextGlobalIds.map((id) => ({
    id,
    sort_order: sortMap.get(id) ?? 0
  }));
  await persistGlobalProductOrder(pool, finalOrdered);
}
function createApiRouter() {
  const router = express.Router();
  router.use(async (_req, res, next) => {
    try {
      await ensureInitialized();
      await seedDatabase();
      next();
    } catch (error) {
      console.error("Database initialization error:", error);
      res.status(500).json({ error: "Database initialization failed" });
    }
  });
  router.use(attachAuthUser);
  router.get("/health", async (_req, res) => {
    try {
      const pool = getPool();
      await pool.query("SELECT 1");
      res.json({ ok: true, status: "healthy" });
    } catch (error) {
      console.error("Health check failed:", error);
      res.status(500).json({ ok: false, error: "Database unavailable" });
    }
  });
  router.get("/payment-config", async (_req, res) => {
    try {
      const pool = getPool();
      const instapayRes = await pool.query(
        "SELECT account_value FROM payment_methods WHERE LOWER(code) = 'instapay' AND is_active = true LIMIT 1"
      );
      const dbHandle = instapayRes.rows[0]?.account_value?.trim();
      res.json({
        instapayHandle: dbHandle || process.env.INSTAPAY_HANDLE || "pczonestore@instapay"
      });
    } catch {
      res.json({
        instapayHandle: process.env.INSTAPAY_HANDLE || "pczonestore@instapay"
      });
    }
  });
  router.get("/payment-methods", async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        `SELECT * FROM payment_methods
         WHERE is_active = true AND LOWER(code) <> 'mobile_wallet'
         ORDER BY sort_order ASC, id ASC`
      );
      res.json({ paymentMethods: result.rows });
    } catch (error) {
      console.error("List active payment methods failed:", error);
      res.status(500).json({ error: "Failed to load payment methods" });
    }
  });
  router.get("/admin/payment-methods", requirePermission("manage_payments"), async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        `SELECT * FROM payment_methods
         WHERE LOWER(code) <> 'mobile_wallet'
         ORDER BY sort_order ASC, id ASC`
      );
      res.json({ paymentMethods: result.rows });
    } catch (error) {
      console.error("List admin payment methods failed:", error);
      res.status(500).json({ error: "Failed to load payment methods" });
    }
  });
  router.post("/admin/payment-methods", requirePermission("manage_payments"), async (req, res) => {
    try {
      const rawCode = sanitizeText(req.body?.code, 40).toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
      const name_en = sanitizeText(req.body?.name_en, 120);
      const name_ar = sanitizeText(req.body?.name_ar, 120) || name_en;
      const description_en = sanitizeText(req.body?.description_en, 240);
      const description_ar = sanitizeText(req.body?.description_ar, 240) || description_en;
      const instructions_en = sanitizeText(req.body?.instructions_en, 600);
      const instructions_ar = sanitizeText(req.body?.instructions_ar, 600) || instructions_en;
      const account_label_en = sanitizeText(req.body?.account_label_en, 120);
      const account_label_ar = sanitizeText(req.body?.account_label_ar, 120) || account_label_en;
      const account_value = sanitizeText(req.body?.account_value, 200);
      const rawIcon = sanitizeText(req.body?.icon_type, 20);
      const icon_type = ["instapay", "card", "cod", "custom"].includes(rawIcon) ? rawIcon : "custom";
      const requires_sender_name = Boolean(req.body?.requires_sender_name);
      const requires_sender_phone = Boolean(req.body?.requires_sender_phone);
      const requires_tx_ref = Boolean(req.body?.requires_tx_ref);
      const requires_screenshot = Boolean(req.body?.requires_screenshot);
      const is_active = req.body?.is_active !== false;
      const sort_order = Math.max(0, Math.min(999, Math.round(Number(req.body?.sort_order ?? 10))));
      if (!rawCode || rawCode === "mobile_wallet") {
        res.status(400).json({ error: "Valid unique payment method code is required." });
        return;
      }
      if (!name_en) {
        res.status(400).json({ error: "Payment method name is required." });
        return;
      }
      const pool = getPool();
      const existing = await pool.query(
        "SELECT id FROM payment_methods WHERE LOWER(code) = $1",
        [rawCode]
      );
      if (existing.rows.length > 0) {
        res.status(409).json({ error: "A payment method with this code already exists." });
        return;
      }
      const inserted = await pool.query(
        `INSERT INTO payment_methods (
          code, name_en, name_ar, description_en, description_ar,
          instructions_en, instructions_ar, account_label_en, account_label_ar,
          account_value, icon_type, requires_sender_name, requires_sender_phone,
          requires_tx_ref, requires_screenshot, is_active, sort_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        RETURNING *`,
        [
          rawCode,
          name_en,
          name_ar,
          description_en,
          description_ar,
          instructions_en,
          instructions_ar,
          account_label_en,
          account_label_ar,
          account_value,
          icon_type,
          requires_sender_name,
          requires_sender_phone,
          requires_tx_ref,
          requires_screenshot,
          is_active,
          sort_order
        ]
      );
      res.status(201).json({ paymentMethod: inserted.rows[0] });
    } catch (error) {
      console.error("Create payment method failed:", error);
      res.status(500).json({ error: "Failed to create payment method" });
    }
  });
  const updatePaymentMethodHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid payment method ID" });
        return;
      }
      const pool = getPool();
      const existingRes = await pool.query(
        "SELECT * FROM payment_methods WHERE id = $1",
        [id]
      );
      if (existingRes.rows.length === 0) {
        res.status(404).json({ error: "Payment method not found" });
        return;
      }
      const cur = existingRes.rows[0];
      const name_en = req.body?.name_en !== void 0 ? sanitizeText(req.body.name_en, 120) || cur.name_en : cur.name_en;
      const name_ar = req.body?.name_ar !== void 0 ? sanitizeText(req.body.name_ar, 120) || cur.name_ar : cur.name_ar;
      const description_en = req.body?.description_en !== void 0 ? sanitizeText(req.body.description_en, 240) : cur.description_en;
      const description_ar = req.body?.description_ar !== void 0 ? sanitizeText(req.body.description_ar, 240) : cur.description_ar;
      const instructions_en = req.body?.instructions_en !== void 0 ? sanitizeText(req.body.instructions_en, 600) : cur.instructions_en;
      const instructions_ar = req.body?.instructions_ar !== void 0 ? sanitizeText(req.body.instructions_ar, 600) : cur.instructions_ar;
      const account_label_en = req.body?.account_label_en !== void 0 ? sanitizeText(req.body.account_label_en, 120) : cur.account_label_en;
      const account_label_ar = req.body?.account_label_ar !== void 0 ? sanitizeText(req.body.account_label_ar, 120) : cur.account_label_ar;
      const account_value = req.body?.account_value !== void 0 ? sanitizeText(req.body.account_value, 200) : cur.account_value;
      const rawIcon = req.body?.icon_type !== void 0 ? sanitizeText(req.body.icon_type, 20) : cur.icon_type;
      const icon_type = ["instapay", "card", "cod", "custom"].includes(rawIcon) ? rawIcon : cur.icon_type;
      const requires_sender_name = typeof req.body?.requires_sender_name === "boolean" ? req.body.requires_sender_name : cur.requires_sender_name;
      const requires_sender_phone = typeof req.body?.requires_sender_phone === "boolean" ? req.body.requires_sender_phone : cur.requires_sender_phone;
      const requires_tx_ref = typeof req.body?.requires_tx_ref === "boolean" ? req.body.requires_tx_ref : cur.requires_tx_ref;
      const requires_screenshot = typeof req.body?.requires_screenshot === "boolean" ? req.body.requires_screenshot : cur.requires_screenshot;
      const is_active = typeof req.body?.is_active === "boolean" ? req.body.is_active : cur.is_active;
      const sort_order = req.body?.sort_order !== void 0 ? Math.max(0, Math.min(999, Math.round(Number(req.body.sort_order) || 0))) : cur.sort_order;
      const updated = await pool.query(
        `UPDATE payment_methods
         SET name_en = $1, name_ar = $2, description_en = $3, description_ar = $4,
             instructions_en = $5, instructions_ar = $6, account_label_en = $7, account_label_ar = $8,
             account_value = $9, icon_type = $10, requires_sender_name = $11, requires_sender_phone = $12,
             requires_tx_ref = $13, requires_screenshot = $14, is_active = $15, sort_order = $16
         WHERE id = $17
         RETURNING *`,
        [
          name_en,
          name_ar,
          description_en,
          description_ar,
          instructions_en,
          instructions_ar,
          account_label_en,
          account_label_ar,
          account_value,
          icon_type,
          requires_sender_name,
          requires_sender_phone,
          requires_tx_ref,
          requires_screenshot,
          is_active,
          sort_order,
          id
        ]
      );
      res.json({ paymentMethod: updated.rows[0] });
    } catch (error) {
      console.error("Update payment method failed:", error);
      res.status(500).json({ error: "Failed to update payment method" });
    }
  };
  router.patch("/admin/payment-methods/:id", requirePermission("manage_payments"), updatePaymentMethodHandler);
  router.put("/admin/payment-methods/:id", requirePermission("manage_payments"), updatePaymentMethodHandler);
  router.delete("/admin/payment-methods/:id", requirePermission("manage_payments"), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid payment method ID" });
        return;
      }
      const pool = getPool();
      const target = await pool.query(
        "SELECT id, code FROM payment_methods WHERE id = $1",
        [id]
      );
      if (target.rows.length === 0) {
        res.status(404).json({ error: "Payment method not found" });
        return;
      }
      if (target.rows[0].code.toLowerCase() === "cod") {
        res.status(403).json({ error: "Cash on Delivery cannot be deleted (you can toggle it inactive instead)." });
        return;
      }
      await pool.query("DELETE FROM payment_methods WHERE id = $1", [id]);
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error("Delete payment method failed:", error);
      res.status(500).json({ error: "Failed to delete payment method" });
    }
  });
  router.get("/admin/payments", requirePermission("manage_payments"), async (_req, res) => {
    try {
      const pool = getPool();
      const [ordersRes, methodsRes] = await Promise.all([
        pool.query(
          `SELECT id, order_code, user_id, customer_name, customer_phone, customer_email,
                  city, address, notes, payment_method, wallet_provider, sender_phone,
                  tx_reference, payment_sender_name, payment_sender_phone, payment_screenshot_url,
                  subtotal_egp, shipping_egp, total_egp, status, created_at
           FROM orders
           ORDER BY created_at DESC, id DESC`
        ),
        pool.query(
          `SELECT * FROM payment_methods
           WHERE LOWER(code) <> 'mobile_wallet'
           ORDER BY sort_order ASC, id ASC`
        )
      ]);
      const payments = ordersRes.rows || [];
      const prepaidOrders = payments.filter((o) => String(o.payment_method || "").toLowerCase() !== "cod");
      const codOrders = payments.filter((o) => String(o.payment_method || "").toLowerCase() === "cod");
      const pendingReviewCount = prepaidOrders.filter(
        (o) => String(o.status || "").toLowerCase() === "pending"
      ).length;
      const completedAmountEgp = payments.filter((o) => String(o.status || "").toLowerCase() !== "cancelled").reduce((sum, o) => sum + Number(o.total_egp || 0), 0);
      res.json({
        ok: true,
        payments,
        paymentMethods: methodsRes.rows || [],
        summary: {
          totalOrdersCount: payments.length,
          prepaidCount: prepaidOrders.length,
          codCount: codOrders.length,
          pendingReviewCount,
          completedAmountEgp
        }
      });
    } catch (error) {
      console.error("Admin payments load failed:", error);
      res.status(500).json({ error: "Failed to load payment records" });
    }
  });
  router.patch("/admin/payments/:orderId/status", requirePermission("manage_payments"), async (req, res) => {
    try {
      const orderId = Number(req.params.orderId);
      const status = sanitizeText(req.body?.status, 30);
      if (!Number.isInteger(orderId) || orderId <= 0 || !VALID_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: "Valid order ID and payment review status are required." });
        return;
      }
      const pool = getPool();
      const updated = await pool.query("UPDATE orders SET status = $1 WHERE id = $2 RETURNING *", [status, orderId]);
      if (updated.rows.length === 0) {
        res.status(404).json({ error: "Order payment record not found" });
        return;
      }
      const updatedOrder = updated.rows[0];
      void createAndDispatchNotification({
        targetRole: "customer",
        targetUserId: updatedOrder.user_id ?? null,
        eventType: "order_status",
        titleAr: `\u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u062F\u0641\u0639 \u0644\u0644\u0637\u0644\u0628 ${updatedOrder.order_code}`,
        titleEn: `Payment status updated for ${updatedOrder.order_code}`,
        bodyAr: status === "confirmed" ? "\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639 \u0648\u062C\u0627\u0631\u064A \u062A\u062C\u0647\u064A\u0632 \u0637\u0644\u0628\u0643" : status === "cancelled" ? "\u062A\u0645 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0637\u0644\u0628 \u0648\u0645\u0631\u0627\u062C\u0639\u0629 \u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062F\u0641\u0639" : `\u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u062D\u0627\u0644\u064A\u0629: ${status}`,
        bodyEn: `Your order payment/order status is now: ${status}`,
        linkUrl: "/account"
      });
      res.json({ ok: true, order: updatedOrder });
    } catch (error) {
      console.error("Update payment order status failed:", error);
      res.status(500).json({ error: "Failed to update payment order status" });
    }
  });
  router.post("/auth/register", async (req, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      const phone = sanitizeText(req.body?.phone, 30);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const defaultAddress = sanitizeText(req.body?.defaultAddress, 300);
      if (name.length < 2) {
        res.status(400).json({ error: "Name must be at least 2 characters." });
        return;
      }
      if (!isValidEgyptianPhone(phone)) {
        res.status(400).json({ error: "Please provide a valid Egyptian phone number." });
        return;
      }
      if (!email || !email.includes("@") || email.length < 5) {
        res.status(400).json({ error: "Please provide a valid email address." });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: "Password must be at least 6 characters." });
        return;
      }
      const pool = getPool();
      const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
      if (existing.rows.length > 0) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }
      const guestRoomCode = sanitizeText(req.body?.guestRoomCode, 64);
      const passwordHash = await bcrypt2.hash(password, 10);
      const inserted = await pool.query(
        `INSERT INTO users (name, phone, email, password_hash, role, is_active, default_address)
         VALUES ($1, $2, $3, $4, 'customer', true, $5)
         RETURNING id, name, phone, email, role, is_active, default_address`,
        [name, phone, email, passwordHash, defaultAddress]
      );
      const userRow = inserted.rows[0];
      const user = {
        ...userRow,
        permissions: normalizePermissions({}, userRow.role)
      };
      if (guestRoomCode) {
        await pool.query(
          `UPDATE chat_rooms
           SET user_id = $1, customer_name = $2, customer_phone = $3
           WHERE room_code = $4 AND user_id IS NULL`,
          [user.id, user.name, user.phone, guestRoomCode]
        );
      }
      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        permissions: user.permissions
      });
      setAuthCookie(req, res, token);
      res.status(201).json({ token, user });
    } catch (error) {
      console.error("Register failed:", error);
      res.status(500).json({ error: "Registration failed" });
    }
  });
  router.post("/auth/login", async (req, res) => {
    try {
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const guestRoomCode = sanitizeText(req.body?.guestRoomCode, 64);
      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }
      const pool = getPool();
      const result = await pool.query(
        "SELECT id, name, phone, email, password_hash, role, is_active, default_address, permissions FROM users WHERE email = $1",
        [email]
      );
      if (result.rows.length === 0) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }
      const userRow = result.rows[0];
      const match = await bcrypt2.compare(password, userRow.password_hash);
      if (!match) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }
      if (userRow.is_active === false) {
        clearAuthCookie(req, res);
        res.status(403).json({
          error: "This account is suspended. Please contact the store administrator."
        });
        return;
      }
      if (guestRoomCode && userRow.role === "customer") {
        const existingUserRoom = await pool.query(
          "SELECT id FROM chat_rooms WHERE user_id = $1 LIMIT 1",
          [userRow.id]
        );
        if (existingUserRoom.rows.length === 0) {
          await pool.query(
            `UPDATE chat_rooms
             SET user_id = $1, customer_name = $2, customer_phone = $3
             WHERE room_code = $4 AND user_id IS NULL`,
            [userRow.id, userRow.name, userRow.phone, guestRoomCode]
          );
        }
      }
      const normalizedPerms = normalizePermissions(userRow.permissions, userRow.role);
      const token = signAuthToken({
        userId: userRow.id,
        email: userRow.email,
        role: userRow.role,
        name: userRow.name,
        permissions: normalizedPerms
      });
      setAuthCookie(req, res, token);
      res.json({
        token,
        user: {
          id: userRow.id,
          name: userRow.name,
          phone: userRow.phone,
          email: userRow.email,
          role: userRow.role,
          is_active: userRow.is_active,
          default_address: userRow.default_address,
          permissions: normalizedPerms
        }
      });
    } catch (error) {
      console.error("Login failed:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });
  router.post("/auth/logout", (req, res) => {
    clearAuthCookie(req, res);
    res.json({ ok: true });
  });
  router.get("/auth/me", async (req, res) => {
    if (!req.authUser) {
      res.json({ user: null });
      return;
    }
    try {
      const pool = getPool();
      const result = await pool.query(
        "SELECT id, name, phone, email, role, is_active, default_address, permissions FROM users WHERE id = $1",
        [req.authUser.userId]
      );
      if (result.rows.length === 0 || result.rows[0].is_active === false) {
        clearAuthCookie(req, res);
        res.json({ user: null });
        return;
      }
      const row = result.rows[0];
      res.json({
        user: {
          id: row.id,
          name: row.name,
          phone: row.phone,
          email: row.email,
          role: row.role,
          is_active: row.is_active,
          default_address: row.default_address,
          permissions: normalizePermissions(row.permissions, row.role)
        }
      });
    } catch (error) {
      console.error("Fetch me failed:", error);
      res.status(500).json({ error: "Failed to load profile" });
    }
  });
  router.patch("/auth/profile", requireAuth, async (req, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      const phone = sanitizeText(req.body?.phone, 30);
      const defaultAddress = sanitizeText(req.body?.defaultAddress, 300);
      if (name.length < 2 || !isValidEgyptianPhone(phone)) {
        res.status(400).json({ error: "Valid name and Egyptian phone number required." });
        return;
      }
      const pool = getPool();
      const updated = await pool.query(
        `UPDATE users SET name = $1, phone = $2, default_address = $3
         WHERE id = $4
         RETURNING id, name, phone, email, role, is_active, default_address, permissions`,
        [name, phone, defaultAddress, req.authUser.userId]
      );
      const row = updated.rows[0];
      res.json({
        user: {
          ...row,
          permissions: normalizePermissions(row.permissions, row.role)
        }
      });
    } catch (error) {
      console.error("Profile update failed:", error);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });
  router.get("/admin/status", async (_req, res) => {
    try {
      const pool = getPool();
      const adminCount = await pool.query(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
      );
      const hasAdmin = Number(adminCount.rows[0]?.count ?? 0) > 0;
      const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
      res.json({
        needsSetup: !hasAdmin && !envConfigured,
        hasAdmin
      });
    } catch (error) {
      console.error("Admin status check failed:", error);
      res.status(500).json({ error: "Failed to check admin status" });
    }
  });
  router.post("/admin/setup", async (req, res) => {
    try {
      const pool = getPool();
      const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
      if (envConfigured) {
        res.status(403).json({ error: "Admin account is configured via server environment." });
        return;
      }
      const adminCount = await pool.query(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
      );
      if (Number(adminCount.rows[0]?.count ?? 0) > 0) {
        res.status(403).json({ error: "Admin account already exists. Please sign in." });
        return;
      }
      const name = sanitizeText(req.body?.name, 100) || "Store Admin";
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const phone = sanitizeText(req.body?.phone, 30) || "01000000000";
      if (!email || !email.includes("@") || password.length < 6) {
        res.status(400).json({ error: "Valid admin email and password (min 6 chars) required." });
        return;
      }
      const passwordHash = await bcrypt2.hash(password, 10);
      const existingEmail = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );
      let adminUser;
      if (existingEmail.rows.length > 0) {
        const upd = await pool.query(
          `UPDATE users SET name = $1, password_hash = $2, role = 'admin' WHERE email = $3
           RETURNING id, name, phone, email, role, default_address`,
          [name, passwordHash, email]
        );
        adminUser = upd.rows[0];
      } else {
        const ins = await pool.query(
          `INSERT INTO users (name, phone, email, password_hash, role)
           VALUES ($1, $2, $3, $4, 'admin')
           RETURNING id, name, phone, email, role, default_address`,
          [name, phone, email, passwordHash]
        );
        adminUser = ins.rows[0];
      }
      const adminPerms = normalizePermissions({}, "admin");
      const token = signAuthToken({
        userId: adminUser.id,
        email: adminUser.email,
        role: "admin",
        name: adminUser.name,
        permissions: adminPerms
      });
      setAuthCookie(req, res, token);
      res.status(201).json({
        token,
        user: { ...adminUser, permissions: adminPerms }
      });
    } catch (error) {
      console.error("Admin setup failed:", error);
      res.status(500).json({ error: "Failed to configure admin account" });
    }
  });
  router.get("/admin/overview", requireStaffOrAdmin, async (req, res) => {
    try {
      const pool = getPool();
      const perms = normalizePermissions(req.authUser?.permissions, req.authUser?.role || "staff");
      const canOrders = perms.manage_orders;
      const canPayments = perms.manage_payments;
      const canChat = perms.manage_chat;
      const canProducts = perms.manage_products;
      const canCustomers = perms.view_customers;
      const [productsRes, ordersRes, chatsRes, customersRes] = await Promise.all([
        pool.query(
          `SELECT COUNT(*) AS count,
                  SUM(CASE WHEN in_stock = false THEN 1 ELSE 0 END) AS out_of_stock
           FROM products`
        ),
        canOrders || canPayments ? pool.query(
          "SELECT id, order_code, customer_name, payment_method, status, total_egp, created_at FROM orders ORDER BY created_at DESC LIMIT 30"
        ) : Promise.resolve({ rows: [] }),
        canChat ? pool.query("SELECT id, room_code, customer_name, status, last_message_at FROM chat_rooms ORDER BY last_message_at DESC LIMIT 20") : Promise.resolve({ rows: [] }),
        canCustomers ? pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'") : Promise.resolve({ rows: [{ count: "0" }] })
      ]);
      const pendingOrders = canOrders ? ordersRes.rows.filter((o) => o.status === "pending") : [];
      const shippingOrders = canOrders ? ordersRes.rows.filter((o) => o.status === "shipped" || o.status === "confirmed") : [];
      const pendingPrepaidPayments = canPayments ? ordersRes.rows.filter(
        (o) => o.status === "pending" && String(o.payment_method || "").toLowerCase() !== "cod"
      ) : [];
      const openChats = chatsRes.rows.filter((c) => c.status !== "closed");
      const alerts = [];
      for (const o of pendingOrders.slice(0, 6)) {
        alerts.push({
          id: `order-new-${o.id}`,
          type: "order_new",
          titleAr: `\u0637\u0644\u0628 \u062C\u062F\u064A\u062F ${o.order_code}`,
          titleEn: `New order ${o.order_code}`,
          subtitleAr: `${o.customer_name} \xB7 ${Number(o.total_egp || 0).toLocaleString("en-US")} EGP`,
          subtitleEn: `${o.customer_name} \xB7 ${Number(o.total_egp || 0).toLocaleString("en-US")} EGP`,
          targetTab: "orders",
          createdAt: o.created_at
        });
      }
      for (const p of pendingPrepaidPayments.slice(0, 4)) {
        alerts.push({
          id: `payment-review-${p.id}`,
          type: "order_new",
          titleAr: `\u0645\u0631\u0627\u062C\u0639\u0629 \u062F\u0641\u0639 ${p.order_code}`,
          titleEn: `Payment review ${p.order_code}`,
          subtitleAr: `${p.customer_name} \xB7 ${p.payment_method} \xB7 ${Number(p.total_egp || 0).toLocaleString("en-US")} EGP`,
          subtitleEn: `${p.customer_name} \xB7 ${p.payment_method}`,
          targetTab: "payments",
          createdAt: p.created_at
        });
      }
      for (const o of shippingOrders.slice(0, 4)) {
        alerts.push({
          id: `order-ship-${o.id}`,
          type: "order_shipping",
          titleAr: `\u0637\u0644\u0628 ${o.status === "shipped" ? "\u0642\u064A\u062F \u0627\u0644\u0634\u062D\u0646" : "\u0642\u064A\u062F \u0627\u0644\u062A\u062C\u0647\u064A\u0632"}: ${o.order_code}`,
          titleEn: `Order ${o.status}: ${o.order_code}`,
          subtitleAr: o.customer_name,
          subtitleEn: o.customer_name,
          targetTab: "orders",
          createdAt: o.created_at
        });
      }
      for (const c of openChats.slice(0, 5)) {
        alerts.push({
          id: `chat-open-${c.id}`,
          type: "chat_open",
          titleAr: `\u0631\u0633\u0627\u0644\u0629 / \u0645\u062D\u0627\u062F\u062B\u0629 \u0645\u0641\u062A\u0648\u062D\u0629: ${c.customer_name}`,
          titleEn: `Open message thread: ${c.customer_name}`,
          subtitleAr: c.room_code,
          subtitleEn: c.room_code,
          targetTab: "messages",
          createdAt: c.last_message_at
        });
      }
      const outOfStockCount = Number(productsRes.rows[0]?.out_of_stock ?? 0);
      if (canProducts && outOfStockCount > 0) {
        alerts.push({
          id: "stock-out",
          type: "stock_low",
          titleAr: `${outOfStockCount} \u0645\u0646\u062A\u062C\u0627\u062A \u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631\u0629 \u0628\u0627\u0644\u0645\u062E\u0632\u0648\u0646`,
          titleEn: `${outOfStockCount} products out of stock`,
          subtitleAr: "\u064A\u0631\u062C\u0649 \u0645\u0631\u0627\u062C\u0639\u0629 \u062D\u0627\u0644\u0629 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0641\u064A \u0627\u0644\u0645\u062A\u062C\u0631",
          subtitleEn: "Review store inventory availability",
          targetTab: "store",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      res.json({
        ok: true,
        summary: {
          totalProducts: Number(productsRes.rows[0]?.count ?? 0),
          outOfStockCount,
          pendingOrdersCount: pendingOrders.length,
          shippingOrdersCount: shippingOrders.length,
          pendingPaymentsCount: pendingPrepaidPayments.length,
          openChatsCount: openChats.length,
          registeredCustomersCount: Number(customersRes.rows[0]?.count ?? 0)
        },
        alerts
      });
    } catch (error) {
      console.error("Admin overview failed:", error);
      res.status(500).json({ error: "Failed to load dashboard overview" });
    }
  });
  router.get("/admin/customers", requirePermission("view_customers"), async (_req, res) => {
    try {
      const pool = getPool();
      const [usersRes, ordersRes, roomsRes] = await Promise.all([
        pool.query("SELECT id, name, phone, email, default_address, created_at FROM users WHERE role = 'customer' ORDER BY id DESC"),
        pool.query("SELECT * FROM orders ORDER BY created_at DESC"),
        pool.query(
          "SELECT room_code, user_id, customer_phone FROM chat_rooms ORDER BY last_message_at DESC"
        )
      ]);
      const customers = aggregateCustomersCrm(usersRes.rows, ordersRes.rows, roomsRes.rows);
      res.json({ customers });
    } catch (error) {
      console.error("Admin customers CRM failed:", error);
      res.status(500).json({ error: "Failed to load customer records" });
    }
  });
  router.get("/admin/staff", requirePermission("manage_staff"), async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        `SELECT id, name, phone, email, role, is_active, permissions, created_at
         FROM users
         WHERE role = 'staff'
         ORDER BY id ASC`
      );
      res.json({
        staff: result.rows.map((row) => ({
          ...row,
          permissions: normalizePermissions(row.permissions, row.role)
        }))
      });
    } catch (error) {
      console.error("List staff failed:", error);
      res.status(500).json({ error: "Failed to list staff accounts" });
    }
  });
  router.post("/admin/staff", requirePermission("manage_staff"), async (req, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const phone = sanitizeText(req.body?.phone, 30) || "01000000001";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const permissions = normalizePermissions(req.body?.permissions, "staff");
      if (name.length < 2 || !email || !email.includes("@") || password.length < 6) {
        res.status(400).json({ error: "Valid name, email, and password (min 6 chars) required." });
        return;
      }
      const pool = getPool();
      const existing = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );
      if (existing.rows.length > 0) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }
      const passwordHash = await bcrypt2.hash(password, 10);
      const ins = await pool.query(
        `INSERT INTO users (name, phone, email, password_hash, role, is_active, permissions)
         VALUES ($1, $2, $3, $4, 'staff', true, $5)
         RETURNING id, name, phone, email, role, is_active, permissions, created_at`,
        [name, phone, email, passwordHash, JSON.stringify(permissions)]
      );
      const row = ins.rows[0];
      res.status(201).json({
        member: {
          ...row,
          permissions: normalizePermissions(row.permissions, "staff")
        }
      });
    } catch (error) {
      console.error("Create staff failed:", error);
      res.status(500).json({ error: "Failed to create staff account" });
    }
  });
  router.patch("/admin/staff/:id", requirePermission("manage_staff"), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid staff ID" });
        return;
      }
      const pool = getPool();
      const targetRes = await pool.query(
        "SELECT id, role FROM users WHERE id = $1",
        [id]
      );
      if (targetRes.rows.length === 0) {
        res.status(404).json({ error: "Staff member not found" });
        return;
      }
      if (targetRes.rows[0].role === "admin") {
        res.status(403).json({ error: "Admin accounts cannot be modified via staff management." });
        return;
      }
      if (targetRes.rows[0].role !== "staff") {
        res.status(403).json({ error: "Only staff accounts can be modified here." });
        return;
      }
      const updates = [];
      const values = [];
      if (req.body?.is_active !== void 0) {
        if (typeof req.body.is_active !== "boolean") {
          res.status(400).json({ error: "is_active must be a boolean." });
          return;
        }
        values.push(req.body.is_active);
        updates.push(`is_active = $${values.length}`);
      }
      if (req.body?.password !== void 0 && req.body.password !== "") {
        if (typeof req.body.password !== "string" || req.body.password.length < 6) {
          res.status(400).json({ error: "Password must be at least 6 characters." });
          return;
        }
        const passwordHash = await bcrypt2.hash(req.body.password, 10);
        values.push(passwordHash);
        updates.push(`password_hash = $${values.length}`);
      }
      if (req.body?.name !== void 0) {
        const nextName = sanitizeText(req.body.name, 100);
        if (nextName.length < 2) {
          res.status(400).json({ error: "Name must be at least 2 characters." });
          return;
        }
        values.push(nextName);
        updates.push(`name = $${values.length}`);
      }
      if (req.body?.phone !== void 0) {
        const nextPhone = sanitizeText(req.body.phone, 30);
        if (nextPhone) {
          values.push(nextPhone);
          updates.push(`phone = $${values.length}`);
        }
      }
      if (req.body?.permissions !== void 0) {
        const normalizedPerms = normalizePermissions(req.body.permissions, "staff");
        values.push(JSON.stringify(normalizedPerms));
        updates.push(`permissions = $${values.length}`);
      }
      if (updates.length === 0) {
        res.status(400).json({ error: "No valid fields provided to update." });
        return;
      }
      values.push(id);
      const updated = await pool.query(
        `UPDATE users
         SET ${updates.join(", ")}
         WHERE id = $${values.length} AND role = 'staff'
         RETURNING id, name, phone, email, role, is_active, permissions, created_at`,
        values
      );
      const row = updated.rows[0];
      res.json({
        member: {
          ...row,
          permissions: normalizePermissions(row.permissions, "staff")
        }
      });
    } catch (error) {
      console.error("Update staff failed:", error);
      res.status(500).json({ error: "Failed to update staff account" });
    }
  });
  router.delete("/admin/staff/:id", requirePermission("manage_staff"), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid staff ID" });
        return;
      }
      const pool = getPool();
      const targetRes = await pool.query(
        "SELECT id, role FROM users WHERE id = $1",
        [id]
      );
      if (targetRes.rows.length === 0) {
        res.status(404).json({ error: "Staff member not found" });
        return;
      }
      if (targetRes.rows[0].role === "admin" || id === req.authUser?.userId) {
        res.status(403).json({ error: "Admin accounts cannot be deleted." });
        return;
      }
      if (targetRes.rows[0].role !== "staff") {
        res.status(403).json({ error: "Only staff accounts can be deleted here." });
        return;
      }
      await pool.query("DELETE FROM users WHERE id = $1 AND role = 'staff'", [id]);
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error("Delete staff failed:", error);
      res.status(500).json({ error: "Failed to remove staff account" });
    }
  });
  router.get("/products", async (req, res) => {
    try {
      const pool = getPool();
      const category = sanitizeText(req.query.category, 40);
      const search = sanitizeText(req.query.search, 120);
      const conditions = [];
      const params = [];
      if (category && category !== "all") {
        const lowerCat = category.toLowerCase();
        const poolCatRes = await pool.query("SELECT slug, filter_category, filter_keywords FROM categories WHERE slug = $1 LIMIT 1", [
          lowerCat
        ]);
        const dynamicCat = poolCatRes.rows[0];
        if (dynamicCat && dynamicCat.filter_keywords) {
          const keywords = dynamicCat.filter_keywords.split(/[,|]+/).map((k) => k.trim()).filter(Boolean);
          const baseCat = (dynamicCat.filter_category || "").trim().toLowerCase();
          if (baseCat && baseCat !== "all") {
            params.push(baseCat);
            const catIdx = params.length;
            params.push(dynamicCat.slug.toLowerCase());
            const slugIdx = params.length;
            if (keywords.length > 0) {
              const kwConds = keywords.map((kw) => {
                params.push(`%${kw}%`);
                const i = params.length;
                return `(name_en ILIKE $${i} OR name_ar ILIKE $${i} OR specs_en ILIKE $${i} OR specs_ar ILIKE $${i} OR gpu ILIKE $${i} OR cpu ILIKE $${i} OR model_tag ILIKE $${i})`;
              });
              const legacyHardwareCond = slugIdx && (dynamicCat.slug === "cpus" || dynamicCat.slug === "vga") ? ` OR (LOWER(category) = 'hardware' AND (${kwConds.join(" OR ")}))` : "";
              conditions.push(
                `(LOWER(category) = $${slugIdx} OR (LOWER(category) = $${catIdx} AND (${kwConds.join(" OR ")}))${legacyHardwareCond})`
              );
            } else {
              conditions.push(`(LOWER(category) = $${slugIdx} OR LOWER(category) = $${catIdx})`);
            }
          }
        } else {
          params.push(lowerCat);
          conditions.push(`LOWER(category) = $${params.length}`);
        }
      }
      if (search) {
        params.push(`%${search}%`);
        const idx = params.length;
        conditions.push(
          `(name_en ILIKE $${idx} OR name_ar ILIKE $${idx} OR specs_en ILIKE $${idx} OR brand ILIKE $${idx} OR model_tag ILIKE $${idx} OR sku ILIKE $${idx} OR cpu ILIKE $${idx} OR gpu ILIKE $${idx})`
        );
      }
      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const result = await pool.query(
        `SELECT id, sku, name_en, name_ar, specs_en, specs_ar, spec_rows, category, brand, condition,
                model_tag, price_egp, in_stock, customizable, image_url, featured, sort_order,
                cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score,
                gaming_score, productivity_score, performance_tier, created_at
         FROM products ${whereClause}
         ORDER BY sort_order ASC, id ASC`,
        params
      );
      res.json({ products: result.rows.map(mapProductRow) });
    } catch (error) {
      console.error("List products failed:", error);
      res.status(500).json({ error: "Failed to load products" });
    }
  });
  router.get("/products/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid product ID" });
        return;
      }
      const pool = getPool();
      const result = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: "Product not found" });
        return;
      }
      res.json({ product: mapProductRow(result.rows[0]) });
    } catch (error) {
      console.error("Get product failed:", error);
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });
  router.get("/products/:id/reviews", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid product ID" });
        return;
      }
      const pool = getPool();
      const result = await pool.query(
        `SELECT id, product_id, user_id, reviewer_name, rating, comment, created_at
         FROM product_reviews
         WHERE product_id = $1
         ORDER BY created_at DESC, id DESC`,
        [id]
      );
      const reviews = result.rows;
      const reviewCount = reviews.length;
      const averageRating = reviewCount > 0 ? Number(
        (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1)
      ) : 0;
      res.json({ reviews, averageRating, reviewCount });
    } catch (error) {
      console.error("Get product reviews failed:", error);
      res.status(500).json({ error: "Failed to load reviews" });
    }
  });
  router.post("/products/:id/reviews", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid product ID" });
        return;
      }
      const pool = getPool();
      const prodCheck = await pool.query("SELECT id FROM products WHERE id = $1", [id]);
      if (prodCheck.rows.length === 0) {
        res.status(404).json({ error: "Product not found" });
        return;
      }
      const rating = Math.round(Number(req.body?.rating));
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: "Rating must be between 1 and 5." });
        return;
      }
      const reviewerName = sanitizeText(req.body?.reviewerName, 80) || req.authUser?.name || "";
      const comment = sanitizeText(req.body?.comment, 1e3);
      if (reviewerName.length < 2) {
        res.status(400).json({ error: "Please enter your name (at least 2 characters)." });
        return;
      }
      if (comment.length < 2) {
        res.status(400).json({ error: "Please write a short review comment." });
        return;
      }
      const inserted = await pool.query(
        `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, comment)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, product_id, user_id, reviewer_name, rating, comment, created_at`,
        [id, req.authUser?.userId ?? null, reviewerName, rating, comment]
      );
      res.status(201).json({ review: inserted.rows[0] });
    } catch (error) {
      console.error("Create product review failed:", error);
      res.status(500).json({ error: "Failed to submit review" });
    }
  });
  const createProductHandler = async (req, res) => {
    try {
      const name_en = sanitizeText(req.body?.name_en, 240);
      const name_ar = sanitizeText(req.body?.name_ar, 240) || name_en;
      const specs_en = sanitizeRichHtml(req.body?.specs_en, 25e3);
      const specs_ar = sanitizeRichHtml(req.body?.specs_ar, 25e3) || specs_en;
      const category = sanitizeText(req.body?.category, 40);
      const brand = sanitizeText(req.body?.brand, 60);
      const condition = req.body?.condition === "Used" ? "Used" : "New";
      const model_tag = sanitizeText(req.body?.model_tag, 40);
      const price_egp = Math.round(Number(req.body?.price_egp));
      const in_stock = req.body?.in_stock !== false;
      const customizable = Boolean(req.body?.customizable);
      const featured = Boolean(req.body?.featured);
      const hasExplicitImageUrl = req.body?.image_url !== void 0;
      const rawImageUrl = sanitizeText(req.body?.image_url, 2e3);
      const image_url = hasExplicitImageUrl ? rawImageUrl === "" ? "" : isValidImageUrl(rawImageUrl) ? rawImageUrl : "/src/assets/images/gaming_laptop_studio_1796425693713.jpg" : "/src/assets/images/gaming_laptop_studio_1796425693713.jpg";
      const sku = sanitizeText(req.body?.sku, 40) || `BS-${Date.now().toString(36).toUpperCase()}-${crypto3.randomBytes(2).toString("hex").toUpperCase()}`;
      const pool = getPool();
      const catAllowed = await isCategoryAllowed(pool, category);
      if (!name_en || !catAllowed || !brand || !Number.isFinite(price_egp) || price_egp <= 0) {
        res.status(400).json({
          error: "Valid product name, category, brand, and positive price in EGP are required."
        });
        return;
      }
      const estimated = estimateHardwareBenchmark({
        category,
        cpu: sanitizeText(req.body?.cpu, 120),
        gpu: sanitizeText(req.body?.gpu, 120),
        ram_gb: req.body?.ram_gb !== void 0 ? Math.max(0, Math.round(Number(req.body.ram_gb) || 0)) : void 0,
        storage_gb: req.body?.storage_gb !== void 0 ? Math.max(0, Math.round(Number(req.body.storage_gb) || 0)) : void 0,
        refresh_hz: req.body?.refresh_hz !== void 0 ? Math.max(0, Math.round(Number(req.body.refresh_hz) || 0)) : void 0,
        name_en,
        specs_en: stripHtmlTags(specs_en) || name_en
      });
      const manualBench = clampBenchScore(req.body?.benchmark_score);
      const manualGaming = clampBenchScore(req.body?.gaming_score);
      const manualProd = clampBenchScore(req.body?.productivity_score);
      const requestedTier = sanitizeText(req.body?.performance_tier, 30);
      const benchmark_score = manualBench ?? estimated.benchmark_score;
      const gaming_score = manualGaming ?? estimated.gaming_score;
      const productivity_score = manualProd ?? estimated.productivity_score;
      const performance_tier = VALID_TIERS.has(requestedTier) ? requestedTier : getTierFromScore(benchmark_score);
      const spec_rows = sanitizeSpecRows(req.body?.spec_rows);
      const rawPlacement = sanitizeText(req.body?.placement, 20).toLowerCase();
      const placement = rawPlacement === "start" || rawPlacement === "after" ? rawPlacement : "end";
      const parsedAfterId = Number(req.body?.afterProductId);
      const afterProductId = Number.isInteger(parsedAfterId) && parsedAfterId > 0 ? parsedAfterId : null;
      const maxSortRes = await pool.query(
        "SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM products"
      );
      const initialSortOrder = Number(maxSortRes.rows[0]?.max_sort || 0) + 10;
      const inserted = await pool.query(
        `INSERT INTO products (
          sku, name_en, name_ar, specs_en, specs_ar, spec_rows, category, brand,
          condition, model_tag, price_egp, in_stock, customizable, image_url, featured, sort_order,
          cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score,
          gaming_score, productivity_score, performance_tier
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
        RETURNING *`,
        [
          sku,
          name_en,
          name_ar,
          specs_en || name_en,
          specs_ar || name_ar,
          JSON.stringify(spec_rows),
          category.toLowerCase(),
          brand,
          condition,
          model_tag || brand.toUpperCase(),
          price_egp,
          in_stock,
          customizable,
          image_url,
          featured,
          initialSortOrder,
          estimated.cpu,
          estimated.gpu,
          estimated.ram_gb,
          estimated.storage_gb,
          estimated.refresh_hz,
          benchmark_score,
          gaming_score,
          productivity_score,
          performance_tier
        ]
      );
      const newProdId = Number(inserted.rows[0].id);
      await applyCategoryProductPlacement(pool, newProdId, category, placement, afterProductId);
      const refreshed = await pool.query("SELECT * FROM products WHERE id = $1", [newProdId]);
      res.status(201).json({ product: mapProductRow(refreshed.rows[0] || inserted.rows[0]) });
    } catch (error) {
      console.error("Create product failed:", error);
      if (String(error?.message || "").toLowerCase().includes("unique")) {
        res.status(409).json({ error: "A product with this SKU already exists." });
        return;
      }
      res.status(500).json({ error: "Failed to create product" });
    }
  };
  const updateProductHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid product ID" });
        return;
      }
      const pool = getPool();
      const existing = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: "Product not found" });
        return;
      }
      const current = existing.rows[0];
      const in_stock = typeof req.body?.in_stock === "boolean" ? req.body.in_stock : current.in_stock;
      const customizable = typeof req.body?.customizable === "boolean" ? req.body.customizable : current.customizable;
      const price_egp = req.body?.price_egp !== void 0 && Number(req.body.price_egp) > 0 ? Math.round(Number(req.body.price_egp)) : current.price_egp;
      const name_en = req.body?.name_en ? sanitizeText(req.body.name_en, 240) : current.name_en;
      const name_ar = req.body?.name_ar ? sanitizeText(req.body.name_ar, 240) : current.name_ar;
      const specs_en = req.body?.specs_en !== void 0 ? sanitizeRichHtml(req.body.specs_en, 25e3) || name_en : current.specs_en;
      const specs_ar = req.body?.specs_ar !== void 0 ? sanitizeRichHtml(req.body.specs_ar, 25e3) || specs_en || name_ar : current.specs_ar;
      const brand = req.body?.brand ? sanitizeText(req.body.brand, 60) : current.brand;
      const model_tag = req.body?.model_tag !== void 0 ? sanitizeText(req.body.model_tag, 40) : current.model_tag;
      const requestedCategory = sanitizeText(req.body?.category, 40).toLowerCase();
      const category = requestedCategory && await isCategoryAllowed(pool, requestedCategory) ? requestedCategory : current.category;
      const condition = req.body?.condition === "Used" || req.body?.condition === "New" ? req.body.condition : current.condition;
      const hasExplicitImageUrl = req.body?.image_url !== void 0;
      const rawImageUrl = hasExplicitImageUrl ? sanitizeText(req.body?.image_url, 2e3) : current.image_url;
      const image_url = hasExplicitImageUrl ? rawImageUrl === "" ? "" : isValidImageUrl(rawImageUrl) ? rawImageUrl : current.image_url : current.image_url;
      const cpu = req.body?.cpu !== void 0 ? sanitizeText(req.body.cpu, 120) : current.cpu;
      const gpu = req.body?.gpu !== void 0 ? sanitizeText(req.body.gpu, 120) : current.gpu;
      const ram_gb = req.body?.ram_gb !== void 0 ? Math.max(0, Math.round(Number(req.body.ram_gb) || 0)) : Number(current.ram_gb || 0);
      const storage_gb = req.body?.storage_gb !== void 0 ? Math.max(0, Math.round(Number(req.body.storage_gb) || 0)) : Number(current.storage_gb || 0);
      const refresh_hz = req.body?.refresh_hz !== void 0 ? Math.max(0, Math.round(Number(req.body.refresh_hz) || 0)) : Number(current.refresh_hz || 0);
      const estimated = estimateHardwareBenchmark({
        category,
        cpu,
        gpu,
        ram_gb,
        storage_gb,
        refresh_hz,
        name_en,
        specs_en: stripHtmlTags(specs_en) || name_en
      });
      const specsChanged = req.body?.cpu !== void 0 || req.body?.gpu !== void 0 || req.body?.ram_gb !== void 0 || req.body?.storage_gb !== void 0 || req.body?.refresh_hz !== void 0;
      const manualBench = clampBenchScore(req.body?.benchmark_score);
      const manualGaming = clampBenchScore(req.body?.gaming_score);
      const manualProd = clampBenchScore(req.body?.productivity_score);
      const benchmark_score = manualBench ?? (specsChanged || !current.benchmark_score ? estimated.benchmark_score : current.benchmark_score);
      const gaming_score = manualGaming ?? (specsChanged || !current.gaming_score ? estimated.gaming_score : current.gaming_score);
      const productivity_score = manualProd ?? (specsChanged || !current.productivity_score ? estimated.productivity_score : current.productivity_score);
      const requestedTier = sanitizeText(req.body?.performance_tier, 30);
      const performance_tier = VALID_TIERS.has(requestedTier) ? requestedTier : manualBench !== null || specsChanged || !current.performance_tier ? getTierFromScore(benchmark_score) : current.performance_tier;
      const nextSpecRowsJson = req.body?.spec_rows !== void 0 ? JSON.stringify(sanitizeSpecRows(req.body.spec_rows)) : current.spec_rows || "[]";
      await pool.query(
        `UPDATE products
         SET in_stock = $1, price_egp = $2, name_en = $3, name_ar = $4,
             specs_en = $5, specs_ar = $6, spec_rows = $7, category = $8, condition = $9,
             brand = $10, model_tag = $11, customizable = $12, image_url = $13,
             cpu = $14, gpu = $15, ram_gb = $16, storage_gb = $17, refresh_hz = $18,
             benchmark_score = $19, gaming_score = $20, productivity_score = $21, performance_tier = $22
         WHERE id = $23`,
        [
          in_stock,
          price_egp,
          name_en,
          name_ar,
          specs_en,
          specs_ar,
          nextSpecRowsJson,
          category,
          condition,
          brand,
          model_tag,
          customizable,
          image_url,
          cpu,
          gpu,
          ram_gb,
          storage_gb,
          refresh_hz,
          benchmark_score,
          gaming_score,
          productivity_score,
          performance_tier,
          id
        ]
      );
      const rawPlacement = sanitizeText(req.body?.placement, 20).toLowerCase();
      const parsedAfterId = Number(req.body?.afterProductId);
      const afterProductId = Number.isInteger(parsedAfterId) && parsedAfterId > 0 ? parsedAfterId : null;
      const categoryChanged = String(current.category || "").toLowerCase() !== String(category || "").toLowerCase();
      if (rawPlacement === "start" || rawPlacement === "end" || rawPlacement === "after") {
        await applyCategoryProductPlacement(pool, id, category, rawPlacement, afterProductId);
      } else if (categoryChanged && rawPlacement !== "keep") {
        await applyCategoryProductPlacement(pool, id, category, "end", null);
      }
      const refreshed = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      res.json({ product: mapProductRow(refreshed.rows[0]) });
    } catch (error) {
      console.error("Update product failed:", error);
      res.status(500).json({ error: "Failed to update product" });
    }
  };
  const reorderProductsHandler = async (req, res) => {
    try {
      const pool = getPool();
      const allRes = await pool.query(
        "SELECT id, category, sort_order FROM products ORDER BY sort_order ASC, id ASC"
      );
      const allRows = allRes.rows.map((r) => ({
        id: Number(r.id),
        category: String(r.category || "").trim().toLowerCase(),
        sort_order: Number(r.sort_order || 0)
      }));
      const categoryFilter = sanitizeText(req.body?.category, 40).toLowerCase();
      const hasCategoryFilter = Boolean(categoryFilter && categoryFilter !== "all");
      let nextGlobalIds = null;
      if (Array.isArray(req.body?.orderedIds) && req.body.orderedIds.length > 0) {
        const requestedIds = Array.from(
          new Set(
            req.body.orderedIds.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v > 0)
          )
        );
        if (hasCategoryFilter) {
          const catRows = allRows.filter((r) => r.category === categoryFilter);
          const validSet = new Set(catRows.map((r) => r.id));
          const orderedCatIds = requestedIds.filter((id) => validSet.has(id));
          for (const r of catRows) {
            if (!orderedCatIds.includes(r.id)) orderedCatIds.push(r.id);
          }
          let cursor = 0;
          nextGlobalIds = allRows.map(
            (r) => r.category === categoryFilter ? orderedCatIds[cursor++] : r.id
          );
        } else {
          const validSet = new Set(allRows.map((r) => r.id));
          const orderedAll = requestedIds.filter((id) => validSet.has(id));
          for (const r of allRows) {
            if (!orderedAll.includes(r.id)) orderedAll.push(r.id);
          }
          nextGlobalIds = orderedAll;
        }
      } else {
        const productId = Number(req.body?.productId);
        const direction = sanitizeText(req.body?.direction, 10).toLowerCase();
        if (!Number.isInteger(productId) || productId <= 0 || direction !== "up" && direction !== "down") {
          res.status(400).json({ error: "orderedIds or valid productId and direction (up/down) are required." });
          return;
        }
        const scopedRows = hasCategoryFilter ? allRows.filter((r) => r.category === categoryFilter) : allRows;
        const idx = scopedRows.findIndex((r) => r.id === productId);
        if (idx < 0) {
          res.status(404).json({ error: "Product not found in selected scope." });
          return;
        }
        const swapIdx = direction === "up" ? idx - 1 : idx + 1;
        if (swapIdx >= 0 && swapIdx < scopedRows.length) {
          const swappedIds = scopedRows.map((r) => r.id);
          const tmp = swappedIds[idx];
          swappedIds[idx] = swappedIds[swapIdx];
          swappedIds[swapIdx] = tmp;
          if (hasCategoryFilter) {
            let cursor = 0;
            nextGlobalIds = allRows.map(
              (r) => r.category === categoryFilter ? swappedIds[cursor++] : r.id
            );
          } else {
            nextGlobalIds = swappedIds;
          }
        } else {
          nextGlobalIds = allRows.map((r) => r.id);
        }
      }
      if (nextGlobalIds) {
        const sortMap = new Map(allRows.map((r) => [r.id, r.sort_order]));
        await persistGlobalProductOrder(
          pool,
          nextGlobalIds.map((id) => ({ id, sort_order: sortMap.get(id) ?? 0 }))
        );
      }
      const refreshedRes = await pool.query(
        "SELECT * FROM products ORDER BY sort_order ASC, id ASC"
      );
      res.json({ ok: true, products: refreshedRes.rows.map(mapProductRow) });
    } catch (error) {
      console.error("Reorder products failed:", error);
      res.status(500).json({ error: "Failed to reorder products" });
    }
  };
  const deleteProductHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid product ID" });
        return;
      }
      const pool = getPool();
      const deleted = await pool.query("DELETE FROM products WHERE id = $1 RETURNING id", [id]);
      if (deleted.rows.length === 0) {
        res.status(404).json({ error: "Product not found" });
        return;
      }
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error("Delete product failed:", error);
      res.status(500).json({ error: "Failed to delete product" });
    }
  };
  router.post("/admin/products/reorder", requirePermission("manage_products"), reorderProductsHandler);
  router.post("/admin/products", requirePermission("manage_products"), createProductHandler);
  router.patch("/admin/products/:id", requirePermission("manage_products"), updateProductHandler);
  router.put("/admin/products/:id", requirePermission("manage_products"), updateProductHandler);
  router.delete("/admin/products/:id", requirePermission("manage_products"), deleteProductHandler);
  router.post("/products", requirePermission("manage_products"), createProductHandler);
  router.patch("/products/:id", requirePermission("manage_products"), updateProductHandler);
  router.put("/products/:id", requirePermission("manage_products"), updateProductHandler);
  router.delete("/products/:id", requirePermission("manage_products"), deleteProductHandler);
  router.post("/orders", async (req, res) => {
    try {
      const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
      if (itemsInput.length === 0) {
        res.status(400).json({ error: "Cart is empty." });
        return;
      }
      const customerName = sanitizeText(req.body?.customerName, 120);
      const customerPhone = sanitizeText(req.body?.customerPhone, 30);
      const customerEmail = sanitizeText(req.body?.customerEmail, 160).toLowerCase();
      const city = sanitizeText(req.body?.city, 60) || "Cairo";
      const address = sanitizeText(req.body?.address, 300);
      const notes = sanitizeText(req.body?.notes, 400);
      const paymentMethod = sanitizeText(req.body?.paymentMethod, 40).toLowerCase();
      const paymentSenderName = sanitizeText(req.body?.paymentSenderName, 120);
      const paymentSenderPhone = sanitizeText(req.body?.paymentSenderPhone, 30);
      const paymentScreenshotUrl = sanitizeText(req.body?.paymentScreenshotUrl, 500);
      const senderPhone = sanitizeText(req.body?.senderPhone || req.body?.paymentSenderPhone, 30);
      const rawCardLast4 = sanitizeText(req.body?.cardLast4, 10);
      const cardLast4 = rawCardLast4.replace(/\D/g, "").slice(-4);
      const txReferenceInput = sanitizeText(req.body?.txReference, 80);
      const couponCode = sanitizeText(req.body?.couponCode, 32);
      if (paymentMethod === "mobile_wallet") {
        res.status(400).json({
          error: "Mobile Wallets have been replaced with InstaPay, Visa & Mastercard, and Cash on Delivery.",
          errorAr: "\u062A\u0645 \u0627\u0633\u062A\u0628\u062F\u0627\u0644 \u0627\u0644\u0645\u062D\u0627\u0641\u0638 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629 \u0628\u0640 \u0625\u0646\u0633\u062A\u0627\u0628\u0627\u064A\u060C \u0641\u064A\u0632\u0627 \u0648\u0645\u0627\u0633\u062A\u0631\u0643\u0627\u0631\u062F\u060C \u0648\u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645."
        });
        return;
      }
      if (req.body?.cardNumber || req.body?.cvv || req.body?.cardCvv) {
        res.status(400).json({
          error: "Full card numbers and CVV codes must never be sent or stored. Provide only cardholder name and optional last 4 digits."
        });
        return;
      }
      const pool = getPool();
      const methodRes = await pool.query(
        "SELECT * FROM payment_methods WHERE LOWER(code) = $1 LIMIT 1",
        [paymentMethod]
      );
      const methodConfig = methodRes.rows[0] || null;
      if (methodConfig && !methodConfig.is_active) {
        res.status(400).json({
          error: "This payment method is currently disabled. Please choose an active payment method.",
          errorAr: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0645\u062E\u062A\u0627\u0631\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629 \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0637\u0631\u064A\u0642\u0629 \u062F\u0641\u0639 \u0623\u062E\u0631\u0649."
        });
        return;
      }
      const validation = validateCheckoutInput({
        customerName,
        customerPhone,
        customerEmail,
        city,
        address,
        notes,
        paymentMethod,
        senderPhone,
        txReference: txReferenceInput,
        couponCode,
        paymentSenderName,
        paymentSenderPhone,
        paymentScreenshotUrl,
        cardLast4: rawCardLast4,
        methodConfig
      });
      if (!validation.valid) {
        res.status(400).json({ error: validation.errorEn, errorAr: validation.errorAr });
        return;
      }
      const resolvedItems = [];
      for (const rawItem of itemsInput) {
        const productId = Number(rawItem?.productId);
        const quantity = Math.max(1, Math.min(20, Math.floor(Number(rawItem?.quantity) || 1)));
        const customization = sanitizeText(rawItem?.customization, 120);
        const extraPrice = Math.max(0, Math.min(5e4, Math.round(Number(rawItem?.extraPriceEgp) || 0)));
        if (!Number.isInteger(productId) || productId <= 0) {
          res.status(400).json({ error: "Invalid product in cart." });
          return;
        }
        const prodResult = await pool.query(
          "SELECT id, name_en, name_ar, price_egp, in_stock, customizable FROM products WHERE id = $1",
          [productId]
        );
        if (prodResult.rows.length === 0) {
          res.status(404).json({ error: `Product #${productId} no longer exists.` });
          return;
        }
        const prod = prodResult.rows[0];
        if (!prod.in_stock) {
          res.status(409).json({
            error: `"${prod.name_en}" is currently out of stock.`,
            errorAr: `\u0627\u0644\u0645\u0646\u062A\u062C "${prod.name_ar}" \u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631 \u062D\u0627\u0644\u064A\u0627\u064B.`
          });
          return;
        }
        const safeExtra = prod.customizable && customization ? extraPrice : 0;
        resolvedItems.push({
          productId: prod.id,
          nameEn: prod.name_en,
          nameAr: prod.name_ar,
          unitPriceEgp: prod.price_egp + safeExtra,
          quantity,
          customization
        });
      }
      const totals = calculateOrderTotals(resolvedItems, city, couponCode);
      const orderCode = `PZ-${Date.now().toString().slice(-6)}-${crypto3.randomInt(100, 999)}`;
      const storedTxReference = paymentMethod === "visa_mastercard" ? [cardLast4 ? `CARD ****${cardLast4}` : "VISA/MASTERCARD", txReferenceInput].filter(Boolean).join(" \xB7 ") : txReferenceInput;
      const orderInsert = await pool.query(
        `INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, customer_email,
          city, address, notes, payment_method, wallet_provider, sender_phone,
          tx_reference, subtotal_egp, shipping_egp, total_egp, status,
          payment_sender_name, payment_sender_phone, payment_screenshot_url
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending', $16, $17, $18)
        RETURNING *`,
        [
          orderCode,
          req.authUser?.userId ?? null,
          customerName,
          customerPhone,
          customerEmail,
          city,
          address,
          notes,
          paymentMethod,
          paymentMethod === "visa_mastercard" ? cardLast4 ? `****${cardLast4}` : "VISA/MC" : "",
          paymentSenderPhone || senderPhone,
          storedTxReference,
          totals.subtotalEgp,
          totals.shippingEgp,
          totals.totalEgp,
          paymentSenderName,
          paymentSenderPhone || senderPhone,
          paymentScreenshotUrl
        ]
      );
      const order = orderInsert.rows[0];
      const insertedItems = [];
      for (const item of resolvedItems) {
        const itemRes = await pool.query(
          `INSERT INTO order_items (
            order_id, product_id, product_name_en, product_name_ar,
            unit_price_egp, quantity, customization
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING *`,
          [
            order.id,
            item.productId,
            item.nameEn,
            item.nameAr,
            item.unitPriceEgp,
            item.quantity,
            item.customization
          ]
        );
        insertedItems.push(itemRes.rows[0]);
      }
      void createAndDispatchNotification({
        targetRole: "admin_staff",
        eventType: "new_order",
        titleAr: `\u0637\u0644\u0628 \u062C\u062F\u064A\u062F ${orderCode}`,
        titleEn: `New Order ${orderCode}`,
        bodyAr: `${customerName} \xB7 ${totals.totalEgp.toLocaleString("en-US")} \u062C.\u0645`,
        bodyEn: `${customerName} \xB7 ${totals.totalEgp.toLocaleString("en-US")} EGP`,
        linkUrl: "/admin"
      });
      if (req.authUser?.userId) {
        void createAndDispatchNotification({
          targetRole: "customer",
          targetUserId: req.authUser.userId,
          eventType: "order_status",
          titleAr: `\u062A\u0645 \u0627\u0633\u062A\u0644\u0627\u0645 \u0637\u0644\u0628\u0643 ${orderCode}`,
          titleEn: `Order ${orderCode} Received`,
          bodyAr: `\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u062A\u0633\u062C\u064A\u0644 \u0637\u0644\u0628\u0643 \u0628\u0646\u062C\u0627\u062D \u0628\u0642\u064A\u0645\u0629 ${totals.totalEgp.toLocaleString("en-US")} \u062C.\u0645`,
          bodyEn: `Your order of ${totals.totalEgp.toLocaleString("en-US")} EGP has been placed.`,
          linkUrl: "/account"
        });
      }
      res.status(201).json({
        order: {
          ...order,
          items: insertedItems
        }
      });
    } catch (error) {
      console.error("Create order failed:", error);
      res.status(500).json({ error: "Failed to place order" });
    }
  });
  router.get("/orders/my", requireAuth, async (req, res) => {
    try {
      const pool = getPool();
      const ordersRes = await pool.query(
        "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC",
        [req.authUser.userId]
      );
      const orders = [];
      for (const o of ordersRes.rows) {
        const itemsRes = await pool.query("SELECT * FROM order_items WHERE order_id = $1", [o.id]);
        orders.push({ ...o, items: itemsRes.rows });
      }
      res.json({ orders });
    } catch (error) {
      console.error("Load my orders failed:", error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });
  router.get("/orders/lookup", async (req, res) => {
    try {
      const orderCode = sanitizeText(req.query.orderCode, 40).toUpperCase();
      const phone = sanitizeText(req.query.phone, 30).replace(/[\s-]/g, "");
      if (!orderCode || !phone) {
        res.status(400).json({ error: "Order code and phone number are required." });
        return;
      }
      const pool = getPool();
      const ordersRes = await pool.query(
        "SELECT * FROM orders WHERE UPPER(order_code) = $1",
        [orderCode]
      );
      const matched = ordersRes.rows.find(
        (row) => String(row.customer_phone || "").replace(/[\s-]/g, "") === phone
      );
      if (!matched) {
        res.status(404).json({ error: "Order not found for this phone number." });
        return;
      }
      const itemsRes = await pool.query("SELECT * FROM order_items WHERE order_id = $1", [matched.id]);
      res.json({ order: { ...matched, items: itemsRes.rows } });
    } catch (error) {
      console.error("Lookup order failed:", error);
      res.status(500).json({ error: "Failed to look up order" });
    }
  });
  router.get("/admin/orders", requirePermission("manage_orders"), async (_req, res) => {
    try {
      const pool = getPool();
      const ordersRes = await pool.query("SELECT * FROM orders ORDER BY created_at DESC");
      const orders = [];
      for (const o of ordersRes.rows) {
        const itemsRes = await pool.query("SELECT * FROM order_items WHERE order_id = $1", [o.id]);
        orders.push({ ...o, items: itemsRes.rows });
      }
      res.json({ orders });
    } catch (error) {
      console.error("Admin orders failed:", error);
      res.status(500).json({ error: "Failed to load orders" });
    }
  });
  router.patch("/admin/orders/:id/status", requirePermission("manage_orders"), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = sanitizeText(req.body?.status, 30);
      if (!Number.isInteger(id) || id <= 0 || !VALID_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: "Valid order ID and status required." });
        return;
      }
      const pool = getPool();
      const updated = await pool.query(
        "UPDATE orders SET status = $1 WHERE id = $2 RETURNING *",
        [status, id]
      );
      if (updated.rows.length === 0) {
        res.status(404).json({ error: "Order not found" });
        return;
      }
      const updatedOrder = updated.rows[0];
      const statusArMap = {
        pending: "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F / \u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629",
        confirmed: "\u0642\u064A\u062F \u0627\u0644\u062A\u062C\u0647\u064A\u0632",
        shipped: "\u0642\u064A\u062F \u0627\u0644\u0634\u062D\u0646 \u0648\u0641\u064A \u0627\u0644\u0637\u0631\u064A\u0642 \u0625\u0644\u064A\u0643",
        delivered: "\u062A\u0645 \u0627\u0644\u062A\u0633\u0644\u064A\u0645 \u0628\u0646\u062C\u0627\u062D",
        cancelled: "\u062A\u0645 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0637\u0644\u0628"
      };
      void createAndDispatchNotification({
        targetRole: "customer",
        targetUserId: updatedOrder.user_id ?? null,
        eventType: "order_status",
        titleAr: `\u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 ${updatedOrder.order_code}`,
        titleEn: `Order ${updatedOrder.order_code} Update`,
        bodyAr: `\u0623\u0635\u0628\u062D\u062A \u062D\u0627\u0644\u0629 \u0637\u0644\u0628\u0643 \u0627\u0644\u0622\u0646: ${statusArMap[status] || status}`,
        bodyEn: `Your order status is now: ${status}`,
        linkUrl: "/account"
      });
      res.json({ order: updatedOrder });
    } catch (error) {
      console.error("Update order status failed:", error);
      res.status(500).json({ error: "Failed to update order status" });
    }
  });
  router.post("/chat/claim", requireAuth, async (req, res) => {
    try {
      const roomCode = sanitizeText(req.body?.roomCode, 64);
      if (!roomCode) {
        res.status(400).json({ error: "Room code is required." });
        return;
      }
      const pool = getPool();
      const userRes = await pool.query(
        "SELECT name, phone FROM users WHERE id = $1",
        [req.authUser.userId]
      );
      const userRow = userRes.rows[0];
      await pool.query(
        `UPDATE chat_rooms
         SET user_id = $1,
             customer_name = COALESCE(NULLIF($2, ''), customer_name),
             customer_phone = COALESCE(NULLIF($3, ''), customer_phone)
         WHERE room_code = $4 AND user_id IS NULL`,
        [req.authUser.userId, userRow?.name || req.authUser.name, userRow?.phone || "", roomCode]
      );
      const roomRes = await pool.query(
        "SELECT * FROM chat_rooms WHERE user_id = $1 ORDER BY last_message_at DESC LIMIT 1",
        [req.authUser.userId]
      );
      const room = roomRes.rows[0] || null;
      if (!room) {
        res.json({ room: null, messages: [] });
        return;
      }
      const msgs = await pool.query(
        "SELECT * FROM chat_messages WHERE room_id = $1 ORDER BY created_at ASC, id ASC",
        [room.id]
      );
      res.json({ room, messages: msgs.rows });
    } catch (error) {
      console.error("Claim chat room failed:", error);
      res.status(500).json({ error: "Failed to link chat room" });
    }
  });
  router.post("/chat/send", async (req, res) => {
    try {
      const messageText = sanitizeText(req.body?.messageText, 1e3);
      if (!messageText) {
        res.status(400).json({ error: "Message cannot be empty." });
        return;
      }
      const pool = getPool();
      const requestedSenderType = req.body?.senderType === "staff" ? "staff" : "customer";
      if (requestedSenderType === "staff") {
        if (!req.authUser) {
          res.status(401).json({ error: "Authentication required for staff replies." });
          return;
        }
        const actorRes = await pool.query(
          "SELECT role, is_active, name, permissions FROM users WHERE id = $1",
          [req.authUser.userId]
        );
        const actor = actorRes.rows[0];
        if (!actor || actor.is_active === false || !hasPermission(actor, "manage_chat")) {
          res.status(403).json({ error: "Active store admin or staff chat privileges required." });
          return;
        }
        req.authUser.name = actor.name;
      }
      let roomCode = sanitizeText(req.body?.roomCode, 64);
      let customerName = sanitizeText(req.body?.customerName, 100) || req.authUser?.name || "Guest Customer";
      let customerPhone = sanitizeText(req.body?.customerPhone, 30);
      if (req.authUser && requestedSenderType === "customer") {
        const userRes = await pool.query(
          "SELECT name, phone FROM users WHERE id = $1",
          [req.authUser.userId]
        );
        if (userRes.rows[0]) {
          customerName = userRes.rows[0].name || customerName;
          customerPhone = customerPhone || userRes.rows[0].phone || "";
        }
      }
      let room = null;
      if (roomCode) {
        const roomRes = await pool.query("SELECT * FROM chat_rooms WHERE room_code = $1", [roomCode]);
        room = roomRes.rows[0] || null;
      }
      if (!room && req.authUser && requestedSenderType === "customer") {
        const userRoomRes = await pool.query(
          "SELECT * FROM chat_rooms WHERE user_id = $1 ORDER BY last_message_at DESC LIMIT 1",
          [req.authUser.userId]
        );
        room = userRoomRes.rows[0] || null;
        if (room) roomCode = room.room_code;
      }
      if (!room) {
        if (requestedSenderType === "staff") {
          res.status(404).json({ error: "Chat room not found." });
          return;
        }
        roomCode = roomCode || `ROOM-${crypto3.randomBytes(4).toString("hex").toUpperCase()}`;
        const createdRoom = await pool.query(
          `INSERT INTO chat_rooms (room_code, user_id, customer_name, customer_phone, status, customer_is_online, customer_last_seen_at)
           VALUES ($1, $2, $3, $4, 'open', true, CURRENT_TIMESTAMP)
           RETURNING *`,
          [roomCode, req.authUser?.userId ?? null, customerName, customerPhone]
        );
        room = createdRoom.rows[0];
      } else if (req.authUser && requestedSenderType === "customer") {
        await pool.query(
          `UPDATE chat_rooms
           SET user_id = COALESCE(user_id, $1),
               customer_name = $2,
               customer_phone = COALESCE(NULLIF($3, ''), customer_phone)
           WHERE id = $4`,
          [req.authUser.userId, customerName, customerPhone, room.id]
        );
      }
      const senderName = requestedSenderType === "staff" ? sanitizeText(req.body?.senderName, 80) || req.authUser?.name || "PC Zone Store Support" : customerName;
      const msgInsert = await pool.query(
        `INSERT INTO chat_messages (room_id, sender_type, sender_name, message_text)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [room.id, requestedSenderType, senderName, messageText]
      );
      if (requestedSenderType === "customer") {
        await pool.query(
          `UPDATE chat_rooms
           SET last_message_at = CURRENT_TIMESTAMP,
               status = 'open',
               customer_is_online = true,
               customer_last_seen_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [room.id]
        );
      } else {
        await pool.query(
          "UPDATE chat_rooms SET last_message_at = CURRENT_TIMESTAMP, status = $1 WHERE id = $2",
          [room.status, room.id]
        );
      }
      if (requestedSenderType === "customer") {
        void createAndDispatchNotification({
          targetRole: "admin_staff",
          eventType: "new_chat",
          titleAr: `\u0631\u0633\u0627\u0644\u0629 \u062C\u062F\u064A\u062F\u0629 \u0645\u0646 ${customerName}`,
          titleEn: `New message from ${customerName}`,
          bodyAr: messageText.slice(0, 120),
          bodyEn: messageText.slice(0, 120),
          linkUrl: "/admin"
        });
      } else {
        void createAndDispatchNotification({
          targetRole: "customer",
          targetUserId: room.user_id ?? null,
          targetRoomCode: room.room_code,
          eventType: "chat_reply",
          titleAr: `\u0631\u062F \u062C\u062F\u064A\u062F \u0645\u0646 \u062E\u062F\u0645\u0629 \u0639\u0645\u0644\u0627\u0621 \u0627\u0644\u0645\u062A\u062C\u0631`,
          titleEn: `New Reply from Store Support`,
          bodyAr: messageText.slice(0, 120),
          bodyEn: messageText.slice(0, 120),
          linkUrl: "/"
        });
      }
      res.status(201).json({
        roomCode: room.room_code,
        room,
        message: msgInsert.rows[0]
      });
    } catch (error) {
      console.error("Chat send failed:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });
  router.get("/chat/messages", async (req, res) => {
    try {
      const roomCode = sanitizeText(req.query.roomCode, 64);
      const pool = getPool();
      let room = null;
      if (roomCode) {
        const roomRes = await pool.query("SELECT * FROM chat_rooms WHERE room_code = $1", [roomCode]);
        room = roomRes.rows[0] || null;
      } else if (req.authUser) {
        const roomRes = await pool.query(
          "SELECT * FROM chat_rooms WHERE user_id = $1 ORDER BY last_message_at DESC LIMIT 1",
          [req.authUser.userId]
        );
        room = roomRes.rows[0] || null;
      }
      if (!room) {
        res.json({ room: null, messages: [] });
        return;
      }
      const msgs = await pool.query(
        "SELECT * FROM chat_messages WHERE room_id = $1 ORDER BY created_at ASC, id ASC",
        [room.id]
      );
      res.json({ room, messages: msgs.rows });
    } catch (error) {
      console.error("Get chat messages failed:", error);
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });
  router.get("/chat/rooms", requirePermission("manage_chat"), async (_req, res) => {
    try {
      const pool = getPool();
      const roomsRes = await pool.query(
        `SELECT r.*, COALESCE(u.email, '') AS customer_email
         FROM chat_rooms r
         LEFT JOIN users u ON u.id = r.user_id
         ORDER BY r.last_message_at DESC, r.id DESC`
      );
      const rooms = [];
      for (const r of roomsRes.rows) {
        const lastMsg = await pool.query(
          "SELECT message_text, sender_type, created_at FROM chat_messages WHERE room_id = $1 ORDER BY id DESC LIMIT 1",
          [r.id]
        );
        const countRes = await pool.query(
          "SELECT COUNT(*) AS count FROM chat_messages WHERE room_id = $1",
          [r.id]
        );
        rooms.push({
          ...r,
          lastMessage: lastMsg.rows[0] || null,
          messageCount: Number(countRes.rows[0]?.count ?? 0)
        });
      }
      res.json({ rooms });
    } catch (error) {
      console.error("List chat rooms failed:", error);
      res.status(500).json({ error: "Failed to load chat rooms" });
    }
  });
  router.patch("/admin/chat/rooms/:roomCode", requirePermission("manage_chat"), async (req, res) => {
    try {
      const roomCode = sanitizeText(req.params.roomCode, 64);
      const status = req.body?.status === "closed" ? "closed" : "open";
      const pool = getPool();
      const updated = await pool.query(
        "UPDATE chat_rooms SET status = $1 WHERE room_code = $2 RETURNING *",
        [status, roomCode]
      );
      if (updated.rows.length === 0) {
        res.status(404).json({ error: "Chat room not found" });
        return;
      }
      res.json({ room: updated.rows[0] });
    } catch (error) {
      console.error("Update chat room failed:", error);
      res.status(500).json({ error: "Failed to update chat room" });
    }
  });
  router.post(
    "/chat/presence",
    express.text({ type: "text/plain", limit: "16kb" }),
    async (req, res) => {
      try {
        let payload = req.body;
        if (typeof payload === "string") {
          try {
            payload = JSON.parse(payload);
          } catch {
            payload = {};
          }
        }
        const roomCode = sanitizeText(payload?.roomCode, 64);
        const online = Boolean(payload?.online);
        const pool = getPool();
        let updatedCount = 0;
        if (roomCode) {
          const result = await pool.query(
            `UPDATE chat_rooms
             SET customer_is_online = $1,
                 customer_last_seen_at = CURRENT_TIMESTAMP
             WHERE room_code = $2
             RETURNING room_code`,
            [online, roomCode]
          );
          updatedCount = result.rows.length;
        } else if (req.authUser) {
          const result = await pool.query(
            `UPDATE chat_rooms
             SET customer_is_online = $1,
                 customer_last_seen_at = CURRENT_TIMESTAMP
             WHERE user_id = $2
             RETURNING room_code`,
            [online, req.authUser.userId]
          );
          updatedCount = result.rows.length;
        }
        res.json({ ok: true, roomCode, online, updatedCount });
      } catch (error) {
        console.error("Chat presence update failed:", error);
        res.status(500).json({ error: "Failed to update chat presence" });
      }
    }
  );
  router.post("/admin/chat/rooms/bulk-status", requirePermission("manage_chat"), async (req, res) => {
    try {
      const rawCodes = Array.isArray(req.body?.roomCodes) ? req.body.roomCodes : [];
      const roomCodes = Array.from(
        new Set(rawCodes.map((c) => sanitizeText(c, 64)).filter(Boolean))
      ).slice(0, 100);
      if (roomCodes.length === 0) {
        res.status(400).json({ error: "Select at least one chat room." });
        return;
      }
      const status = req.body?.status === "closed" ? "closed" : "open";
      const pool = getPool();
      const placeholders = roomCodes.map((_, idx) => `$${idx + 2}`).join(", ");
      const result = await pool.query(
        `UPDATE chat_rooms SET status = $1 WHERE room_code IN (${placeholders}) RETURNING room_code`,
        [status, ...roomCodes]
      );
      res.json({ ok: true, status, updatedCount: result.rows.length });
    } catch (error) {
      console.error("Bulk update chat rooms failed:", error);
      res.status(500).json({ error: "Failed to update selected chat rooms" });
    }
  });
  router.post("/admin/chat/rooms/bulk-delete", requirePermission("manage_chat"), async (req, res) => {
    try {
      const rawCodes = Array.isArray(req.body?.roomCodes) ? req.body.roomCodes : [];
      const roomCodes = Array.from(
        new Set(rawCodes.map((c) => sanitizeText(c, 64)).filter(Boolean))
      ).slice(0, 100);
      if (roomCodes.length === 0) {
        res.status(400).json({ error: "Select at least one chat room." });
        return;
      }
      const pool = getPool();
      const codePlaceholders = roomCodes.map((_, idx) => `$${idx + 1}`).join(", ");
      const matchingRooms = await pool.query(
        `SELECT id FROM chat_rooms WHERE room_code IN (${codePlaceholders})`,
        roomCodes
      );
      const roomIds = matchingRooms.rows.map((r) => r.id);
      if (roomIds.length === 0) {
        res.json({ ok: true, deletedCount: 0 });
        return;
      }
      const idPlaceholders = roomIds.map((_, idx) => `$${idx + 1}`).join(", ");
      await pool.query(`DELETE FROM chat_messages WHERE room_id IN (${idPlaceholders})`, roomIds);
      const deleted = await pool.query(
        `DELETE FROM chat_rooms WHERE id IN (${idPlaceholders}) RETURNING id`,
        roomIds
      );
      res.json({ ok: true, deletedCount: deleted.rows.length });
    } catch (error) {
      console.error("Bulk delete chat rooms failed:", error);
      res.status(500).json({ error: "Failed to delete selected chat rooms" });
    }
  });
  router.delete("/admin/chat/rooms/:roomCode", requirePermission("manage_chat"), async (req, res) => {
    try {
      const roomCode = sanitizeText(req.params.roomCode, 64);
      if (!roomCode) {
        res.status(400).json({ error: "Invalid room code." });
        return;
      }
      const pool = getPool();
      const roomRes = await pool.query(
        "SELECT id FROM chat_rooms WHERE room_code = $1",
        [roomCode]
      );
      if (roomRes.rows.length === 0) {
        res.status(404).json({ error: "Chat room not found" });
        return;
      }
      const roomId = roomRes.rows[0].id;
      await pool.query("DELETE FROM chat_messages WHERE room_id = $1", [roomId]);
      await pool.query("DELETE FROM chat_rooms WHERE id = $1", [roomId]);
      res.json({ ok: true, deletedCount: 1 });
    } catch (error) {
      console.error("Delete chat room failed:", error);
      res.status(500).json({ error: "Failed to delete chat room" });
    }
  });
  router.post("/newsletter", async (req, res) => {
    try {
      const contactType = req.body?.contactType === "whatsapp" ? "whatsapp" : "email";
      const contactValue = sanitizeText(req.body?.contactValue, 160);
      if (contactType === "whatsapp" && !isValidEgyptianPhone(contactValue)) {
        res.status(400).json({ error: "Please enter a valid Egyptian WhatsApp number." });
        return;
      }
      if (contactType === "email" && (!contactValue.includes("@") || contactValue.length < 5)) {
        res.status(400).json({ error: "Please enter a valid email address." });
        return;
      }
      const pool = getPool();
      await pool.query(
        `INSERT INTO newsletter_subscribers (contact_type, contact_value)
         VALUES ($1, $2)
         ON CONFLICT (contact_value) DO NOTHING`,
        [contactType, contactValue.toLowerCase()]
      );
      res.status(201).json({ ok: true });
    } catch (error) {
      console.error("Newsletter subscribe failed:", error);
      res.status(500).json({ error: "Subscription failed" });
    }
  });
  const uploadDir = path2.resolve(process.cwd(), "public/uploads/products");
  fs2.mkdirSync(uploadDir, { recursive: true });
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path2.extname(file.originalname) || ".jpg";
      const uniqueName = `prod-${Date.now()}-${crypto3.randomBytes(4).toString("hex")}${ext}`;
      cb(null, uniqueName);
    }
  });
  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    // 5MB
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith("image/")) {
        cb(null, true);
      } else {
        cb(new Error("Only image files are allowed."));
      }
    }
  });
  router.post(
    "/admin/upload-image",
    requireAnyPermission("manage_products", "manage_settings"),
    upload.single("image"),
    (req, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: "No image file uploaded." });
          return;
        }
        const imageUrl = `/uploads/products/${req.file.filename}`;
        res.status(201).json({ imageUrl });
      } catch (error) {
        console.error("Image upload failed:", error);
        res.status(500).json({ error: error.message || "Image upload failed" });
      }
    }
  );
  router.get("/site-config", async (_req, res) => {
    try {
      const pool = getPool();
      const [settingsRes, catsRes, brandsRes, pagesRes] = await Promise.all([
        pool.query("SELECT config_json FROM site_settings WHERE id = 1"),
        pool.query("SELECT * FROM categories WHERE is_active = true ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM brands WHERE is_active = true ORDER BY sort_order ASC, id ASC"),
        pool.query(
          "SELECT id, slug, title_ar, title_en, is_published, show_in_footer, sort_order FROM pages WHERE is_published = true ORDER BY sort_order ASC, id ASC"
        )
      ]);
      const rawCfg = parseJsonSafe(settingsRes.rows[0]?.config_json, {});
      const settings = sanitizeSiteSettingsInput(rawCfg, DEFAULT_SITE_SETTINGS);
      res.json({
        settings,
        categories: catsRes.rows,
        brands: brandsRes.rows,
        pages: pagesRes.rows
      });
    } catch (error) {
      console.error("Load site config failed:", error);
      res.status(500).json({ error: "Failed to load site configuration" });
    }
  });
  router.get("/admin/site-settings", requirePermission("manage_settings"), async (_req, res) => {
    try {
      const pool = getPool();
      const settingsRes = await pool.query(
        "SELECT config_json FROM site_settings WHERE id = 1"
      );
      const rawCfg = parseJsonSafe(settingsRes.rows[0]?.config_json, {});
      res.json({ settings: sanitizeSiteSettingsInput(rawCfg, DEFAULT_SITE_SETTINGS) });
    } catch (error) {
      console.error("Get admin site settings failed:", error);
      res.status(500).json({ error: "Failed to load site settings" });
    }
  });
  const updateSiteSettingsHandler = async (req, res) => {
    try {
      const pool = getPool();
      const existingRes = await pool.query(
        "SELECT config_json FROM site_settings WHERE id = 1"
      );
      const current = sanitizeSiteSettingsInput(
        parseJsonSafe(existingRes.rows[0]?.config_json, {}),
        DEFAULT_SITE_SETTINGS
      );
      const nextSettings = sanitizeSiteSettingsInput(req.body?.settings ?? req.body, current);
      await pool.query(
        `INSERT INTO site_settings (id, config_json, updated_at)
         VALUES (1, $1, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE
         SET config_json = EXCLUDED.config_json, updated_at = CURRENT_TIMESTAMP`,
        [JSON.stringify(nextSettings)]
      );
      res.json({ settings: nextSettings });
    } catch (error) {
      console.error("Update site settings failed:", error);
      res.status(500).json({ error: "Failed to update site settings" });
    }
  };
  router.put("/admin/site-settings", requirePermission("manage_settings"), updateSiteSettingsHandler);
  router.patch("/admin/site-settings", requirePermission("manage_settings"), updateSiteSettingsHandler);
  router.get("/categories", async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        "SELECT * FROM categories WHERE is_active = true ORDER BY sort_order ASC, id ASC"
      );
      res.json({ ok: true, categories: result.rows || [] });
    } catch (error) {
      console.error("List categories failed:", error);
      res.status(500).json({ error: "Failed to load categories" });
    }
  });
  router.get(
    "/admin/categories",
    requireAnyPermission("manage_products", "manage_settings"),
    async (_req, res) => {
      try {
        const pool = getPool();
        const [catsRes, productsRes] = await Promise.all([
          pool.query("SELECT * FROM categories ORDER BY sort_order ASC, id ASC"),
          pool.query("SELECT category FROM products")
        ]);
        const countsBySlug = /* @__PURE__ */ new Map();
        for (const p of productsRes.rows || []) {
          const key = String(p.category || "").trim().toLowerCase();
          if (key) countsBySlug.set(key, (countsBySlug.get(key) || 0) + 1);
        }
        const categories = (catsRes.rows || []).map((c) => {
          const slugKey = String(c.slug || "").trim().toLowerCase();
          const filterKey = String(c.filter_category || "").trim().toLowerCase();
          const directCount = countsBySlug.get(slugKey) || 0;
          const fallbackCount = filterKey && filterKey !== slugKey ? countsBySlug.get(filterKey) || 0 : 0;
          return {
            ...c,
            product_count: directCount > 0 ? directCount : fallbackCount
          };
        });
        res.json({ ok: true, categories });
      } catch (error) {
        console.error("Admin categories failed:", error);
        res.status(500).json({ error: "Failed to load categories" });
      }
    }
  );
  router.post(
    "/admin/categories",
    requireAnyPermission("manage_products", "manage_settings"),
    async (req, res) => {
      try {
        const name_ar = sanitizeText(req.body?.name_ar, 120);
        const name_en = sanitizeText(req.body?.name_en, 120) || name_ar;
        const { slug, routePath } = normalizeCategorySlug(req.body?.slug || name_en || name_ar);
        const image_url = sanitizeText(req.body?.image_url, 1e3);
        const filter_category = sanitizeText(req.body?.filter_category, 60) || slug;
        const filter_keywords = sanitizeText(req.body?.filter_keywords, 300);
        const show_in_nav = req.body?.show_in_nav !== false;
        const is_active = req.body?.is_active !== false;
        const sort_order = Math.max(0, Math.round(Number(req.body?.sort_order ?? 10) || 10));
        if (!name_ar) {
          res.status(400).json({ error: "Category Arabic name is required." });
          return;
        }
        const pool = getPool();
        const dup = await pool.query("SELECT id FROM categories WHERE slug = $1", [slug]);
        if (dup.rows.length > 0) {
          res.status(409).json({ error: "Category slug already exists." });
          return;
        }
        const inserted = await pool.query(
          `INSERT INTO categories (slug, route_path, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING *`,
          [slug, routePath, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order]
        );
        res.status(201).json({ ok: true, category: inserted.rows[0] });
      } catch (error) {
        console.error("Create category failed:", error);
        res.status(500).json({ error: "Failed to create category" });
      }
    }
  );
  const updateCategoryHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid category ID" });
        return;
      }
      const pool = getPool();
      const existing = await pool.query("SELECT * FROM categories WHERE id = $1", [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: "Category not found" });
        return;
      }
      const cur = existing.rows[0];
      const name_ar = req.body?.name_ar !== void 0 ? sanitizeText(req.body.name_ar, 120) || cur.name_ar : cur.name_ar;
      const name_en = req.body?.name_en !== void 0 ? sanitizeText(req.body.name_en, 120) || name_ar : cur.name_en;
      const slugObj = req.body?.slug !== void 0 ? normalizeCategorySlug(req.body.slug) : { slug: cur.slug, routePath: cur.route_path };
      if (slugObj.slug !== cur.slug) {
        const dup = await pool.query(
          "SELECT id FROM categories WHERE slug = $1 AND id <> $2",
          [slugObj.slug, id]
        );
        if (dup.rows.length > 0) {
          res.status(409).json({ error: "Another category already uses this slug." });
          return;
        }
      }
      const image_url = req.body?.image_url !== void 0 ? sanitizeText(req.body.image_url, 1e3) : cur.image_url;
      let filter_category = req.body?.filter_category !== void 0 ? sanitizeText(req.body.filter_category, 60) : cur.filter_category;
      if (slugObj.slug !== cur.slug && (!filter_category || filter_category === cur.slug)) {
        filter_category = slugObj.slug;
      }
      const filter_keywords = req.body?.filter_keywords !== void 0 ? sanitizeText(req.body.filter_keywords, 300) : cur.filter_keywords;
      const show_in_nav = typeof req.body?.show_in_nav === "boolean" ? req.body.show_in_nav : cur.show_in_nav;
      const is_active = typeof req.body?.is_active === "boolean" ? req.body.is_active : cur.is_active;
      const sort_order = req.body?.sort_order !== void 0 ? Math.max(0, Math.round(Number(req.body.sort_order) || 0)) : cur.sort_order;
      const updated = await pool.query(
        `UPDATE categories
         SET slug = $1, route_path = $2, name_ar = $3, name_en = $4, image_url = $5,
             filter_category = $6, filter_keywords = $7, show_in_nav = $8, is_active = $9, sort_order = $10
         WHERE id = $11
         RETURNING *`,
        [slugObj.slug, slugObj.routePath, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order, id]
      );
      if (slugObj.slug !== cur.slug) {
        await pool.query("UPDATE products SET category = $1 WHERE LOWER(category) = LOWER($2)", [
          slugObj.slug,
          cur.slug
        ]);
      }
      res.json({ ok: true, category: updated.rows[0] });
    } catch (error) {
      console.error("Update category failed:", error);
      res.status(500).json({ error: "Failed to update category" });
    }
  };
  router.patch("/admin/categories/:id", requireAnyPermission("manage_products", "manage_settings"), updateCategoryHandler);
  router.put("/admin/categories/:id", requireAnyPermission("manage_products", "manage_settings"), updateCategoryHandler);
  router.delete(
    "/admin/categories/:id",
    requireAnyPermission("manage_products", "manage_settings"),
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: "Invalid category ID" });
          return;
        }
        const pool = getPool();
        const existing = await pool.query(
          "SELECT id, slug FROM categories WHERE id = $1",
          [id]
        );
        if (existing.rows.length === 0) {
          res.status(404).json({ error: "Category not found" });
          return;
        }
        const deletedSlug = existing.rows[0].slug;
        await pool.query("DELETE FROM categories WHERE id = $1", [id]);
        const detachedRes = await pool.query(
          "UPDATE products SET category = 'uncategorized' WHERE LOWER(category) = LOWER($1)",
          [deletedSlug]
        );
        res.json({
          ok: true,
          deletedId: id,
          deletedSlug,
          affectedProductsCount: Number(detachedRes.rowCount ?? 0)
        });
      } catch (error) {
        console.error("Delete category failed:", error);
        res.status(500).json({ error: "Failed to delete category" });
      }
    }
  );
  router.get("/brands", async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        "SELECT * FROM brands WHERE is_active = true ORDER BY sort_order ASC, id ASC"
      );
      res.json({ brands: result.rows });
    } catch (error) {
      console.error("List brands failed:", error);
      res.status(500).json({ error: "Failed to load brands" });
    }
  });
  router.get(
    "/admin/brands",
    requireAnyPermission("manage_products", "manage_settings"),
    async (_req, res) => {
      try {
        const pool = getPool();
        const result = await pool.query("SELECT * FROM brands ORDER BY sort_order ASC, id ASC");
        res.json({ brands: result.rows });
      } catch (error) {
        console.error("Admin brands failed:", error);
        res.status(500).json({ error: "Failed to load brands" });
      }
    }
  );
  router.post(
    "/admin/brands",
    requireAnyPermission("manage_products", "manage_settings"),
    async (req, res) => {
      try {
        const name_ar = sanitizeText(req.body?.name_ar, 120);
        const name_en = sanitizeText(req.body?.name_en, 120) || name_ar;
        const { slug, routePath } = normalizeBrandSlug(req.body?.slug || name_en || name_ar);
        const description_ar = sanitizeText(req.body?.description_ar, 400);
        const description_en = sanitizeText(req.body?.description_en, 400) || description_ar;
        const logo_url = sanitizeText(req.body?.logo_url, 1e3);
        const featured_category = sanitizeText(req.body?.featured_category, 60);
        const is_active = req.body?.is_active !== false;
        const sort_order = Math.max(0, Math.round(Number(req.body?.sort_order ?? 10) || 10));
        if (!name_ar) {
          res.status(400).json({ error: "Brand name is required." });
          return;
        }
        const pool = getPool();
        const dup = await pool.query("SELECT id FROM brands WHERE slug = $1", [slug]);
        if (dup.rows.length > 0) {
          res.status(409).json({ error: "Brand slug already exists." });
          return;
        }
        const inserted = await pool.query(
          `INSERT INTO brands (slug, route_path, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING *`,
          [slug, routePath, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order]
        );
        res.status(201).json({ brand: inserted.rows[0] });
      } catch (error) {
        console.error("Create brand failed:", error);
        res.status(500).json({ error: "Failed to create brand" });
      }
    }
  );
  const updateBrandHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid brand ID" });
        return;
      }
      const pool = getPool();
      const existing = await pool.query("SELECT * FROM brands WHERE id = $1", [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: "Brand not found" });
        return;
      }
      const cur = existing.rows[0];
      const name_ar = req.body?.name_ar !== void 0 ? sanitizeText(req.body.name_ar, 120) || cur.name_ar : cur.name_ar;
      const name_en = req.body?.name_en !== void 0 ? sanitizeText(req.body.name_en, 120) || name_ar : cur.name_en;
      const slugObj = req.body?.slug !== void 0 ? normalizeBrandSlug(req.body.slug) : { slug: cur.slug, routePath: cur.route_path };
      const description_ar = req.body?.description_ar !== void 0 ? sanitizeText(req.body.description_ar, 400) : cur.description_ar;
      const description_en = req.body?.description_en !== void 0 ? sanitizeText(req.body.description_en, 400) : cur.description_en;
      const logo_url = req.body?.logo_url !== void 0 ? sanitizeText(req.body.logo_url, 1e3) : cur.logo_url;
      const featured_category = req.body?.featured_category !== void 0 ? sanitizeText(req.body.featured_category, 60) : cur.featured_category;
      const is_active = typeof req.body?.is_active === "boolean" ? req.body.is_active : cur.is_active;
      const sort_order = req.body?.sort_order !== void 0 ? Math.max(0, Math.round(Number(req.body.sort_order) || 0)) : cur.sort_order;
      const updated = await pool.query(
        `UPDATE brands
         SET slug = $1, route_path = $2, name_ar = $3, name_en = $4, description_ar = $5,
             description_en = $6, logo_url = $7, featured_category = $8, is_active = $9, sort_order = $10
         WHERE id = $11
         RETURNING *`,
        [slugObj.slug, slugObj.routePath, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order, id]
      );
      res.json({ brand: updated.rows[0] });
    } catch (error) {
      console.error("Update brand failed:", error);
      res.status(500).json({ error: "Failed to update brand" });
    }
  };
  router.patch("/admin/brands/:id", requireAnyPermission("manage_products", "manage_settings"), updateBrandHandler);
  router.put("/admin/brands/:id", requireAnyPermission("manage_products", "manage_settings"), updateBrandHandler);
  router.delete(
    "/admin/brands/:id",
    requireAnyPermission("manage_products", "manage_settings"),
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: "Invalid brand ID" });
          return;
        }
        const pool = getPool();
        const deleted = await pool.query("DELETE FROM brands WHERE id = $1 RETURNING id", [id]);
        if (deleted.rows.length === 0) {
          res.status(404).json({ error: "Brand not found" });
          return;
        }
        res.json({ ok: true, deletedId: id });
      } catch (error) {
        console.error("Delete brand failed:", error);
        res.status(500).json({ error: "Failed to delete brand" });
      }
    }
  );
  router.get("/pages", async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        "SELECT id, slug, title_ar, title_en, is_published, show_in_footer, sort_order FROM pages WHERE is_published = true ORDER BY sort_order ASC, id ASC"
      );
      res.json({ pages: result.rows });
    } catch (error) {
      console.error("List pages failed:", error);
      res.status(500).json({ error: "Failed to load pages" });
    }
  });
  router.get("/pages/:slug", async (req, res) => {
    try {
      const slug = normalizePageSlug(req.params.slug);
      const pool = getPool();
      const result = await pool.query("SELECT * FROM pages WHERE slug = $1 LIMIT 1", [slug]);
      const row = result.rows[0];
      if (!row) {
        res.status(404).json({ error: "Page not found" });
        return;
      }
      const isStaffAdmin = req.authUser?.role === "admin" || req.authUser?.role === "staff";
      if (!row.is_published && !isStaffAdmin) {
        res.status(404).json({ error: "Page not found" });
        return;
      }
      res.json({
        page: {
          ...row,
          blocks: parseJsonSafe(row.blocks_json, [])
        }
      });
    } catch (error) {
      console.error("Get page failed:", error);
      res.status(500).json({ error: "Failed to load page" });
    }
  });
  router.get("/admin/pages", requirePermission("manage_settings"), async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query("SELECT * FROM pages ORDER BY sort_order ASC, id ASC");
      res.json({
        pages: result.rows.map((r) => ({
          ...r,
          blocks: parseJsonSafe(r.blocks_json, [])
        }))
      });
    } catch (error) {
      console.error("Admin pages failed:", error);
      res.status(500).json({ error: "Failed to load admin pages" });
    }
  });
  router.post("/admin/pages", requirePermission("manage_settings"), async (req, res) => {
    try {
      const title_ar = sanitizeText(req.body?.title_ar, 160);
      const title_en = sanitizeText(req.body?.title_en, 160) || title_ar;
      const slug = normalizePageSlug(req.body?.slug || title_en || title_ar);
      const blocks = sanitizePageBlocks(req.body?.blocks);
      const is_published = req.body?.is_published !== false;
      const show_in_footer = req.body?.show_in_footer !== false;
      const sort_order = Math.max(0, Math.round(Number(req.body?.sort_order ?? 10) || 10));
      if (!title_ar) {
        res.status(400).json({ error: "Page Arabic title is required." });
        return;
      }
      const pool = getPool();
      const dup = await pool.query("SELECT id FROM pages WHERE slug = $1", [slug]);
      if (dup.rows.length > 0) {
        res.status(409).json({ error: "A page with this slug already exists." });
        return;
      }
      const inserted = await pool.query(
        `INSERT INTO pages (slug, title_ar, title_en, blocks_json, is_published, show_in_footer, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [slug, title_ar, title_en, JSON.stringify(blocks), is_published, show_in_footer, sort_order]
      );
      const row = inserted.rows[0];
      res.status(201).json({ page: { ...row, blocks } });
    } catch (error) {
      console.error("Create page failed:", error);
      res.status(500).json({ error: "Failed to create page" });
    }
  });
  const updatePageHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid page ID" });
        return;
      }
      const pool = getPool();
      const existing = await pool.query("SELECT * FROM pages WHERE id = $1", [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: "Page not found" });
        return;
      }
      const cur = existing.rows[0];
      const title_ar = req.body?.title_ar !== void 0 ? sanitizeText(req.body.title_ar, 160) || cur.title_ar : cur.title_ar;
      const title_en = req.body?.title_en !== void 0 ? sanitizeText(req.body.title_en, 160) || title_ar : cur.title_en;
      const slug = req.body?.slug !== void 0 ? normalizePageSlug(req.body.slug) : cur.slug;
      const blocks = req.body?.blocks !== void 0 ? sanitizePageBlocks(req.body.blocks) : parseJsonSafe(cur.blocks_json, []);
      const is_published = typeof req.body?.is_published === "boolean" ? req.body.is_published : cur.is_published;
      const show_in_footer = typeof req.body?.show_in_footer === "boolean" ? req.body.show_in_footer : cur.show_in_footer;
      const sort_order = req.body?.sort_order !== void 0 ? Math.max(0, Math.round(Number(req.body.sort_order) || 0)) : cur.sort_order;
      const updated = await pool.query(
        `UPDATE pages
         SET slug = $1, title_ar = $2, title_en = $3, blocks_json = $4,
             is_published = $5, show_in_footer = $6, sort_order = $7, updated_at = CURRENT_TIMESTAMP
         WHERE id = $8
         RETURNING *`,
        [slug, title_ar, title_en, JSON.stringify(blocks), is_published, show_in_footer, sort_order, id]
      );
      const row = updated.rows[0];
      res.json({ page: { ...row, blocks } });
    } catch (error) {
      console.error("Update page failed:", error);
      res.status(500).json({ error: "Failed to update page" });
    }
  };
  router.patch("/admin/pages/:id", requirePermission("manage_settings"), updatePageHandler);
  router.put("/admin/pages/:id", requirePermission("manage_settings"), updatePageHandler);
  router.delete("/admin/pages/:id", requirePermission("manage_settings"), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid page ID" });
        return;
      }
      const pool = getPool();
      const deleted = await pool.query("DELETE FROM pages WHERE id = $1 RETURNING id", [id]);
      if (deleted.rows.length === 0) {
        res.status(404).json({ error: "Page not found" });
        return;
      }
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error("Delete page failed:", error);
      res.status(500).json({ error: "Failed to delete page" });
    }
  });
  router.get("/push/vapid-public-key", async (_req, res) => {
    try {
      const { publicKey } = await getOrCreateVapidKeys();
      res.json({ publicKey });
    } catch (error) {
      console.error("Failed to get VAPID public key:", error);
      res.status(500).json({ error: "Failed to load Web Push key" });
    }
  });
  router.post("/push/subscribe", async (req, res) => {
    try {
      const endpoint = sanitizeText(req.body?.endpoint, 1e3);
      const p256dh = sanitizeText(req.body?.keys?.p256dh || req.body?.p256dh, 300);
      const auth = sanitizeText(req.body?.keys?.auth || req.body?.auth, 300);
      const chatRoomCode = sanitizeText(req.body?.chatRoomCode, 64);
      if (!endpoint || !p256dh || !auth) {
        res.status(400).json({ error: "Valid push subscription payload is required." });
        return;
      }
      const pool = getPool();
      let resolvedRole = "customer";
      let userId = req.authUser?.userId ?? null;
      if (userId) {
        const uRes = await pool.query(
          "SELECT role, is_active FROM users WHERE id = $1",
          [userId]
        );
        const u = uRes.rows[0];
        if (u && u.is_active !== false) {
          resolvedRole = u.role;
        } else {
          userId = null;
        }
      }
      await pool.query(
        `INSERT INTO push_subscriptions (user_id, role, chat_room_code, endpoint, p256dh, auth)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (endpoint) DO UPDATE
         SET user_id = EXCLUDED.user_id,
             role = EXCLUDED.role,
             chat_room_code = COALESCE(NULLIF(EXCLUDED.chat_room_code, ''), push_subscriptions.chat_room_code),
             p256dh = EXCLUDED.p256dh,
             auth = EXCLUDED.auth`,
        [userId, resolvedRole, chatRoomCode, endpoint, p256dh, auth]
      );
      res.status(201).json({ ok: true, role: resolvedRole });
    } catch (error) {
      console.error("Push subscribe failed:", error);
      res.status(500).json({ error: "Failed to save push subscription" });
    }
  });
  router.post("/push/unsubscribe", async (req, res) => {
    try {
      const endpoint = sanitizeText(req.body?.endpoint, 1e3);
      if (!endpoint) {
        res.status(400).json({ error: "Subscription endpoint required." });
        return;
      }
      const pool = getPool();
      await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [endpoint]);
      res.json({ ok: true });
    } catch (error) {
      console.error("Push unsubscribe failed:", error);
      res.status(500).json({ error: "Failed to unsubscribe" });
    }
  });
  router.get("/notifications/poll", async (req, res) => {
    try {
      const pool = getPool();
      const roomCode = sanitizeText(req.query.roomCode, 64);
      let isAdminOrStaff = false;
      if (req.authUser?.userId) {
        const uRes = await pool.query(
          "SELECT role, is_active FROM users WHERE id = $1",
          [req.authUser.userId]
        );
        const u = uRes.rows[0];
        if (u && u.is_active !== false && (u.role === "admin" || u.role === "staff")) {
          isAdminOrStaff = true;
        }
      }
      if (isAdminOrStaff) {
        const notifsRes = await pool.query(
          `SELECT * FROM notifications
           WHERE target_role = 'admin_staff'
           ORDER BY id DESC
           LIMIT 30`
        );
        const unreadCount = notifsRes.rows.filter((n) => !n.is_read).length;
        res.json({ notifications: notifsRes.rows, unreadCount });
        return;
      }
      if (req.authUser?.userId || roomCode) {
        const notifsRes = await pool.query(
          `SELECT * FROM notifications
           WHERE target_role = 'customer'
             AND (($1::integer IS NOT NULL AND target_user_id = $1) OR ($2 <> '' AND target_room_code = $2))
           ORDER BY id DESC
           LIMIT 25`,
          [req.authUser?.userId ?? null, roomCode]
        );
        const unreadCount = notifsRes.rows.filter((n) => !n.is_read).length;
        res.json({ notifications: notifsRes.rows, unreadCount });
        return;
      }
      res.json({ notifications: [], unreadCount: 0 });
    } catch (error) {
      console.error("Notification poll failed:", error);
      res.status(500).json({ error: "Failed to poll notifications" });
    }
  });
  router.post("/notifications/read", async (req, res) => {
    try {
      const pool = getPool();
      const roomCode = sanitizeText(req.body?.roomCode, 64);
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0) : [];
      let isAdminOrStaff = false;
      if (req.authUser?.userId) {
        const uRes = await pool.query(
          "SELECT role, is_active FROM users WHERE id = $1",
          [req.authUser.userId]
        );
        const u = uRes.rows[0];
        if (u && u.is_active !== false && (u.role === "admin" || u.role === "staff")) {
          isAdminOrStaff = true;
        }
      }
      if (isAdminOrStaff) {
        if (ids.length > 0) {
          await pool.query(
            `UPDATE notifications SET is_read = true WHERE target_role = 'admin_staff' AND id = ANY($1::int[])`,
            [ids]
          );
        } else {
          await pool.query(`UPDATE notifications SET is_read = true WHERE target_role = 'admin_staff'`);
        }
        res.json({ ok: true });
        return;
      }
      if (req.authUser?.userId || roomCode) {
        if (ids.length > 0) {
          await pool.query(
            `UPDATE notifications SET is_read = true
             WHERE target_role = 'customer' AND id = ANY($1::int[])
               AND (($2::integer IS NOT NULL AND target_user_id = $2) OR ($3 <> '' AND target_room_code = $3))`,
            [ids, req.authUser?.userId ?? null, roomCode]
          );
        } else {
          await pool.query(
            `UPDATE notifications SET is_read = true
             WHERE target_role = 'customer'
               AND (($1::integer IS NOT NULL AND target_user_id = $1) OR ($2 <> '' AND target_room_code = $2))`,
            [req.authUser?.userId ?? null, roomCode]
          );
        }
      }
      res.json({ ok: true });
    } catch (error) {
      console.error("Mark notifications read failed:", error);
      res.status(500).json({ error: "Failed to update notifications" });
    }
  });
  router.post("/admin/push/test", requireStaffOrAdmin, async (req, res) => {
    try {
      const titleAr = sanitizeText(req.body?.titleAr, 120) || "\u062A\u0646\u0628\u064A\u0647 \u062A\u062C\u0631\u064A\u0628\u064A \u0645\u0646 PC Zone Store";
      const bodyAr = sanitizeText(req.body?.bodyAr, 240) || "\u062A\u0645 \u062A\u0641\u0639\u064A\u0644 \u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u0644\u0648\u064A\u0628 \u0627\u0644\u0641\u0648\u0631\u064A\u0629 \u0628\u0646\u062C\u0627\u062D \u0641\u064A \u0627\u0644\u0645\u062A\u062C\u0631 \u0648\u0644\u0648\u062D\u0629 \u0627\u0644\u0625\u062F\u0627\u0631\u0629.";
      const id = await createAndDispatchNotification({
        targetRole: "admin_staff",
        eventType: "test",
        titleAr,
        titleEn: "Test Web Push Notification",
        bodyAr,
        bodyEn: "Web Push notifications are active and connected.",
        linkUrl: "/admin"
      });
      res.status(201).json({ ok: true, notificationId: id });
    } catch (error) {
      console.error("Test push failed:", error);
      res.status(500).json({ error: "Failed to send test notification" });
    }
  });
  const paymentsUploadDir = path2.resolve(process.cwd(), "public/uploads/payments");
  fs2.mkdirSync(paymentsUploadDir, { recursive: true });
  const paymentsStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, paymentsUploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path2.extname(file.originalname) || ".jpg";
      const uniqueName = `pay-${Date.now()}-${crypto3.randomBytes(4).toString("hex")}${ext}`;
      cb(null, uniqueName);
    }
  });
  const uploadPaymentProof = multer({
    storage: paymentsStorage,
    limits: { fileSize: 10 * 1024 * 1024 },
    // 10MB
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith("image/")) {
        cb(null, true);
      } else {
        cb(new Error("Only image files are allowed."));
      }
    }
  });
  router.post("/upload-payment-proof", uploadPaymentProof.single("screenshot"), (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: "No screenshot file uploaded." });
        return;
      }
      const screenshotUrl = `/uploads/payments/${req.file.filename}`;
      res.status(201).json({ screenshotUrl });
    } catch (error) {
      console.error("Payment proof upload failed:", error);
      res.status(500).json({ error: error.message || "Payment proof upload failed" });
    }
  });
  router.use((err, _req, res, next) => {
    if (err) {
      console.error("API router error:", err);
      const status = typeof err.status === "number" ? err.status : 400;
      res.status(status).json({ error: err.message || "Request failed" });
      return;
    }
    next();
  });
  router.use((_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });
  return router;
}

// server.ts
var __dirname = path3.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT || 3e3);
var entryScript = path3.basename(process.argv[1] || "").toLowerCase();
var isBundledServer = entryScript === "server.mjs" || entryScript === "app.js";
var isProduction = process.env.NODE_ENV === "production" || isBundledServer;
var activeHttpServer = null;
var shuttingDown = false;
async function startServer() {
  const app = express2();
  const httpServer = http.createServer(app);
  activeHttpServer = httpServer;
  app.set("trust proxy", 1);
  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  app.use(
    cors({
      origin: allowedOrigin ? (origin, callback) => {
        if (!origin || origin === allowedOrigin) callback(null, true);
        else callback(new Error("Not allowed by CORS"));
      } : true,
      credentials: true
    })
  );
  app.use(express2.json({ limit: "1mb" }));
  app.use((err, _req, res, next) => {
    if (err && err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "Invalid JSON request body." });
      return;
    }
    next(err);
  });
  app.use("/uploads", express2.static(path3.resolve(__dirname, "public/uploads")));
  app.use("/uploads", (_req, res) => {
    res.status(404).json({ error: "Uploaded file not found" });
  });
  app.use("/brands", express2.static(path3.resolve(__dirname, "public/brands")));
  app.use("/api", createApiRouter());
  app.use("/api/*", (req, res) => {
    res.status(404).json({ error: "API endpoint not found", path: req.originalUrl });
  });
  app.use("/api", (err, req, res, _next) => {
    const status = Number(err.status || err.statusCode || 500);
    const message = err.message || "Internal Server Error";
    console.error(`[PC Zone Store] API Error on ${req.method} ${req.originalUrl}:`, err);
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  });
  if (!isProduction) {
    const viteModule = "vite";
    const hmrDisabled = process.env.DISABLE_HMR === "true";
    const { createServer: createViteServer } = await import(viteModule);
    const vite = await createViteServer({
      plugins: [
        {
          name: "safe-vite-client-ws-send",
          transform(code, id) {
            if (id.includes("vite/dist/client/client.mjs")) {
              let out = code.replace(
                "ws.send(JSON.stringify(data));",
                "if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));"
              );
              if (hmrDisabled) {
                out = out.replace(
                  "transport.connect(createHMRHandler(handleMessage));",
                  "/* HMR disabled: skip WebSocket connect */"
                );
              }
              return out;
            }
          }
        }
      ],
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ...hmrDisabled ? { hmr: false, ws: false } : { ws: { server: httpServer } }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(__dirname, "dist");
    const publicHtmlDir = path3.resolve(__dirname, "public_html");
    const staticDir = fs3.existsSync(path3.join(distDir, "index.html")) ? distDir : fs3.existsSync(path3.join(publicHtmlDir, "index.html")) ? publicHtmlDir : distDir;
    if (fs3.existsSync(staticDir)) {
      app.use(
        express2.static(staticDir, {
          setHeaders: (res, filePath) => {
            const base = path3.basename(filePath);
            if (base === "index.html" || base === "sw.js" || base === "push-sw.js" || base === "registerSW.js" || base === "manifest.webmanifest" || base === "manifest.json") {
              res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            }
          }
        })
      );
      app.get("*", (req, res) => {
        if (req.path.startsWith("/api/") || req.path === "/api") {
          res.status(404).json({ error: "API endpoint not found" });
          return;
        }
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.sendFile(path3.join(staticDir, "index.html"));
      });
    }
  }
  await ensureInitialized();
  await seedDatabase();
  httpServer.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `[PC Zone Store] Port ${PORT} is already in use. Passenger/cPanel restart should release the old worker automatically.`
      );
      process.exitCode = 1;
      return;
    }
    console.error("[PC Zone Store] HTTP server error:", err);
  });
  await new Promise((resolve) => {
    httpServer.listen(PORT, "0.0.0.0", () => {
      const mode = isUsingMemoryFallback() ? "Preview In-Memory PostgreSQL Engine (configure DB_HOST/DATABASE_URL for external PostgreSQL)" : "Connected to External PostgreSQL";
      console.log(`PC Zone Store server listening on http://0.0.0.0:${PORT} [${mode}]`);
      resolve();
    });
  });
}
function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (activeHttpServer) {
    activeHttpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 3e3).unref();
  } else {
    console.log(`Received ${signal}, exiting cleanly.`);
    process.exit(0);
  }
}
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
