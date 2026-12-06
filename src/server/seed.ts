import bcrypt from 'bcryptjs';
import { getPool, initializeDatabase } from './db.ts';
import { estimateHardwareBenchmark } from '../shared/benchmarkLogic.ts';

export const SEED_PRODUCTS = [
  {
    sku: 'BS-LOQ-15IRX11',
    name_en: 'Lenovo LOQ Essential 15IRX11 - Intel Core i7-13650HX, 16GB DDR5 RAM, 512GB SSD, NVIDIA RTX 5050 8GB, 15.6" FHD IPS 144Hz',
    name_ar: 'Lenovo LOQ Essential 15IRX11 - Intel Core i7-13650HX، رام 16GB DDR5، هارد 512GB SSD، كارت شاشة RTX 5050 8GB، شاشة 15.6" FHD IPS 144Hz',
    specs_en: 'Intel Core i7-13650HX · 16GB DDR5 · 512GB NVMe · RTX 5050 8GB · 15.6" 144Hz',
    specs_ar: 'معالج Core i7-13650HX · رام 16 جيجا DDR5 · هارد 512 جيجا NVMe · كارت RTX 5050 8 جيجا · شاشة 144Hz',
    category: 'laptops',
    brand: 'Lenovo',
    condition: 'New',
    model_tag: 'LOQ-15IRX11',
    price_egp: 68500,
    in_stock: true,
    customizable: true,
    image_url: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg',
    featured: true,
    cpu: 'Intel Core i7-13650HX',
    gpu: 'NVIDIA RTX 5050 8GB',
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 144,
  },
  {
    sku: 'BS-ROG-G16-5070TI',
    name_en: 'ASUS ROG Strix G16 - AMD Ryzen 9 8940HX, 16GB DDR5 RAM, 1TB SSD, NVIDIA RTX 5070 Ti 12GB, 16" WUXGA IPS 165Hz',
    name_ar: 'ASUS ROG Strix G16 - معالج Ryzen 9 8940HX، رام 16GB DDR5، هارد 1TB SSD، كارت RTX 5070 Ti 12GB، شاشة 16" WUXGA 165Hz',
    specs_en: 'AMD Ryzen 9 8940HX · 16GB DDR5 · 1TB NVMe · RTX 5070 Ti 12GB · 16" 165Hz',
    specs_ar: 'معالج Ryzen 9 8940HX · رام 16 جيجا DDR5 · هارد 1 تيرا NVMe · كارت RTX 5070 Ti 12 جيجا · 165Hz',
    category: 'laptops',
    brand: 'Asus',
    condition: 'New',
    model_tag: 'G16',
    price_egp: 117500,
    in_stock: true,
    customizable: true,
    image_url: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg',
    featured: true,
    cpu: 'AMD Ryzen 9 8940HX',
    gpu: 'NVIDIA RTX 5070 Ti 12GB',
    ram_gb: 16,
    storage_gb: 1024,
    refresh_hz: 165,
  },
  {
    sku: 'BS-LOQ-15IRX10',
    name_en: 'Lenovo LOQ 15IRX10 - Intel Core i7-14700HX, 16GB DDR5 RAM, 1TB SSD, NVIDIA RTX 5060 8GB, 15.6" FHD IPS 144Hz',
    name_ar: 'Lenovo LOQ 15IRX10 - Intel Core i7-14700HX، رام 16GB DDR5، هارد 1TB SSD، كارت RTX 5060 8GB، شاشة 15.6" 144Hz',
    specs_en: 'Intel Core i7-14700HX · 16GB DDR5 · 1TB SSD · RTX 5060 8GB · 15.6" FHD 144Hz',
    specs_ar: 'معالج Core i7-14700HX · رام 16 جيجا DDR5 · هارد 1 تيرا SSD · كارت RTX 5060 8 جيجا · شاشة 144Hz',
    category: 'laptops',
    brand: 'Lenovo',
    condition: 'New',
    model_tag: '15IRX10',
    price_egp: 76900,
    in_stock: true,
    customizable: true,
    image_url: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg',
    featured: true,
    cpu: 'Intel Core i7-14700HX',
    gpu: 'NVIDIA RTX 5060 8GB',
    ram_gb: 16,
    storage_gb: 1024,
    refresh_hz: 144,
  },
  {
    sku: 'BS-LAT-5430',
    name_en: 'Dell Latitude 5430 Business - Intel Core i5-1245U, 16GB DDR4 RAM, 512GB NVMe SSD, 14" FHD IPS',
    name_ar: 'Dell Latitude 5430 للأعمال - Intel Core i5-1245U، رام 16GB DDR4، هارد 512GB NVMe، شاشة 14" FHD IPS',
    specs_en: 'Intel Core i5-1245U · 16GB RAM · 512GB NVMe · 14" FHD Anti-Glare',
    specs_ar: 'معالج Core i5-1245U · رام 16 جيجا · هارد 512 جيجا NVMe · شاشة 14 بوصة FHD',
    category: 'laptops',
    brand: 'Dell',
    condition: 'Used',
    model_tag: '5430',
    price_egp: 22500,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/business_laptop_studio_1796425694502.jpg',
    featured: false,
    cpu: 'Intel Core i5-1245U',
    gpu: 'Intel Iris Xe Graphics',
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 60,
  },
  {
    sku: 'BS-TC-M900-I5',
    name_en: 'Lenovo ThinkCentre M900 Tower - Intel Core i5-6500, 8GB DDR4 RAM, 256GB SSD',
    name_ar: 'Lenovo ThinkCentre M900 Tower - معالج Intel Core i5-6500، رام 8GB DDR4، هارد 256GB SSD',
    specs_en: 'Intel Core i5-6500 · 8GB DDR4 · 256GB SSD · Intel HD Graphics',
    specs_ar: 'معالج Core i5-6500 · رام 8 جيجا DDR4 · هارد 256 جيجا SSD · كارت مدمج',
    category: 'desktops',
    brand: 'Lenovo',
    condition: 'Used',
    model_tag: 'M900',
    price_egp: 5750,
    in_stock: true,
    customizable: true,
    image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
    featured: true,
    cpu: 'Intel Core i5-6500',
    gpu: 'Intel HD Graphics 530',
    ram_gb: 8,
    storage_gb: 256,
    refresh_hz: 60,
  },
  {
    sku: 'BS-OPTI-7070-I7',
    name_en: 'Dell OptiPlex 7070 Tower - Intel Core i7-9700, 16GB DDR4 RAM, 512GB NVMe SSD',
    name_ar: 'Dell OptiPlex 7070 Tower - معالج Intel Core i7-9700، رام 16GB DDR4، هارد 512GB NVMe',
    specs_en: 'Intel Core i7-9700 · 16GB DDR4 · 512GB NVMe · Dual DisplayPort',
    specs_ar: 'معالج Core i7-9700 · رام 16 جيجا DDR4 · هارد 512 جيجا NVMe · مخارج متعددة',
    category: 'desktops',
    brand: 'Dell',
    condition: 'Used',
    model_tag: '7070',
    price_egp: 13900,
    in_stock: true,
    customizable: true,
    image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
    featured: false,
    cpu: 'Intel Core i7-9700',
    gpu: 'Intel UHD Graphics 630',
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 60,
  },
  {
    sku: 'BS-HP-Z4G4-WS',
    name_en: 'HP Z4 G4 Workstation - Intel Xeon W-2135, 32GB ECC RAM, 1TB NVMe SSD, NVIDIA Quadro P4000 8GB',
    name_ar: 'HP Z4 G4 وركستيشن - معالج Intel Xeon W-2135، رام 32GB ECC، هارد 1TB NVMe، كارت Quadro P4000 8GB',
    specs_en: 'Intel Xeon W-2135 · 32GB ECC · 1TB NVMe · Quadro P4000 8GB · 750W PSU',
    specs_ar: 'معالج Xeon W-2135 · رام 32 جيجا ECC · هارد 1 تيرا NVMe · كارت كوادرو P4000 8 جيجا',
    category: 'workstations',
    brand: 'HP',
    condition: 'Used',
    model_tag: 'Z4-G4',
    price_egp: 34500,
    in_stock: true,
    customizable: true,
    image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
    featured: true,
    cpu: 'Intel Xeon W-2135',
    gpu: 'NVIDIA Quadro P4000 8GB',
    ram_gb: 32,
    storage_gb: 1024,
    refresh_hz: 60,
  },
  {
    sku: 'BS-DELL-5490-AIO',
    name_en: 'Dell OptiPlex 5490 All-in-One - Intel Core i5-11500, 16GB DDR4, 512GB SSD, 23.8" FHD IPS',
    name_ar: 'Dell OptiPlex 5490 الكل في واحد - Core i5-11500، رام 16GB، هارد 512GB SSD، شاشة 23.8" FHD IPS',
    specs_en: '23.8" FHD IPS · Intel Core i5-11500 · 16GB DDR4 · 512GB NVMe · Pop-up Webcam',
    specs_ar: 'شاشة 23.8 بوصة FHD IPS · معالج Core i5-11500 · رام 16 جيجا · هارد 512 جيجا NVMe',
    category: 'all_in_one',
    brand: 'Dell',
    condition: 'Used',
    model_tag: '5490-AIO',
    price_egp: 24900,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/monitor_ips_studio_1796425695687.jpg',
    featured: false,
    cpu: 'Intel Core i5-11500',
    gpu: 'Intel UHD Graphics 750',
    ram_gb: 16,
    storage_gb: 512,
    refresh_hz: 60,
  },
  {
    sku: 'BS-FUJITSU-B24-8',
    name_en: 'Fujitsu B24-8 TE Pro - 23.8" Full HD 1920x1080 IPS Monitor, Ergonomic Stand, DisplayPort & HDMI',
    name_ar: 'شاشة Fujitsu B24-8 TE Pro - مقاس 23.8" دقة Full HD IPS، قاعدة متحركة بالكامل، DisplayPort و HDMI',
    specs_en: '23.8" FHD 1920x1080 · IPS Panel · Height/Pivot Stand · DisplayPort / DVI / USB Hub',
    specs_ar: '23.8 بوصة FHD 1920x1080 · بانل IPS · قاعدة متحركة · منافذ DisplayPort و USB Hub',
    category: 'monitors',
    brand: 'Fujitsu',
    condition: 'Used',
    model_tag: 'B24-8',
    price_egp: 4200,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/monitor_ips_studio_1796425695687.jpg',
    featured: true,
    cpu: '23.8" FHD IPS Panel',
    gpu: 'DisplayPort / HDMI',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 60,
  },
  {
    sku: 'BS-DELL-P2422H',
    name_en: 'Dell P2422H 24" Full HD IPS Monitor - Ultra-Thin Bezel, 60Hz, ComfortView Plus, HDMI & DP',
    name_ar: 'شاشة Dell P2422H مقاس 24 بوصة FHD IPS - حواف نحيفة، حماية للعين، منافذ HDMI و DisplayPort',
    specs_en: '24" FHD IPS · 99% sRGB · ComfortView Plus · HDMI / DP / VGA / 4x USB 3.2',
    specs_ar: '24 بوصة FHD IPS · ألوان 99% sRGB · حماية العين · منافذ HDMI و DP',
    category: 'monitors',
    brand: 'Dell',
    condition: 'New',
    model_tag: 'P2422H',
    price_egp: 7850,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/monitor_ips_studio_1796425695687.jpg',
    featured: false,
    cpu: '24" FHD IPS 99% sRGB',
    gpu: 'HDMI / DisplayPort',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 60,
  },
  {
    sku: 'BS-MSI-RTX4060',
    name_en: 'MSI GeForce RTX 4060 VENTUS 2X BLACK 8GB OC GDDR6 Graphics Card',
    name_ar: 'كارت شاشة MSI GeForce RTX 4060 VENTUS 2X BLACK 8GB OC GDDR6',
    specs_en: 'NVIDIA RTX 4060 · 8GB GDDR6 · Dual Fan TORX 4.0 · PCIe 4.0 · HDMI 2.1a & 3x DP',
    specs_ar: 'كارت شاشة RTX 4060 · ذاكرة 8 جيجا GDDR6 · تبريد ثنائي · مخارج HDMI و DisplayPort',
    category: 'hardware',
    brand: 'MSI',
    condition: 'New',
    model_tag: 'RTX-4060',
    price_egp: 17900,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: true,
    cpu: 'PCIe 4.0 x8',
    gpu: 'NVIDIA RTX 4060 8GB',
    ram_gb: 8,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'BS-LEXAR-NS100-256',
    name_en: 'Lexar NS100 256GB 2.5" SATA III Internal Solid State Drive (520MB/s Read)',
    name_ar: 'هارد SSD داخلي Lexar NS100 مساحة 256GB SATA III 2.5 بوصة (سرعة قراءة 520MB/s)',
    specs_en: '256GB Capacity · 2.5" SATA III 6Gb/s · Up to 520MB/s Read · Shock & Vibration Resistant',
    specs_ar: 'مساحة 256 جيجا · SATA III 6Gb/s · سرعة قراءة حتى 520 ميجا/ث · ضمان 3 سنوات',
    category: 'hardware',
    brand: 'Lexar',
    condition: 'New',
    model_tag: 'LNS100-256GB',
    price_egp: 1650,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'SATA III 6Gb/s',
    gpu: '',
    ram_gb: 0,
    storage_gb: 256,
    refresh_hz: 0,
  },
  {
    sku: 'BS-LOGI-MK540',
    name_en: 'Logitech MK540 Advanced Wireless Keyboard and Mouse Combo - Arabic/English Layout',
    name_ar: 'طقم كيبورد وماوس لاسلكي Logitech MK540 Advanced - عربي / إنجليزي أصلي',
    specs_en: '2.4GHz Unifying Wireless · Full-Size Palm Rest · Precision Mouse · 36-Month Battery',
    specs_ar: 'اتصال لاسلكي 2.4GHz · مسند لليد · ماوس مريح دقيق · بطارية تدوم طويلاً',
    category: 'accessories',
    brand: 'Logitech',
    condition: 'New',
    model_tag: 'MK540',
    price_egp: 2950,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/accessories_combo_studio_1796425695844.jpg',
    featured: true,
    cpu: '',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'BS-LOGI-MX-COMBO',
    name_en: 'Logitech MX Keys S + MX Master 3S Wireless Productivity Combo - Graphite',
    name_ar: 'طقم احترافي Logitech MX Keys S + MX Master 3S لاسلكي - رمادي جرافيت',
    specs_en: 'Smart Backlit Keys · MagSpeed Scroll Wheel · Multi-Device Bluetooth & Logi Bolt',
    specs_ar: 'إضاءة ذكية للمفاتيح · ماوس احترافي 8000 DPI · اتصال متعدد الأجهزة بلوتوث و USB',
    category: 'accessories',
    brand: 'Logitech',
    condition: 'New',
    model_tag: 'MX-COMBO',
    price_egp: 8900,
    in_stock: false,
    customizable: false,
    image_url: '/src/assets/images/accessories_combo_studio_1796425695844.jpg',
    featured: false,
    cpu: '',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
];

let seeded = false;
let seedPromise: Promise<void> | null = null;

export async function seedDatabase(): Promise<void> {
  if (seeded) return;
  if (seedPromise) return seedPromise;
  seedPromise = runSeedDatabase();
  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}

async function runSeedDatabase(): Promise<void> {
  if (seeded) return;
  await initializeDatabase();
  const pool = getPool();

  const existingCount = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM products');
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
        specs_en: p.specs_en,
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
          bench.performance_tier,
        ]
      );
    }
  } else {
    // Safely backfill any existing rows created prior to benchmark columns
    const unbenchmarked = await pool.query<any>(
      'SELECT id, sku, category, name_en, specs_en, cpu, gpu, ram_gb, storage_gb, refresh_hz FROM products WHERE benchmark_score IS NULL OR benchmark_score = 0'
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
        specs_en: row.specs_en,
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
          row.id,
        ]
      );
    }
  }

  // Permanently seed & enforce primary store admin account
  const primaryAdminEmail = 'youseftawfi454@gmail.com';
  const primaryAdminHash = await bcrypt.hash('yousef67890', 10);
  await pool.query(
    `INSERT INTO users (name, phone, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, $4, 'admin', true)
     ON CONFLICT (email) DO UPDATE
     SET name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         role = 'admin',
         is_active = true`,
    ['Primary Admin', '01000000000', primaryAdminEmail, primaryAdminHash]
  );

  // If ADMIN_EMAIL and ADMIN_PASSWORD are provided via environment variables, ensure admin user exists
  const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD || '';
  const envAdminName = (process.env.ADMIN_NAME || 'Store Admin').trim();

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
      [envAdminName, '01000000000', envAdminEmail, hash]
    );
  }

  // Optional STAFF_EMAIL / STAFF_PASSWORD environment seed for support & operations staff
  const envStaffEmail = (process.env.STAFF_EMAIL || '').trim().toLowerCase();
  const envStaffPassword = process.env.STAFF_PASSWORD || '';
  const envStaffName = (process.env.STAFF_NAME || 'Support Staff').trim();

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
      [envStaffName, '01000000001', envStaffEmail, hash]
    );
  }

  // Seed default active payment methods (InstaPay, Visa & Mastercard, Cash on Delivery) — Mobile Wallets removed
  await pool.query("DELETE FROM payment_methods WHERE code = 'mobile_wallet'");
  const existingPayMethods = await pool.query<{ count: string }>(
    'SELECT COUNT(*) AS count FROM payment_methods'
  );
  if (Number(existingPayMethods.rows[0]?.count ?? 0) === 0) {
    const instapayHandle = process.env.INSTAPAY_HANDLE || 'pczonestore@instapay';
    const defaultMethods = [
      {
        code: 'instapay',
        name_en: 'InstaPay',
        name_ar: 'إنستاباي (InstaPay)',
        description_en: 'Instant IPA bank transfer',
        description_ar: 'تحويل فوري عبر إنستاباي',
        instructions_en: 'Transfer to our InstaPay handle below, enter your sender account name, and attach the transfer screenshot.',
        instructions_ar: 'قم بالتحويل على حساب إنستاباي أدناه وأدخل اسم حسابك وأرفق سكرين التحويل.',
        account_label_en: 'InstaPay Handle (IPA)',
        account_label_ar: 'حساب إنستاباي للتحويل',
        account_value: instapayHandle,
        icon_type: 'instapay',
        requires_sender_name: true,
        requires_sender_phone: false,
        requires_tx_ref: false,
        requires_screenshot: true,
        is_active: true,
        sort_order: 1,
      },
      {
        code: 'visa_mastercard',
        name_en: 'Visa & Mastercard',
        name_ar: 'فيزا وماستركارد',
        description_en: 'Bank Card · POS / Payment Link',
        description_ar: 'بطاقة بنكية (Visa / Mastercard)',
        instructions_en: 'Pay securely using your Visa or Mastercard debit/credit card. Enter cardholder name and last 4 digits for order verification.',
        instructions_ar: 'ادفع بأمان ببطاقة فيزا أو ماستركارد. أدخل اسم حامل البطاقة وآخر 4 أرقام لتأكيد الطلب.',
        account_label_en: 'Accepted Cards',
        account_label_ar: 'البطاقات المقبولة',
        account_value: 'VISA / MASTERCARD (EGP)',
        icon_type: 'card',
        requires_sender_name: true,
        requires_sender_phone: false,
        requires_tx_ref: false,
        requires_screenshot: false,
        is_active: true,
        sort_order: 2,
      },
      {
        code: 'cod',
        name_en: 'Cash on Delivery',
        name_ar: 'الدفع عند الاستلام',
        description_en: 'Pay cash to courier',
        description_ar: 'نقداً عند استلام الطلب',
        instructions_en: 'Inspect your order on delivery before paying cash to the courier.',
        instructions_ar: 'يمكنك فحص الجهاز والتأكد من مطابقته للمواصفات قبل الدفع نقداً للمندوب.',
        account_label_en: '',
        account_label_ar: '',
        account_value: '',
        icon_type: 'cod',
        requires_sender_name: false,
        requires_sender_phone: false,
        requires_tx_ref: false,
        requires_screenshot: false,
        is_active: true,
        sort_order: 3,
      },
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
          m.sort_order,
        ]
      );
    }
  }

  // Seed one welcome chat room if none exist so admin inbox isn't bare on first inspection
  const chatCount = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM chat_rooms');
  if (Number(chatCount.rows[0]?.count ?? 0) === 0) {
    const roomInsert = await pool.query<{ id: number }>(
      `INSERT INTO chat_rooms (room_code, customer_name, customer_phone, status)
       VALUES ($1, $2, $3, 'open') RETURNING id`,
      ['ROOM-DEMO-1', 'أحمد محمود', '01012345678']
    );
    const roomId = roomInsert.rows[0]?.id;
    if (roomId) {
      await pool.query(
        `INSERT INTO chat_messages (room_id, sender_type, sender_name, message_text)
         VALUES ($1, 'customer', 'أحمد محمود', 'السلام عليكم، هل لابتوب Lenovo LOQ متوفر مع التوصيل للقاهرة؟')`,
        [roomId]
      );
      await pool.query(
        `INSERT INTO chat_messages (room_id, sender_type, sender_name, message_text)
         VALUES ($1, 'staff', 'فريق PC Zone Store', 'وعليكم السلام! نعم متوفر حالياً والتوصيل للقاهرة خلال 24 ساعة مجاناً للطلبات فوق 25,000 جنيه.')`,
        [roomId]
      );
    }
  }

  seeded = true;
}

export function resetSeedStateForTests(): void {
  seeded = false;
  seedPromise = null;
}
