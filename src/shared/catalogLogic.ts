import type { ProductSpecRow } from './specSheet.ts';

export type ProductCategory =
  | 'laptops'
  | 'desktops'
  | 'workstations'
  | 'all_in_one'
  | 'monitors'
  | 'hardware'
  | 'accessories'
  | (string & {});

export type PaymentMethod = 'instapay' | 'visa_mastercard' | 'cod' | (string & {});
export type WalletProvider = string;
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface PaymentMethodRecord {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  instructions_en: string;
  instructions_ar: string;
  account_label_en: string;
  account_label_ar: string;
  account_value: string;
  icon_type: 'instapay' | 'card' | 'cod' | 'custom';
  requires_sender_name: boolean;
  requires_sender_phone: boolean;
  requires_tx_ref: boolean;
  requires_screenshot: boolean;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
}

export interface Product {
  id: number;
  sku: string;
  name_en: string;
  name_ar: string;
  specs_en: string;
  specs_ar: string;
  spec_rows?: ProductSpecRow[];
  category: ProductCategory;
  brand: string;
  condition: 'New' | 'Used';
  model_tag: string;
  price_egp: number;
  old_price_egp?: number;
  in_stock: boolean;
  customizable: boolean;
  image_url: string;
  featured: boolean;
  cpu?: string;
  gpu?: string;
  ram_gb?: number;
  storage_gb?: number;
  refresh_hz?: number;
  benchmark_score?: number;
  gaming_score?: number;
  productivity_score?: number;
  performance_tier?: string;
  sort_order?: number;
  created_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  customization?: string;
  extraPriceEgp?: number;
}

export interface CheckoutInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  address: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  walletProvider?: string;
  senderPhone?: string;
  txReference?: string;
  couponCode?: string;
  paymentSenderName?: string;
  paymentSenderPhone?: string;
  paymentScreenshotUrl?: string;
  cardLast4?: string;
  methodConfig?: Partial<PaymentMethodRecord> | null;
}

export const SHIPPING_RATES_EGP: Record<string, number> = {
  Cairo: 95,
  Giza: 95,
  Qalyubia: 110,
  Alexandria: 130,
  Dakahlia: 140,
  Sharqia: 140,
  Gharbia: 140,
  Other: 180,
};

export const FREE_SHIPPING_THRESHOLD_EGP = 25000;

export function sanitizeText(value: unknown, maxLength = 500): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isSingleValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getProductImages(imageUrl?: string | null): string[] {
  if (!imageUrl || typeof imageUrl !== 'string') return [];
  return imageUrl
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && isSingleValidImageUrl(s));
}

export function getPrimaryProductImage(imageUrl?: string | null): string {
  const imgs = getProductImages(imageUrl);
  return imgs[0] || '';
}

export function isValidImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const parts = url
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every((part) => isSingleValidImageUrl(part));
}

export function formatEgpPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `EGP ${safe.toLocaleString('en-US')}`;
}

export function isValidEgyptianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '');
  return /^(\+20|0020|0)?1[0125][0-9]{8}$/.test(cleaned);
}

