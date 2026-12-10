import bcrypt from 'bcryptjs';
import { getPool, initializeDatabase } from './db.ts';
import { estimateHardwareBenchmark } from '../shared/benchmarkLogic.ts';
import { DEFAULT_SITE_SETTINGS, type PageBlock } from '../shared/siteConfig.ts';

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
    spec_rows: [
      { id: 'loq-1', label_ar: 'السلسلة', label_en: 'Series', value_ar: 'Lenovo LOQ Essential 15 (الجيل 13)', value_en: 'Lenovo LOQ Essential 15 (13th Gen)' },
      { id: 'loq-2', label_ar: 'المعالج', label_en: 'Processor', value_ar: 'Intel® Core™ i7-13650HX (14 نواة / 20 مسار)', value_en: 'Intel® Core™ i7-13650HX (14 Cores / 20 Threads)' },
      { id: 'loq-3', label_ar: 'الذاكرة العشوائية', label_en: 'Memory', value_ar: '16GB DDR5-4800 MT/s', value_en: '16GB DDR5-4800 MT/s' },
      { id: 'loq-4', label_ar: 'كارت الشاشة', label_en: 'Graphics', value_ar: 'NVIDIA® GeForce RTX™ 5050 8GB GDDR6', value_en: 'NVIDIA® GeForce RTX™ 5050 8GB GDDR6' },
      { id: 'loq-5', label_ar: 'الشاشة', label_en: 'Display', value_ar: '15.6 بوصة FHD IPS بمعدل تحديث 144Hz', value_en: '15.6" FHD IPS 144Hz Anti-Glare' },
      { id: 'loq-6', label_ar: 'التخزين', label_en: 'Storage', value_ar: '512GB M.2 PCIe Gen4 NVMe SSD', value_en: '512GB M.2 PCIe Gen4 NVMe SSD' },
    ],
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
  {
    sku: 'CPU-INTEL-14400F',
    name_en: 'Intel Core i5-14400F 10-Core Desktop Processor LGA1700 (Supports DDR5 & DDR4)',
    name_ar: 'معالج Intel Core i5-14400F للديسكتوب LGA1700 (يدعم DDR5 و DDR4)',
    specs_en: 'Intel Core i5-14400F · 10 Cores / 16 Threads · LGA1700 · DDR5 / DDR4 Support',
    specs_ar: 'معالج انتل الجيل 14 · 10 أنوية · سوكيت LGA1700 · يدعم رام DDR5 و DDR4',
    category: 'cpus',
    brand: 'Intel',
    condition: 'New',
    model_tag: '14400F',
    price_egp: 9450,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'Intel Core i5-14400F',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
    spec_rows: [
      { id: 'i5-1', label_ar: 'السلسلة', label_en: 'Series', value_ar: 'معالجات Intel® Core™ i5 (الجيل 14)', value_en: 'Intel® Core™ i5 Processors (14th Gen)' },
      { id: 'i5-2', label_ar: 'رقم المعالج', label_en: 'Processor Number', value_ar: 'i5-14400F', value_en: 'i5-14400F' },
      { id: 'i5-3', label_ar: 'سوكيت المعالج', label_en: 'CPU Socket', value_ar: 'FCLGA1700', value_en: 'FCLGA1700' },
      { id: 'i5-4', label_ar: 'إجمالي الأنوية', label_en: 'Total Cores', value_ar: '10 أنوية (6 أداء + 4 كفاءة)', value_en: '10 (6P + 4E)' },
      { id: 'i5-5', label_ar: 'إجمالي المسارات', label_en: 'Total Threads', value_ar: '16 مسار', value_en: '16' },
      { id: 'i5-6', label_ar: 'الكاش', label_en: 'Cache', value_ar: '20 MB Intel® Smart Cache', value_en: '20 MB Intel® Smart Cache' },
      { id: 'i5-7', label_ar: 'التردد الأساسي', label_en: 'Base Clock', value_ar: 'P-core: 2.5 GHz / E-core: 1.8 GHz', value_en: 'P-core: 2.5 GHz / E-core: 1.8 GHz' },
      { id: 'i5-8', label_ar: 'أقصى تردد تربو', label_en: 'Max Turbo Frequency', value_ar: '4.7 GHz', value_en: '4.7 GHz' },
      { id: 'i5-9', label_ar: 'استهلاك الطاقة (TDP)', label_en: 'TDP', value_ar: '65 W (أقصى طاقة تربو 148 W)', value_en: '65 W (Max Turbo Power 148 W)' },
      { id: 'i5-10', label_ar: 'أنواع الذاكرة المدعومة', label_en: 'Memory Types', value_ar: 'حتى DDR5 4800 MT/s أو DDR4 3200 MT/s', value_en: 'Up to DDR5 4800 MT/s, Up to DDR4 3200 MT/s' },
      { id: 'i5-11', label_ar: 'إصدار PCI Express', label_en: 'PCI Express Version', value_ar: 'PCIe 5.0 و 4.0', value_en: 'PCIe 5.0 and 4.0' },
    ],
  },
  {
    sku: 'CPU-AMD-R5-5600',
    name_en: 'AMD Ryzen 5 5600 6-Core Desktop Processor AM4 DDR4',
    name_ar: 'معالج AMD Ryzen 5 5600 للديسكتوب سوكيت AM4 DDR4',
    specs_en: 'AMD Ryzen 5 5600 · 6 Cores / 12 Threads · Up to 4.4GHz · AM4 DDR4',
    specs_ar: 'معالج رايزن 5 5600 · 6 أنوية / 12 مسار · منصة AM4 DDR4',
    category: 'cpus',
    brand: 'AMD',
    condition: 'New',
    model_tag: 'R5-5600',
    price_egp: 6850,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'AMD Ryzen 5 5600',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'CPU-INTEL-14700',
    name_en: 'Intel Core i7-14700 Desktop Processor LGA1700',
    name_ar: 'معالج Intel Core i7-14700 للديسكتوب LGA1700',
    specs_en: 'Intel Core i7-14700 · 20 Cores · LGA1700 · PCIe 5.0 and 4.0',
    specs_ar: 'معالج انتل i7-14700 · 20 أنوية · سوكيت LGA1700',
    category: 'cpus',
    brand: 'Intel',
    condition: 'New',
    model_tag: 'i7-14700',
    price_egp: 19500,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: true,
    cpu: 'Intel Core i7-14700',
    gpu: 'Intel UHD Graphics 770',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
    spec_rows: [
      { id: 'i7-1', label_ar: 'السلسلة / الجيل', label_en: 'Series', value_ar: 'الجيل الرابع عشر (14th Gen)', value_en: 'Intel® Core™ i7 Processors (14th Gen)' },
      { id: 'i7-2', label_ar: 'رقم المعالج', label_en: 'Processor Number', value_ar: 'i7-14700', value_en: 'i7-14700' },
      { id: 'i7-3', label_ar: 'مقبس المعالج', label_en: 'CPU Socket', value_ar: 'FCLGA1700', value_en: 'FCLGA1700' },
      { id: 'i7-4', label_ar: 'إصدار PCI Express', label_en: 'PCI Express Version', value_ar: 'PCIe 5.0 و 4.0', value_en: 'PCIe 5.0 and 4.0' },
      { id: 'i7-5', label_ar: 'إجمالي الأنوية', label_en: 'Total Cores', value_ar: '20 أنوية', value_en: '20' },
    ],
  },
  {
    sku: 'CPU-AMD-7800X3D',
    name_en: 'AMD Ryzen 7 7800X3D 8-Core Desktop Processor AM5',
    name_ar: 'معالج AMD Ryzen 7 7800X3D للديسكتوب AM5',
    specs_en: 'AMD Ryzen 7 7800X3D · 8 Cores / 16 Threads · AM5 · 96MB Cache',
    specs_ar: 'معالج رايزن 7 7800X3D · 8 أنوية · سوكيت AM5 · كاش 96 ميجا',
    category: 'cpus',
    brand: 'AMD',
    condition: 'New',
    model_tag: '7800X3D',
    price_egp: 22900,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: true,
    cpu: 'AMD Ryzen 7 7800X3D',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'MB-MSI-B760M-DDR5',
    name_en: 'MSI PRO B760M-A WIFI Intel LGA1700 DDR5 Motherboard',
    name_ar: 'لوحة أم MSI PRO B760M-A WIFI انتل LGA1700 رام DDR5',
    specs_en: 'Intel LGA1700 · 4x DDR5 Slots · PCIe 4.0 · Dual M.2 NVMe · Wi-Fi 6E',
    specs_ar: 'لوحة أم انتل LGA1700 · 4 سلوت DDR5 · منفذين NVMe وواي فاي 6E',
    category: 'hardware',
    brand: 'MSI',
    condition: 'New',
    model_tag: 'B760M-A-DDR5',
    price_egp: 8650,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'Intel LGA1700 B760 DDR5',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'MB-ASUS-B550M-DDR4',
    name_en: 'ASUS PRIME B550M-K AMD AM4 DDR4 Motherboard',
    name_ar: 'لوحة أم ASUS PRIME B550M-K AMD AM4 رام DDR4',
    specs_en: 'AMD AM4 · DDR4 Support · Dual M.2 · PCIe 4.0 · Micro-ATX Motherboard',
    specs_ar: 'لوحة أم AMD AM4 · تدعم رام DDR4 · منفذين M.2',
    category: 'hardware',
    brand: 'ASUS',
    condition: 'New',
    model_tag: 'B550M-K',
    price_egp: 5400,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'AMD AM4 B550 DDR4',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'MB-H81-DDR3',
    name_en: 'MSI H81M-P33 Intel LGA1150 DDR3 Budget Motherboard',
    name_ar: 'لوحة أم اقتصادية MSI H81M-P33 انتل LGA1150 رام DDR3',
    specs_en: 'Intel LGA1150 · 2x DDR3 Slots · SATA III · USB 3.0 Motherboard',
    specs_ar: 'لوحة أم اقتصادية انتل · تدعم رام DDR3',
    category: 'hardware',
    brand: 'MSI',
    condition: 'Used',
    model_tag: 'H81M-DDR3',
    price_egp: 2250,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'Intel LGA1150 H81 DDR3',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'RAM-LEXAR-16GB-DDR5',
    name_en: 'Lexar THOR 16GB (1x16GB) DDR5 5600MHz Desktop RAM Memory',
    name_ar: 'رام كمبيوتر Lexar THOR 16GB DDR5 5600MHz',
    specs_en: '16GB DDR5 Desktop Memory · 5600MHz · Aluminum Heatsink · UDIMM',
    specs_ar: 'رام 16 جيجا DDR5 للديسكتوب بسرعة 5600MHz مع مشتت حراري',
    category: 'hardware',
    brand: 'Lexar',
    condition: 'New',
    model_tag: 'DDR5-16G',
    price_egp: 3150,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'DDR5 5600MHz',
    gpu: '',
    ram_gb: 16,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'RAM-KINGSTON-16GB-DDR4',
    name_en: 'Kingston FURY Beast 16GB DDR4 3200MHz Desktop RAM Memory',
    name_ar: 'رام كمبيوتر Kingston FURY Beast 16GB DDR4 3200MHz',
    specs_en: '16GB DDR4 Desktop Memory · 3200MHz · CL16 · Intel XMP & AMD Ryzen Ready',
    specs_ar: 'رام 16 جيجا DDR4 للديسكتوب بسرعة 3200MHz',
    category: 'hardware',
    brand: 'Kingston',
    condition: 'New',
    model_tag: 'DDR4-16G',
    price_egp: 2150,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'DDR4 3200MHz',
    gpu: '',
    ram_gb: 16,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'RAM-KINGSTON-8GB-DDR3',
    name_en: 'Kingston ValueRAM 8GB DDR3 1600MHz Desktop Memory RAM',
    name_ar: 'رام كمبيوتر Kingston 8GB DDR3 1600MHz',
    specs_en: '8GB DDR3 Desktop RAM · 1600MHz · UDIMM',
    specs_ar: 'رام 8 جيجا DDR3 للأجهزة المكتبية',
    category: 'hardware',
    brand: 'Kingston',
    condition: 'Used',
    model_tag: 'DDR3-8G',
    price_egp: 750,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'DDR3 1600MHz',
    gpu: '',
    ram_gb: 8,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'GPU-MSI-RTX3060-12G',
    name_en: 'MSI GeForce RTX 3060 VENTUS 2X 12GB GDDR6 Graphics Card',
    name_ar: 'كارت شاشة MSI GeForce RTX 3060 VENTUS 2X 12GB GDDR6',
    specs_en: 'NVIDIA RTX 3060 · 12GB GDDR6 · Dual Fan · PCIe 4.0 Graphics Card',
    specs_ar: 'كارت شاشة RTX 3060 · ذاكرة 12 جيجا GDDR6 · تبريد ثنائي',
    category: 'hardware',
    brand: 'MSI',
    condition: 'New',
    model_tag: 'RTX-3060-12G',
    price_egp: 14900,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: true,
    cpu: 'PCIe 4.0',
    gpu: 'NVIDIA RTX 3060 12GB',
    ram_gb: 12,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'SSD-WD-1TB-NVME',
    name_en: 'Western Digital WD Blue SN580 1TB M.2 NVMe PCIe 4.0 SSD',
    name_ar: 'هارد WD Blue SN580 مساحة 1 تيرا M.2 NVMe فائق السرعة',
    specs_en: '1TB NVMe M.2 2280 · PCIe Gen4 · Up to 4150MB/s Read',
    specs_ar: 'هارد 1 تيرا M.2 NVMe سرعة حتى 4150MB/s',
    category: 'hardware',
    brand: 'Western Digital',
    condition: 'New',
    model_tag: 'SN580-1TB',
    price_egp: 3450,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: 'PCIe 4.0 NVMe',
    gpu: '',
    ram_gb: 0,
    storage_gb: 1024,
    refresh_hz: 0,
  },
  {
    sku: 'PSU-MSI-650W',
    name_en: 'MSI MAG A650BN 650W 80+ Bronze Power Supply Unit (PSU)',
    name_ar: 'باور سبلاي MSI MAG A650BN بقدرة 650W معتمد 80+ Bronze',
    specs_en: '650W Real Wattage · 80 Plus Bronze Certified · Active PFC · 120mm Low-Noise Fan',
    specs_ar: 'باور سبلاي 650 وات فعلي · كفاءة 80+ برونز · مروحة هادئة',
    category: 'hardware',
    brand: 'MSI',
    condition: 'New',
    model_tag: 'A650BN',
    price_egp: 3100,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    featured: false,
    cpu: '650W 80+ Bronze',
    gpu: '',
    ram_gb: 0,
    storage_gb: 0,
    refresh_hz: 0,
  },
  {
    sku: 'CASE-PCZ-ATX-RGB',
    name_en: 'MSI MAG FORGE 112R Tempered Glass Mid-Tower Gaming PC Case (4x ARGB Fans)',
    name_ar: 'كيسة كمبيوتر قيمنج MSI MAG FORGE 112R زجاج مقوى + 4 مراوح ARGB',
    specs_en: 'Mid-Tower ATX / Micro-ATX Chassis · 4x ARGB Cooling Fans · Mesh Airflow Front',
    specs_ar: 'كيسة Mid-Tower تدعم ATX و mATX · 4 مراوح ARGB · تهوية ممتازة',
    category: 'hardware',
    brand: 'MSI',
    condition: 'New',
    model_tag: 'FORGE-112R',
    price_egp: 3650,
    in_stock: true,
    customizable: false,
    image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
    featured: false,
    cpu: 'ATX Mid-Tower Case',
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
          JSON.stringify((p as any).spec_rows || []),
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
    // Safely backfill spec_rows on key seeded products if currently empty
    for (const p of SEED_PRODUCTS) {
      const seedRows = (p as any).spec_rows;
      if (Array.isArray(seedRows) && seedRows.length > 0) {
        await pool.query(
          `UPDATE products SET spec_rows = $1 WHERE sku = $2 AND (spec_rows IS NULL OR spec_rows = '' OR spec_rows = '[]')`,
          [JSON.stringify(seedRows), p.sku]
        );
      }
    }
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

  // Seed default dynamic categories (only if empty)
  const existingCats = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM categories');
  if (Number(existingCats.rows[0]?.count ?? 0) === 0) {
    const defaultCats = [
      { slug: 'laptops', route_path: '/category/laptops', name_ar: 'أجهزة اللابتوب', name_en: 'Laptops', image_url: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg', filter_category: 'laptops', filter_keywords: '', sort_order: 1 },
      { slug: 'desktops', route_path: '/category/desktops', name_ar: 'تجميعات الديسكتوب', name_en: 'Desktop PCs', image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg', filter_category: 'desktops', filter_keywords: '', sort_order: 2 },
      { slug: 'cpus', route_path: '/category/cpus', name_ar: 'المعالجات (CPUs)', name_en: 'Processors (CPUs)', image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg', filter_category: 'cpus', filter_keywords: 'processor,cpu,core i,ryzen,xeon,معالج,بروسيسور', sort_order: 3 },
      { slug: 'vga', route_path: '/category/vga', name_ar: 'كروت الشاشة', name_en: 'Graphics Cards (VGA)', image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg', filter_category: 'vga', filter_keywords: 'rtx,gtx,radeon,quadro,graphics card,كارت شاشة,gpu', sort_order: 4 },
      { slug: 'workstations', route_path: '/category/workstations', name_ar: 'أجهزة الوركستيشن', name_en: 'Workstations', image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg', filter_category: 'workstations', filter_keywords: '', sort_order: 5 },
      { slug: 'all_in_one', route_path: '/category/all_in_one', name_ar: 'الكل في واحد (AIO)', name_en: 'All-in-One', image_url: '/src/assets/images/monitor_ips_studio_1796425695687.jpg', filter_category: 'all_in_one', filter_keywords: '', sort_order: 6 },
      { slug: 'monitors', route_path: '/category/monitors', name_ar: 'الشاشات', name_en: 'Monitors', image_url: '/src/assets/images/monitor_ips_studio_1796425695687.jpg', filter_category: 'monitors', filter_keywords: '', sort_order: 7 },
      { slug: 'hardware', route_path: '/category/hardware', name_ar: 'مكونات الهاردوير', name_en: 'PC Hardware', image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg', filter_category: 'hardware', filter_keywords: '', sort_order: 8 },
      { slug: 'accessories', route_path: '/category/accessories', name_ar: 'الإكسسوارات', name_en: 'Accessories', image_url: '/src/assets/images/accessories_combo_studio_1796425695844.jpg', filter_category: 'accessories', filter_keywords: '', sort_order: 9 },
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

  // Ensure cpus category exists even on pre-existing database
  await pool.query(
    `INSERT INTO categories (slug, route_path, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order)
     VALUES ('cpus', '/category/cpus', 'المعالجات (CPUs)', 'Processors (CPUs)', '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg', 'cpus', 'processor,cpu,core i,ryzen,xeon,معالج,بروسيسور', true, true, 3)
     ON CONFLICT (slug) DO NOTHING`
  );

  // Seed default brands (only if empty)
  const existingBrands = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM brands');
  if (Number(existingBrands.rows[0]?.count ?? 0) === 0) {
    const defaultBrands = [
      { slug: 'lenovo', route_path: '/mark/lenovo', name_ar: 'لينوفو (Lenovo)', name_en: 'Lenovo', description_ar: 'أجهزة لابتوب LOQ للألعاب وأجهزة ThinkCentre للأعمال بضمان شامل.', description_en: 'Lenovo LOQ gaming laptops and ThinkCentre business desktops.', logo_url: '/brands/lenovo.png', featured_category: 'laptops', sort_order: 1 },
      { slug: 'dell', route_path: '/mark/dell', name_ar: 'ديل (Dell)', name_en: 'Dell', description_ar: 'لابتوب Latitude وشاشات UltraSharp وأجهزة OptiPlex الاحترافية.', description_en: 'Dell Latitude, OptiPlex & IPS Monitors.', logo_url: '/brands/dell.png', featured_category: 'desktops', sort_order: 2 },
      { slug: 'hp', route_path: '/mark/hp', name_ar: 'إتش بي (HP)', name_en: 'HP', description_ar: 'محطات عمل HP Z-Series للرندر والتصميم الهندسي.', description_en: 'HP Z-Series Workstations & Business PCs.', logo_url: '/brands/hp.png', featured_category: 'workstations', sort_order: 3 },
      { slug: 'asus', route_path: '/mark/asus', name_ar: 'أسوس (ASUS)', name_en: 'ASUS', description_ar: 'سلسلة ROG Strix للألعاب ولوحات أم PRIME المتطورة.', description_en: 'ASUS ROG Strix laptops & PRIME motherboards.', logo_url: '/brands/asus.png', featured_category: 'laptops', sort_order: 4 },
      { slug: 'msi', route_path: '/mark/msi', name_ar: 'إم إس آي (MSI)', name_en: 'MSI', description_ar: 'كروت شاشة RTX ولوحات أم وكيسات وباور سبلاي MSI.', description_en: 'MSI GeForce RTX GPUs, motherboards & gaming cases.', logo_url: '/brands/msi.png', featured_category: 'hardware', sort_order: 5 },
      { slug: 'wd', route_path: '/mark/wd', name_ar: 'ويسترن ديجيتال (WD)', name_en: 'Western Digital', description_ar: 'وحدات تخزين NVMe و SSD عالية الاعتمادية.', description_en: 'WD Blue & Black NVMe SSD storage.', logo_url: '/brands/wd.png', featured_category: 'hardware', sort_order: 6 },
      { slug: 'lexar', route_path: '/mark/lexar', name_ar: 'ليكسار (Lexar)', name_en: 'Lexar', description_ar: 'رامات DDR5 و DDR4 وأقراص SSD فائقة السرعة.', description_en: 'Lexar DDR5 RAM and SATA/NVMe SSDs.', logo_url: '/brands/lexar.png', featured_category: 'hardware', sort_order: 7 },
      { slug: 'logitech', route_path: '/mark/logitech', name_ar: 'لوجيتك (Logitech)', name_en: 'Logitech', description_ar: 'ماوس وكيبورد وإكسسوارات ألعاب وأعمال أصلية.', description_en: 'Logitech wireless keyboards, mice & peripherals.', logo_url: '/brands/logitech.jpeg', featured_category: 'accessories', sort_order: 8 },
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

  // Seed default site_settings row (id = 1)
  const existingSettings = await pool.query<{ config_json: string }>(
    'SELECT config_json FROM site_settings WHERE id = 1'
  );
  if (existingSettings.rows.length === 0 || !existingSettings.rows[0].config_json || existingSettings.rows[0].config_json === '{}') {
    await pool.query(
      `INSERT INTO site_settings (id, config_json)
       VALUES (1, $1)
       ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json`,
      [JSON.stringify(DEFAULT_SITE_SETTINGS)]
    );
  }

  // Seed default dynamic pages for Visual Builder
  const existingPages = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM pages');
  if (Number(existingPages.rows[0]?.count ?? 0) === 0) {
    const defaultPages: Array<{ slug: string; title_ar: string; title_en: string; sort_order: number; blocks: PageBlock[] }> = [
      {
        slug: 'about',
        title_ar: 'من نحن',
        title_en: 'About Us',
        sort_order: 1,
        blocks: [
          {
            id: 'blk-about-hero',
            type: 'hero',
            heading_ar: 'عن متجر PC Zone Store',
            heading_en: 'About PC Zone Store',
            body_ar: 'نحن متجر متخصص في أجهزة الكمبيوتر الاحترافية، اللابتوب، التجميعات المخصصة، وكروت الشاشة والهاردوير الأصلي في مصر مع فحص هندسي وضمان حقيقي.',
            body_en: 'Specialized destination for laptops, custom PC builds, workstations, graphics cards, and tested hardware in Egypt.',
            image_url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
            bg_color: '#162A45',
            text_color: '#FFFFFF',
            font_size: 'lg',
            font_weight: 'extrabold',
            text_align: 'start',
          },
          {
            id: 'blk-about-pricing',
            type: 'pricing_grid',
            heading_ar: 'باقات التجميع والخدمة المعتمدة',
            heading_en: 'Service & Assembly Packages',
            body_ar: 'خدمات تجميع وفحص احترافية لكل احتياجاتك',
            body_en: 'Professional hardware testing & assembly tiers',
            bg_color: '#FFFFFF',
            text_color: '#0F172A',
            font_size: 'base',
            font_weight: 'bold',
            text_align: 'center',
            pricing_items: [
              {
                id: 'pr-1',
                title_ar: 'تجميع وفحص قياسي',
                title_en: 'Standard Build & Stress Test',
                price_text: 'مشمول مع التجميعة',
                features_ar: 'ترتيب كابلات احترافي · تحديث BIOS · اختبار حرارة وأداء 24 ساعة',
                features_en: 'Cable management · BIOS update · 24h stability stress test',
                cta_label_ar: 'ابني تجميعتك',
                cta_label_en: 'Open PC Builder',
                cta_link: '/',
                highlight_color: '#1CA3EC',
              },
              {
                id: 'pr-2',
                title_ar: 'ضمان وصيانة الأعمال',
                title_en: 'Business & Studio Warranty',
                price_text: 'EGP 1,500',
                features_ar: 'أولوية صيانة خلال 24 ساعة · دعم فني مباشر · صيانة وقائية سنوية',
                features_en: '24h priority replacement · Direct technical support',
                cta_label_ar: 'تواصل معنا',
                cta_label_en: 'Contact Sales',
                cta_link: '/page/contact',
                highlight_color: '#162A45',
              },
            ],
          },
        ],
      },
      {
        slug: 'contact',
        title_ar: 'اتصل بنا',
        title_en: 'Contact Us',
        sort_order: 2,
        blocks: [
          {
            id: 'blk-contact-hero',
            type: 'hero',
            heading_ar: 'تواصل مع فريق المبيعات والدعم الفني',
            heading_en: 'Contact Sales & Technical Support',
            body_ar: 'فريقنا جاهز لمساعدتك في اختيار التجميعة المناسبة، متابعة الشحن، وطلبات الشركات في جميع محافظات مصر.',
            body_en: 'Our hardware team is ready to assist with builds, shipping, and corporate quotes.',
            bg_color: '#1D3557',
            text_color: '#FFFFFF',
            font_size: 'lg',
            font_weight: 'bold',
            text_align: 'start',
          },
          {
            id: 'blk-contact-body',
            type: 'richtext',
            heading_ar: 'مواعيد العمل وقنوات التواصل',
            heading_en: 'Working Hours & Channels',
            body_ar: 'يومياً من 11 صباحاً حتى 10 مساءً · القاهرة، مصر — التوصيل السريع خلال 24-48 ساعة للقاهرة والجيزة والإسكندرية وباقي المحافظات.',
            body_en: 'Daily 11 AM - 10 PM · Cairo, Egypt — Fast courier delivery across Egypt.',
            bg_color: '#FFFFFF',
            text_color: '#1E293B',
            font_size: 'base',
            font_weight: 'normal',
            text_align: 'start',
          },
        ],
      },
      {
        slug: 'privacy-policy',
        title_ar: 'سياسة الخصوصية',
        title_en: 'Privacy Policy',
        sort_order: 3,
        blocks: [
          {
            id: 'blk-priv-1',
            type: 'richtext',
            heading_ar: 'سياسة الخصوصية وحماية البيانات',
            heading_en: 'Privacy Policy & Data Protection',
            body_ar: 'نلتزم في PC Zone Store بحماية بيانات العملاء الشخصية (الاسم، رقم الهاتف، العنوان، وسجل الطلبات) وتُستخدم فقط لإتمام الطلبات والتوصيل وخدمة الضمان والدعم الفني ولا تتم مشاركتها مع أي طرف ثالث غير شركات الشحن المعتمدة.',
            body_en: 'PC Zone Store protects all customer information and uses it exclusively for order fulfillment, shipping, warranty, and customer support.',
            bg_color: '#FFFFFF',
            text_color: '#1E293B',
            font_size: 'base',
            font_weight: 'normal',
            text_align: 'start',
          },
        ],
      },
      {
        slug: 'return-policy',
        title_ar: 'سياسة الاسترجاع والضمان',
        title_en: 'Return & Warranty Policy',
        sort_order: 4,
        blocks: [
          {
            id: 'blk-ret-1',
            type: 'richtext',
            heading_ar: 'ضمان حقيقي واستبدال مرن',
            heading_en: 'Warranty & Return Guarantee',
            body_ar: 'جميع الأجهزة الجديدة بضمان الوكيل المعتمد، والأجهزة الاستيراد بضمان اختبار واستبدال شامل ضد عيوب الصناعة مع حق الفحص عند الاستلام والاسترجاع خلال 14 يوماً وفق شروط الفاتورة.',
            body_en: 'New items carry official warranty; tested import business units include replacement warranty and 14-day return eligibility.',
            bg_color: '#FFFFFF',
            text_color: '#1E293B',
            font_size: 'base',
            font_weight: 'normal',
            text_align: 'start',
          },
        ],
      },
      {
        slug: 'terms',
        title_ar: 'شروط الخدمة',
        title_en: 'Terms of Service',
        sort_order: 5,
        blocks: [
          {
            id: 'blk-terms-1',
            type: 'richtext',
            heading_ar: 'الشروط والأحكام',
            heading_en: 'Terms of Service',
            body_ar: 'تخضع كافة الطلبات لتأكيد التوافر في المخزون وتُعتمد الأسعار بالجنيه المصري وقت إتمام الطلب. في حالة التحويل عبر إنستاباي يُرجى إرفاق صورة التحويل لتأكيد الشحن الفوري.',
            body_en: 'All orders are subject to stock verification at confirmation. EGP prices apply at checkout.',
            bg_color: '#FFFFFF',
            text_color: '#1E293B',
            font_size: 'base',
            font_weight: 'normal',
            text_align: 'start',
          },
        ],
      },
    ];

    for (const pg of defaultPages) {
      await pool.query(
        `INSERT INTO pages (slug, title_ar, title_en, blocks_json, is_published, show_in_footer, sort_order)
         VALUES ($1,$2,$3,$4,true,true,$5)
         ON CONFLICT (slug) DO NOTHING`,
        [pg.slug, pg.title_ar, pg.title_en, JSON.stringify(pg.blocks), pg.sort_order]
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
         VALUES ($1, 'staff', 'فريق PC Zone Store', 'وعليكم السلام! نعم متوفر حالياً والتوصيل للقاهرة خلال 24 ساعة بدون رسوم شحن إضافية للطلبات فوق 25,000 جنيه.')`,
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
