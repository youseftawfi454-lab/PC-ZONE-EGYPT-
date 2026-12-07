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
import crypto2 from "node:crypto";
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
    last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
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
  const combinedText = `${input.name_en || ""} ${input.specs_en || ""}`.trim();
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
    refresh_hz: 144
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
          sku, name_en, name_ar, specs_en, specs_ar, category, brand,
          condition, model_tag, price_egp, in_stock, customizable, image_url, featured,
          cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score, gaming_score,
          productivity_score, performance_tier
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
        ON CONFLICT (sku) DO NOTHING`,
        [
          p.sku,
          p.name_en,
          p.name_ar,
          p.specs_en,
          p.specs_ar,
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
         VALUES ($1, 'staff', '\u0641\u0631\u064A\u0642 PC Zone Store', '\u0648\u0639\u0644\u064A\u0643\u0645 \u0627\u0644\u0633\u0644\u0627\u0645! \u0646\u0639\u0645 \u0645\u062A\u0648\u0641\u0631 \u062D\u0627\u0644\u064A\u0627\u064B \u0648\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0644\u0644\u0642\u0627\u0647\u0631\u0629 \u062E\u0644\u0627\u0644 24 \u0633\u0627\u0639\u0629 \u0645\u062C\u0627\u0646\u0627\u064B \u0644\u0644\u0637\u0644\u0628\u0627\u062A \u0641\u0648\u0642 25,000 \u062C\u0646\u064A\u0647.')`,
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

