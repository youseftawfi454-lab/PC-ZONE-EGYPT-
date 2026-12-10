import pg from 'pg';
import { newDb } from 'pg-mem';

export interface DbQueryResult<T = any> {
  rows: T[];
  rowCount: number | null;
}

export interface DbPool {
  query<T = any>(text: string, params?: unknown[]): Promise<DbQueryResult<T>>;
}

let poolInstance: DbPool | null = null;
let usingMemoryFallback = false;

export function isUsingMemoryFallback(): boolean {
  return usingMemoryFallback;
}

export function resetPoolForTests(): void {
  poolInstance = null;
  usingMemoryFallback = false;
  schemaInitialized = false;
  initPromise = null;
}

export function getPool(): DbPool {
  if (poolInstance) return poolInstance;

  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
  const hasHostVars = Boolean(
    (process.env.DB_HOST && process.env.DB_HOST.trim()) ||
      (process.env.PGHOST && process.env.PGHOST.trim())
  );

  if (hasDatabaseUrl || hasHostVars) {
    const useSsl = process.env.DB_SSL === 'true';
    const pgPool = hasDatabaseUrl
      ? new pg.Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          max: 10,
          connectionTimeoutMillis: 15000,
        })
      : new pg.Pool({
          host: process.env.DB_HOST || process.env.PGHOST || 'localhost',
          port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
          database: process.env.DB_NAME || process.env.PGDATABASE || 'betarstore_db',
          user: process.env.DB_USER || process.env.PGUSER || 'postgres',
          password: process.env.DB_PASSWORD || process.env.PGPASSWORD || '',
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          max: 10,
          connectionTimeoutMillis: 15000,
        });

    pgPool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err);
    });

    poolInstance = pgPool as unknown as DbPool;
    usingMemoryFallback = false;
    return poolInstance;
  }

  // Preview / local test fallback using pg-mem (executes real PostgreSQL SQL syntax)
  const memDb = newDb({ autoCreateForeignKeyIndices: true, noAstCoverageCheck: true });
  const { Pool: MemPool } = memDb.adapters.createPg();
  const memPool = new MemPool();
  poolInstance = memPool as unknown as DbPool;
  usingMemoryFallback = true;
  return poolInstance;
}

export const SCHEMA_STATEMENTS = [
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
  )`,
];

let schemaInitialized = false;
let initPromise: Promise<void> | null = null;

export async function initializeDatabase(): Promise<void> {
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

export async function ensureInitialized(): Promise<void> {
  if (!schemaInitialized) {
    await initializeDatabase();
  }
}