export function buildWhatsAppUrl(phone: string, customerName?: string): string | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;

  let waDigits = digits;
  if (digits.startsWith('0020')) {
    waDigits = `20${digits.slice(4)}`;
  } else if (digits.startsWith('0')) {
    waDigits = `20${digits.slice(1)}`;
  } else if (digits.startsWith('1') && digits.length === 10) {
    waDigits = `20${digits}`;
  }

  const cleanName = sanitizeText(customerName || '', 80);
  const greeting = cleanName
    ? `مرحباً ${cleanName}، نتواصل معك من متجر PC Zone بخصوص طلبك أو استفسارك.`
    : 'مرحباً، نتواصل معك من متجر PC Zone.';
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(greeting)}`;
}

export function calculateOrderTotals(
  items: Array<{ unitPriceEgp: number; quantity: number }>,
  city: string,
  couponCode?: string
): { subtotalEgp: number; shippingEgp: number; discountEgp: number; totalEgp: number } {
  const subtotalEgp = items.reduce((sum, item) => {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const price = Math.max(0, Math.round(Number(item.unitPriceEgp) || 0));
    return sum + price * qty;
  }, 0);

  const normalizedCoupon = sanitizeText(couponCode, 32).toUpperCase();
  const baseShipping = SHIPPING_RATES_EGP[city] ?? SHIPPING_RATES_EGP.Other;
  const freeShipping =
    subtotalEgp === 0 ||
    subtotalEgp >= FREE_SHIPPING_THRESHOLD_EGP ||
    normalizedCoupon === 'FIRST';

  const shippingEgp = freeShipping ? 0 : baseShipping;
  const discountEgp =
    normalizedCoupon === 'PCZONE5' || normalizedCoupon === 'BETAR5'
      ? Math.round(subtotalEgp * 0.05)
      : 0;
  const totalEgp = Math.max(0, subtotalEgp - discountEgp + shippingEgp);

  return { subtotalEgp, shippingEgp, discountEgp, totalEgp };
}

export function validateCheckoutInput(
  input: CheckoutInput
): { valid: true } | { valid: false; errorEn: string; errorAr: string } {
  const name = sanitizeText(input.customerName, 120);
  const phone = sanitizeText(input.customerPhone, 30);
  const address = sanitizeText(input.address, 300);

  if (name.length < 2) {
    return {
      valid: false,
      errorEn: 'Please enter your full name.',
      errorAr: 'يرجى إدخال الاسم بالكامل.',
    };
  }
  if (!isValidEgyptianPhone(phone)) {
    return {
      valid: false,
      errorEn: 'Please enter a valid Egyptian mobile number (e.g. 01012345678).',
      errorAr: 'يرجى إدخال رقم موبايل مصري صحيح (مثال: 01012345678).',
    };
  }
  if (address.length < 6) {
    return {
      valid: false,
      errorEn: 'Please enter a complete delivery address.',
      errorAr: 'يرجى إدخال عنوان التوصيل بالتفصيل.',
    };
  }

  const method = sanitizeText(input.paymentMethod, 40).toLowerCase();
  if (!method || method === 'mobile_wallet') {
    return {
      valid: false,
      errorEn: 'Please select an active payment method (InstaPay, Visa & Mastercard, or Cash on Delivery).',
      errorAr: 'يرجى اختيار طريقة دفع متاحة (إنستاباي، فيزا وماستركارد، أو الدفع عند الاستلام).',
    };
  }

  if (method === 'instapay') {
    const senderName = sanitizeText(input.paymentSenderName || input.senderPhone, 100);
    if (senderName.length < 2) {
      return {
        valid: false,
        errorEn: 'Please enter the sender InstaPay account name or handle.',
        errorAr: 'يرجى إدخال اسم الحساب المُحوَّل منه في إنستاباي.',
      };
    }
  } else if (method === 'visa_mastercard') {
    const cardHolder = sanitizeText(input.paymentSenderName, 100);
    if (cardHolder.length < 2) {
      return {
        valid: false,
        errorEn: 'Please enter the cardholder name for Visa / Mastercard payment.',
        errorAr: 'يرجى إدخال اسم حامل البطاقة لعملية الدفع عبر فيزا / ماستركارد.',
      };
    }
    const cardLast4 = sanitizeText(input.cardLast4, 10);
    if (cardLast4 && !/^\d{4}$/.test(cardLast4)) {
      return {
        valid: false,
        errorEn: 'Please enter only the last 4 digits of your card.',
        errorAr: 'يرجى إدخال آخر 4 أرقام من البطاقة فقط.',
      };
    }
  } else if (method !== 'cod' && input.methodConfig) {
    if (input.methodConfig.requires_sender_name && sanitizeText(input.paymentSenderName, 100).length < 2) {
      return {
        valid: false,
        errorEn: 'Please enter the sender / payer name.',
        errorAr: 'يرجى إدخال اسم المحوّل أو صاحب الدفع.',
      };
    }
    if (
      input.methodConfig.requires_sender_phone &&
      !isValidEgyptianPhone(sanitizeText(input.paymentSenderPhone || input.senderPhone, 30))
    ) {
      return {
        valid: false,
        errorEn: 'Please enter a valid sender phone number.',
        errorAr: 'يرجى إدخال رقم هاتف محوّل صحيح.',
      };
    }
    if (input.methodConfig.requires_tx_ref && sanitizeText(input.txReference, 80).length < 2) {
      return {
        valid: false,
        errorEn: 'Please enter the payment transaction reference.',
        errorAr: 'يرجى إدخال رقم مرجع العملية.',
      };
    }
  } else if (method !== 'cod' && !input.methodConfig) {
    // Allow custom payment method codes when handled dynamically, require at least one identifier if provided empty
    return { valid: true };
  }

  return { valid: true };
}

export interface DrawerFilterSelection {
  id: string;
  labelAr: string;
  labelEn: string;
  categories?: ProductCategory[];
  keywords?: string[];
  subKeywords?: string[];
}

export interface DrawerCategoryChild {
  id: string;
  labelAr: string;
  labelEn: string;
  filter: DrawerFilterSelection;
}

export interface DrawerCategoryItem {
  id: string;
  labelAr: string;
  labelEn: string;
  filter: DrawerFilterSelection;
  children?: DrawerCategoryChild[];
}

export const DRAWER_CATEGORIES: DrawerCategoryItem[] = [
  {
    id: 'gpus',
    labelAr: 'كروت شاشة',
    labelEn: 'GPUs',
    filter: {
      id: 'gpus',
      labelAr: 'كروت شاشة',
      labelEn: 'GPUs',
      categories: ['vga', 'hardware'],
      keywords: ['rtx', 'gtx', 'radeon', 'rx ', 'quadro', 'geforce', 'graphics', 'كارت شاشة', 'gpu'],
    },
    children: [
      {
        id: 'gpus-amd',
        labelAr: 'AMD',
        labelEn: 'AMD',
        filter: {
          id: 'gpus-amd',
          labelAr: 'كروت شاشة · AMD',
          labelEn: 'GPUs · AMD',
          categories: ['vga', 'hardware'],
          keywords: ['rtx', 'gtx', 'radeon', 'rx ', 'quadro', 'geforce', 'graphics', 'كارت شاشة', 'gpu'],
          subKeywords: ['amd', 'radeon', 'rx '],
        },
      },
      {
        id: 'gpus-nvidia',
        labelAr: 'Nvidia',
        labelEn: 'Nvidia',
        filter: {
          id: 'gpus-nvidia',
          labelAr: 'كروت شاشة · Nvidia',
          labelEn: 'GPUs · Nvidia',
          categories: ['vga', 'hardware'],
          keywords: ['rtx', 'gtx', 'radeon', 'rx ', 'quadro', 'geforce', 'graphics', 'كارت شاشة', 'gpu'],
          subKeywords: ['nvidia', 'geforce', 'rtx', 'gtx', 'quadro'],
        },
      },
    ],
  },
  {
    id: 'prebuilt',
    labelAr: 'تجميعات جاهزة',
    labelEn: 'Prebuilt PCs',
    filter: {
      id: 'prebuilt',
      labelAr: 'تجميعات جاهزة',
      labelEn: 'Prebuilt PCs',
      categories: ['desktops', 'workstations'],
    },
    children: [
      {
        id: 'prebuilt-intel',
        labelAr: 'Intel',
        labelEn: 'Intel',
        filter: {
          id: 'prebuilt-intel',
          labelAr: 'تجميعات جاهزة · Intel',
          labelEn: 'Prebuilt PCs · Intel',
          categories: ['desktops', 'workstations'],
          subKeywords: ['intel', 'core i', 'xeon'],
        },
      },
      {
        id: 'prebuilt-ryzen',
        labelAr: 'Ryzen',
        labelEn: 'Ryzen',
        filter: {
          id: 'prebuilt-ryzen',
          labelAr: 'تجميعات جاهزة · Ryzen',
          labelEn: 'Prebuilt PCs · Ryzen',
          categories: ['desktops', 'workstations'],
          subKeywords: ['ryzen', 'amd'],
        },
      },
    ],
  },
  {
    id: 'laptops',
    labelAr: 'لاب توب',
    labelEn: 'Laptops',
    filter: {
      id: 'laptops',
      labelAr: 'لاب توب',
      labelEn: 'Laptops',
      categories: ['laptops'],
    },
  },
  {
    id: 'monitors',
    labelAr: 'شاشات',
    labelEn: 'Monitors',
    filter: {
      id: 'monitors',
      labelAr: 'شاشات',
      labelEn: 'Monitors',
      categories: ['monitors'],
    },
  },
  {
    id: 'digital',
    labelAr: 'منتجات رقمية',
    labelEn: 'Digital Products',
    filter: {
      id: 'digital',
      labelAr: 'منتجات رقمية',
      labelEn: 'Digital Products',
      keywords: ['digital', 'windows', 'office', 'software', 'license', 'key', 'subscription', 'steam', 'رقمي', 'ويندوز', 'أوفيس'],
    },
    children: [
      {
        id: 'digital-software',
        labelAr: 'أنظمة وبرامج',
        labelEn: 'Windows & Office',
        filter: {
          id: 'digital-software',
          labelAr: 'منتجات رقمية · أنظمة وبرامج',
          labelEn: 'Digital Products · Software',
          keywords: ['windows', 'office', 'software', 'license', 'ويندوز', 'أوفيس'],
        },
      },
      {
        id: 'digital-gaming',
        labelAr: 'ألعاب وبطاقات رقمية',
        labelEn: 'Gaming & Gift Cards',
        filter: {
          id: 'digital-gaming',
          labelAr: 'منتجات رقمية · ألعاب وبطاقات',
          labelEn: 'Digital Products · Gaming',
          keywords: ['steam', 'playstation', 'xbox', 'gift', 'subscription', 'ألعاب', 'بطاقة'],
        },
      },
    ],
  },
  {
    id: 'storage_ram',
    labelAr: 'وحدات التخزين و الرام',
    labelEn: 'Storage & RAM',
    filter: {
      id: 'storage_ram',
      labelAr: 'وحدات التخزين و الرام',
      labelEn: 'Storage & RAM',
      categories: ['hardware'],
      keywords: ['ssd', 'nvme', 'hdd', 'sata', 'ddr4', 'ddr5', 'ram', 'memory', 'storage', 'lexar', 'kingston', 'crucial', 'هارد', 'رام', 'تخزين'],
    },
    children: [
      {
        id: 'storage-ssd',
        labelAr: 'SSD & NVMe',
        labelEn: 'SSD & NVMe',
        filter: {
          id: 'storage-ssd',
          labelAr: 'وحدات التخزين · SSD & NVMe',
          labelEn: 'Storage · SSD & NVMe',
          categories: ['hardware'],
          keywords: ['ssd', 'nvme', 'hdd', 'sata', 'storage', 'lexar', 'هارد'],
        },
      },
      {
        id: 'storage-ram-only',
        labelAr: 'RAM',
        labelEn: 'RAM',
        filter: {
          id: 'storage-ram-only',
          labelAr: 'الرامات · RAM',
          labelEn: 'Memory · RAM',
          categories: ['hardware'],
          keywords: ['ddr4', 'ddr5', 'ddr3', 'dimm', 'sodimm', 'ram', 'رام'],
        },
      },
    ],
  },
  {
    id: 'motherboards',
    labelAr: 'اللوحة الأم',
    labelEn: 'Motherboards',
    filter: {
      id: 'motherboards',
      labelAr: 'اللوحة الأم',
      labelEn: 'Motherboards',
      categories: ['hardware'],
      keywords: ['motherboard', 'mainboard', 'b550', 'b650', 'b760', 'z790', 'h610', 'لوحة أم', 'ماذربورد'],
    },
    children: [
      {
        id: 'mb-intel',
        labelAr: 'Intel',
        labelEn: 'Intel',
        filter: {
          id: 'mb-intel',
          labelAr: 'اللوحة الأم · Intel',
          labelEn: 'Motherboards · Intel',
          categories: ['hardware'],
          keywords: ['motherboard', 'mainboard', 'b760', 'z790', 'z690', 'h610', 'لوحة أم', 'ماذربورد'],
          subKeywords: ['intel', 'lga', 'b760', 'z790', 'z690', 'h610'],
        },
      },
      {
        id: 'mb-amd',
        labelAr: 'AMD',
        labelEn: 'AMD',
        filter: {
          id: 'mb-amd',
          labelAr: 'اللوحة الأم · AMD',
          labelEn: 'Motherboards · AMD',
          categories: ['hardware'],
          keywords: ['motherboard', 'mainboard', 'b550', 'b650', 'x670', 'لوحة أم', 'ماذربورد'],
          subKeywords: ['amd', 'am4', 'am5', 'b550', 'b650', 'x670'],
        },
      },
    ],
  },
  {
    id: 'psu_cases',
    labelAr: 'باور سبلاي و كيسات',
    labelEn: 'PSU & Cases',
    filter: {
      id: 'psu_cases',
      labelAr: 'باور سبلاي و كيسات',
      labelEn: 'PSU & Cases',
      categories: ['hardware'],
      keywords: ['psu', 'power supply', 'watt', '80+', 'case', 'chassis', 'tower', 'باور', 'كيسة', 'كيسات'],
    },
    children: [
      {
        id: 'psu-only',
        labelAr: 'باور سبلاي',
        labelEn: 'Power Supplies',
        filter: {
          id: 'psu-only',
          labelAr: 'باور سبلاي · PSU',
          labelEn: 'Power Supplies · PSU',
          categories: ['hardware'],
          keywords: ['psu', 'power supply', 'watt', '80+', 'باور'],
        },
      },
      {
        id: 'cases-only',
        labelAr: 'كيسات كمبيوتر',
        labelEn: 'PC Cases',
        filter: {
          id: 'cases-only',
          labelAr: 'كيسات كمبيوتر · Cases',
          labelEn: 'PC Cases',
          categories: ['hardware'],
          keywords: ['case', 'chassis', 'atx case', 'mid tower', 'كيسة', 'كيسات'],
        },
      },
    ],
  },
  {
    id: 'cpus',
    labelAr: 'معالجات',
    labelEn: 'CPUs',
    filter: {
      id: 'cpus',
      labelAr: 'معالجات',
      labelEn: 'CPUs',
      categories: ['cpus', 'hardware'],
      keywords: ['processor', 'cpu', 'core i3', 'core i5', 'core i7', 'core i9', 'ryzen', 'xeon', 'معالج', 'معالجات'],
    },
    children: [
      {
        id: 'cpus-intel',
        labelAr: 'Intel',
        labelEn: 'Intel',
        filter: {
          id: 'cpus-intel',
          labelAr: 'معالجات · Intel',
          labelEn: 'CPUs · Intel',
          categories: ['cpus', 'hardware'],
          keywords: ['processor', 'cpu', 'core i3', 'core i5', 'core i7', 'core i9', 'xeon', 'معالج'],
          subKeywords: ['intel', 'core i', 'xeon', 'lga'],
        },
      },
      {
        id: 'cpus-amd',
        labelAr: 'AMD Ryzen',
        labelEn: 'AMD Ryzen',
        filter: {
          id: 'cpus-amd',
          labelAr: 'معالجات · AMD Ryzen',
          labelEn: 'CPUs · AMD Ryzen',
          categories: ['cpus', 'hardware'],
          keywords: ['processor', 'cpu', 'ryzen', 'معالج'],
          subKeywords: ['amd', 'ryzen', 'am4', 'am5'],
        },
      },
    ],
  },
];

export function matchesDrawerFilter(product: Product, drawerFilter?: DrawerFilterSelection | null): boolean {
  if (!drawerFilter) return true;
  if (drawerFilter.categories && drawerFilter.categories.length > 0) {
    if (!drawerFilter.categories.includes(product.category)) return false;
  }
  const plainSpecsEn = String(product.specs_en || '').replace(/<[^>]+>/g, ' ');
  const plainSpecsAr = String(product.specs_ar || '').replace(/<[^>]+>/g, ' ');
  const hay = `${product.name_en} ${product.name_ar} ${plainSpecsEn} ${plainSpecsAr} ${product.brand} ${product.model_tag} ${product.sku} ${product.cpu || ''} ${product.gpu || ''}`.toLowerCase();
  if (drawerFilter.keywords && drawerFilter.keywords.length > 0) {
    if (!drawerFilter.keywords.some((kw) => hay.includes(kw.toLowerCase()))) {
      return false;
    }
  }
  if (drawerFilter.subKeywords && drawerFilter.subKeywords.length > 0) {
    if (!drawerFilter.subKeywords.some((kw) => hay.includes(kw.toLowerCase()))) {
      return false;
    }
  }
  return true;
}

export function filterAndSortProducts(
  products: Product[],
  options: {
    category?: string;
    search?: string;
    condition?: 'all' | 'New' | 'Used';
    inStockOnly?: boolean;
    sort?: 'featured' | 'price_asc' | 'price_desc';
    drawerFilter?: DrawerFilterSelection | null;
  }
): Product[] {
  const q = sanitizeText(options.search, 120).toLowerCase();
  const filtered = products.filter((p) => {
    if (options.drawerFilter) {
      if (!matchesDrawerFilter(p, options.drawerFilter)) return false;
    } else if (options.category && options.category !== 'all' && p.category !== options.category) {
      return false;
    }
    if (options.condition && options.condition !== 'all' && p.condition !== options.condition) {
      return false;
    }
    if (options.inStockOnly && !p.in_stock) {
      return false;
    }
    if (q) {
      const plainSpecsEn = String(p.specs_en || '').replace(/<[^>]+>/g, ' ');
      const plainSpecsAr = String(p.specs_ar || '').replace(/<[^>]+>/g, ' ');
      const hay = `${p.name_en} ${p.name_ar} ${plainSpecsEn} ${plainSpecsAr} ${p.brand} ${p.model_tag} ${p.sku} ${p.cpu || ''} ${p.gpu || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (options.sort === 'price_asc') {
    return [...filtered].sort((a, b) => a.price_egp - b.price_egp);
  }
  if (options.sort === 'price_desc') {
    return [...filtered].sort((a, b) => b.price_egp - a.price_egp);
  }
  return [...filtered].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || Number(b.featured) - Number(a.featured) || a.id - b.id
  );
}