// src/server/routes.ts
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
      const canChat = perms.manage_chat;
      const canProducts = perms.manage_products;
      const canCustomers = perms.view_customers;
      const [productsRes, ordersRes, chatsRes, customersRes] = await Promise.all([
        pool.query(
          `SELECT COUNT(*) AS count,
                  SUM(CASE WHEN in_stock = false THEN 1 ELSE 0 END) AS out_of_stock
           FROM products`
        ),
        canOrders ? pool.query("SELECT id, order_code, customer_name, status, total_egp, created_at FROM orders ORDER BY created_at DESC LIMIT 30") : Promise.resolve({ rows: [] }),
        canChat ? pool.query("SELECT id, room_code, customer_name, status, last_message_at FROM chat_rooms ORDER BY last_message_at DESC LIMIT 20") : Promise.resolve({ rows: [] }),
        canCustomers ? pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'") : Promise.resolve({ rows: [{ count: "0" }] })
      ]);
      const pendingOrders = ordersRes.rows.filter((o) => o.status === "pending");
      const shippingOrders = ordersRes.rows.filter((o) => o.status === "shipped" || o.status === "confirmed");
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
          titleAr: `\u0645\u062D\u0627\u062F\u062B\u0629 \u0645\u0641\u062A\u0648\u062D\u0629: ${c.customer_name}`,
          titleEn: `Open chat: ${c.customer_name}`,
          subtitleAr: c.room_code,
          subtitleEn: c.room_code,
          targetTab: "chat",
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
        summary: {
          totalProducts: Number(productsRes.rows[0]?.count ?? 0),
          outOfStockCount,
          pendingOrdersCount: pendingOrders.length,
          shippingOrdersCount: shippingOrders.length,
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
      if (category && category !== "all" && VALID_CATEGORIES.has(category)) {
        params.push(category);
        conditions.push(`category = $${params.length}`);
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
        `SELECT id, sku, name_en, name_ar, specs_en, specs_ar, category, brand, condition,
                model_tag, price_egp, in_stock, customizable, image_url, featured,
                cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score,
                gaming_score, productivity_score, performance_tier, created_at
         FROM products ${whereClause}
         ORDER BY featured DESC, id ASC`,
        params
      );
      res.json({ products: result.rows });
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
      res.json({ product: result.rows[0] });
    } catch (error) {
      console.error("Get product failed:", error);
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });
  const createProductHandler = async (req, res) => {
    try {
      const name_en = sanitizeText(req.body?.name_en, 240);
      const name_ar = sanitizeText(req.body?.name_ar, 240) || name_en;
      const specs_en = sanitizeText(req.body?.specs_en, 300);
      const specs_ar = sanitizeText(req.body?.specs_ar, 300) || specs_en;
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
      const sku = sanitizeText(req.body?.sku, 40) || `BS-${Date.now().toString(36).toUpperCase()}-${crypto2.randomBytes(2).toString("hex").toUpperCase()}`;
      if (!name_en || !VALID_CATEGORIES.has(category) || !brand || !Number.isFinite(price_egp) || price_egp <= 0) {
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
        specs_en: specs_en || name_en
      });
      const manualBench = clampBenchScore(req.body?.benchmark_score);
      const manualGaming = clampBenchScore(req.body?.gaming_score);
      const manualProd = clampBenchScore(req.body?.productivity_score);
      const requestedTier = sanitizeText(req.body?.performance_tier, 30);
      const benchmark_score = manualBench ?? estimated.benchmark_score;
      const gaming_score = manualGaming ?? estimated.gaming_score;
      const productivity_score = manualProd ?? estimated.productivity_score;
      const performance_tier = VALID_TIERS.has(requestedTier) ? requestedTier : getTierFromScore(benchmark_score);
      const pool = getPool();
      const inserted = await pool.query(
        `INSERT INTO products (
          sku, name_en, name_ar, specs_en, specs_ar, category, brand,
          condition, model_tag, price_egp, in_stock, customizable, image_url, featured,
          cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score,
          gaming_score, productivity_score, performance_tier
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
        RETURNING *`,
        [
          sku,
          name_en,
          name_ar,
          specs_en || name_en,
          specs_ar || name_ar,
          category,
          brand,
          condition,
          model_tag || brand.toUpperCase(),
          price_egp,
          in_stock,
          customizable,
          image_url,
          featured,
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
      res.status(201).json({ product: inserted.rows[0] });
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
      const specs_en = req.body?.specs_en ? sanitizeText(req.body.specs_en, 300) : current.specs_en;
      const specs_ar = req.body?.specs_ar ? sanitizeText(req.body.specs_ar, 300) : current.specs_ar;
      const brand = req.body?.brand ? sanitizeText(req.body.brand, 60) : current.brand;
      const model_tag = req.body?.model_tag !== void 0 ? sanitizeText(req.body.model_tag, 40) : current.model_tag;
      const category = req.body?.category && VALID_CATEGORIES.has(req.body.category) ? req.body.category : current.category;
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
        specs_en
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
      const updated = await pool.query(
        `UPDATE products
         SET in_stock = $1, price_egp = $2, name_en = $3, name_ar = $4,
             specs_en = $5, specs_ar = $6, category = $7, condition = $8,
             brand = $9, model_tag = $10, customizable = $11, image_url = $12,
             cpu = $13, gpu = $14, ram_gb = $15, storage_gb = $16, refresh_hz = $17,
             benchmark_score = $18, gaming_score = $19, productivity_score = $20, performance_tier = $21
         WHERE id = $22
         RETURNING *`,
        [
          in_stock,
          price_egp,
          name_en,
          name_ar,
          specs_en,
          specs_ar,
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
      res.json({ product: updated.rows[0] });
    } catch (error) {
      console.error("Update product failed:", error);
      res.status(500).json({ error: "Failed to update product" });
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
      const orderCode = `PZ-${Date.now().toString().slice(-6)}-${crypto2.randomInt(100, 999)}`;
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
      res.json({ order: updated.rows[0] });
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
        roomCode = roomCode || `ROOM-${crypto2.randomBytes(4).toString("hex").toUpperCase()}`;
        const createdRoom = await pool.query(
          `INSERT INTO chat_rooms (room_code, user_id, customer_name, customer_phone, status)
           VALUES ($1, $2, $3, $4, 'open')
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
      await pool.query(
        "UPDATE chat_rooms SET last_message_at = CURRENT_TIMESTAMP, status = $1 WHERE id = $2",
        [requestedSenderType === "customer" ? "open" : room.status, room.id]
      );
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
      const uniqueName = `prod-${Date.now()}-${crypto2.randomBytes(4).toString("hex")}${ext}`;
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
  router.post("/admin/upload-image", requirePermission("manage_products"), upload.single("image"), (req, res) => {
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
  });
  const paymentsUploadDir = path2.resolve(process.cwd(), "public/uploads/payments");
  fs2.mkdirSync(paymentsUploadDir, { recursive: true });
  const paymentsStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, paymentsUploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path2.extname(file.originalname) || ".jpg";
      const uniqueName = `pay-${Date.now()}-${crypto2.randomBytes(4).toString("hex")}${ext}`;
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
    const { createServer: createViteServer } = await import(viteModule);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer }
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
            if (base === "index.html" || base === "sw.js" || base === "registerSW.js" || base === "manifest.webmanifest" || base === "manifest.json") {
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