export interface AppRoute {
  view: 'store' | 'product' | 'admin' | 'account' | 'page';
  productId: number | null;
  categorySlug?: string | null;
  brandSlug?: string | null;
  pageSlug?: string | null;
}

export type AdminSectionKey =
  | 'overview'
  | 'store'
  | 'products'
  | 'categories'
  | 'brands'
  | 'orders'
  | 'customers'
  | 'staff'
  | 'payments'
  | 'messages'
  | 'pages'
  | 'navigation'
  | 'site_settings';

const ADMIN_SECTION_MAP: Record<string, AdminSectionKey> = {
  overview: 'overview',
  store: 'store',
  inventory: 'store',
  products: 'products',
  categories: 'categories',
  category: 'categories',
  brands: 'brands',
  mark: 'brands',
  orders: 'orders',
  customers: 'customers',
  crm: 'customers',
  staff: 'staff',
  payments: 'payments',
  payment: 'payments',
  messages: 'messages',
  inbox: 'messages',
  chat: 'messages',
  pages: 'pages',
  navigation: 'navigation',
  site_settings: 'site_settings',
  'site-settings': 'site_settings',
  settings: 'site_settings',
};

export function parseAdminSection(pathname: string, search = ''): AdminSectionKey | null {
  const rawPath = (pathname || '/').split('?')[0].split('#')[0];
  const normalized = rawPath.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  const lower = normalized.toLowerCase();

  if (lower.startsWith('/admin/')) {
    const sub = lower.slice('/admin/'.length).split('/')[0];
    if (sub && ADMIN_SECTION_MAP[sub]) {
      return ADMIN_SECTION_MAP[sub];
    }
  }

  if (search) {
    try {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const qTab = (params.get('tab') || '').trim().toLowerCase();
      if (qTab && ADMIN_SECTION_MAP[qTab]) {
        return ADMIN_SECTION_MAP[qTab];
      }
    } catch {
      // ignore invalid search string
    }
  }

  return null;
}

export function parseRoute(pathname: string): AppRoute {
  const rawPath = (pathname || '/').split('?')[0].split('#')[0];
  const normalized = rawPath.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  const lower = normalized.toLowerCase();

  if (lower === '/admin' || lower.startsWith('/admin/')) {
    return { view: 'admin', productId: null };
  }

  if (lower === '/account' || lower.startsWith('/account/')) {
    return { view: 'account', productId: null };
  }

  const prodMatch = lower.match(/^\/products?\/(\d+)$/);
  if (prodMatch) {
    return { view: 'product', productId: Number(prodMatch[1]) };
  }

  const pageMatch = normalized.match(/^\/page\/([^/]+)$/i);
  if (pageMatch) {
    return { view: 'page', productId: null, pageSlug: decodeURIComponent(pageMatch[1]).toLowerCase() };
  }

  const catMatch = normalized.match(/^\/category\/([^/]+)$/i);
  if (catMatch) {
    return { view: 'store', productId: null, categorySlug: decodeURIComponent(catMatch[1]).toLowerCase() };
  }

  const markMatch = normalized.match(/^\/(?:mark|brand)\/([^/]+)$/i);
  if (markMatch) {
    return { view: 'store', productId: null, brandSlug: decodeURIComponent(markMatch[1]).toLowerCase() };
  }

  return { view: 'store', productId: null };
}
