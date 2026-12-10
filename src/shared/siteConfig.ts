import type { Product } from './catalogLogic.ts';

export interface CategoryRecord {
  id: number;
  slug: string;
  route_path: string;
  name_ar: string;
  name_en: string;
  image_url: string;
  filter_category: string;
  filter_keywords: string;
  show_in_nav: boolean;
  is_active: boolean;
  sort_order: number;
  product_count?: number;
  created_at?: string;
}

export interface BrandRecord {
  id: number;
  slug: string;
  route_path: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  logo_url: string;
  featured_category: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
}

export interface NavMenuItem {
  id: string;
  type: 'pc_builder' | 'category' | 'page' | 'all_products';
  target: string;
  label_ar: string;
  label_en: string;
  visible: boolean;
  sort_order: number;
}

export type HomeSectionStyle = 'carousel' | 'curved_slider' | 'style_3_banner' | 'grid';

export interface HomeSectionConfig {
  id: string;
  kind:
    | 'hero_slider'
    | 'promo_cards'
    | 'categories_carousel'
    | 'pc_builder_section'
    | 'newly_arrived'
    | 'bundles_banner'
    | 'category_showcase'
    | 'why_choose'
    | 'brands_strip'
    | 'newsletter';
  title_ar: string;
  title_en: string;
  subtitle_ar?: string;
  subtitle_en?: string;
  category_slug?: string;
  layout_style?: HomeSectionStyle;
  banner_image_url?: string;
  visible: boolean;
  sort_order: number;
}

export type StoreActivityPreset =
  | 'full_pc_store'
  | 'laptops_only'
  | 'pc_builds_only'
  | 'import_monitors'
  | 'import_desktops';

export interface SiteSettings {
  store_name_ar: string;
  store_name_en: string;
  tagline_ar: string;
  tagline_en: string;
  primary_color: string;
  accent_color: string;
  secondary_color: string;
  logo_desktop_light: string;
  logo_desktop_dark: string;
  logo_mobile_light: string;
  logo_mobile_dark: string;
  seo_title_ar: string;
  seo_title_en: string;
  seo_description_ar: string;
  seo_description_en: string;
  seo_keywords: string;
  contact_phone: string;
  contact_email: string;
  contact_address_ar: string;
  contact_address_en: string;
  whatsapp_number: string;
  facebook_url: string;
  telegram_url: string;
  youtube_url: string;
  instagram_url: string;
  store_activity: StoreActivityPreset;
  pc_builder_enabled: boolean;
  nav_items: NavMenuItem[];
  home_sections: HomeSectionConfig[];
}

export type PageBlockType = 'hero' | 'richtext' | 'image_text' | 'pricing_grid' | 'cta_banner';

export interface PricingCardItem {
  id: string;
  title_ar: string;
  title_en: string;
  price_text: string;
  features_ar: string;
  features_en: string;
  cta_label_ar: string;
  cta_label_en: string;
  cta_link: string;
  highlight_color: string;
}

export interface PageBlock {
  id: string;
  type: PageBlockType;
  heading_ar: string;
  heading_en: string;
  body_ar: string;
  body_en: string;
  image_url?: string;
  cta_label_ar?: string;
  cta_label_en?: string;
  cta_link?: string;
  bg_color: string;
  text_color: string;
  font_size: 'sm' | 'base' | 'lg' | 'xl' | '2xl';
  font_weight: 'normal' | 'semibold' | 'bold' | 'extrabold';
  text_align: 'start' | 'center';
  pricing_items?: PricingCardItem[];
}

export interface StorePageRecord {
  id: number;
  slug: string;
  title_ar: string;
  title_en: string;
  blocks: PageBlock[];
  is_published: boolean;
  show_in_footer: boolean;
  sort_order: number;
  updated_at?: string;
  created_at?: string;
}

export const DEFAULT_NAV_ITEMS: NavMenuItem[] = [
  { id: 'nav-pc-builder', type: 'pc_builder', target: 'pc-builder', label_ar: 'صانع التجميعات', label_en: 'Build Your PC', visible: true, sort_order: 1 },
  { id: 'nav-desktops', type: 'category', target: 'desktops', label_ar: 'التجميعات الجاهزة', label_en: 'PC Bundles', visible: true, sort_order: 2 },
  { id: 'nav-laptops', type: 'category', target: 'laptops', label_ar: 'اللابتوب', label_en: 'Laptops', visible: true, sort_order: 3 },
  { id: 'nav-hardware', type: 'category', target: 'hardware', label_ar: 'مكونات الهاردوير', label_en: 'Hardware Components', visible: true, sort_order: 4 },
  { id: 'nav-vga', type: 'category', target: 'vga', label_ar: 'كروت الشاشة', label_en: 'Graphics Cards', visible: true, sort_order: 5 },
  { id: 'nav-monitors', type: 'category', target: 'monitors', label_ar: 'الشاشات', label_en: 'Monitors', visible: true, sort_order: 6 },
  { id: 'nav-accessories', type: 'category', target: 'accessories', label_ar: 'الإكسسوارات', label_en: 'Accessories', visible: true, sort_order: 7 },
];

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { id: 'sec-hero', kind: 'hero_slider', title_ar: 'سلايدر العروض الرئيسي', title_en: 'Main Hero Slider', visible: true, sort_order: 1 },
  { id: 'sec-promo', kind: 'promo_cards', title_ar: 'بطاقات العروض السريعة (4 بطاقات)', title_en: 'Promo Highlight Cards', visible: true, sort_order: 2 },
  { id: 'sec-cats', kind: 'categories_carousel', title_ar: 'شريط التصنيفات', title_en: 'Shop by Category Strip', visible: true, sort_order: 3 },
  { id: 'sec-builder', kind: 'pc_builder_section', title_ar: 'قسم ابنِ تجميعتك', title_en: 'Build Your PC Banner', visible: true, sort_order: 4 },
  { id: 'sec-new', kind: 'newly_arrived', title_ar: 'وصل حديثاً', title_en: 'Newly Arrived', visible: true, sort_order: 5 },
  { id: 'sec-bundles', kind: 'bundles_banner', title_ar: 'بنر التجميعات الاحترافية', title_en: 'PC Bundles Spotlight', visible: true, sort_order: 6 },
  {
    id: 'sec-vga-style3',
    kind: 'category_showcase',
    title_ar: 'كروت الشاشة الاحترافية (RTX / Radeon)',
    title_en: 'Graphics Cards (VGA)',
    subtitle_ar: 'أقوى كروت الشاشة للألعاب والمونتاج والذكاء الاصطناعي',
    subtitle_en: 'Top NVIDIA RTX & AMD Radeon graphics cards',
    category_slug: 'vga',
    layout_style: 'style_3_banner',
    banner_image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    visible: true,
    sort_order: 7,
  },
  {
    id: 'sec-laptops',
    kind: 'category_showcase',
    title_ar: 'أجهزة اللابتوب',
    title_en: 'Laptops',
    category_slug: 'laptops',
    layout_style: 'carousel',
    visible: true,
    sort_order: 8,
  },
  {
    id: 'sec-desktops',
    kind: 'category_showcase',
    title_ar: 'تجميعات الديسكتوب',
    title_en: 'Desktop PCs & Bundles',
    category_slug: 'desktops',
    layout_style: 'carousel',
    visible: true,
    sort_order: 9,
  },
  {
    id: 'sec-workstations',
    kind: 'category_showcase',
    title_ar: 'أجهزة الوركستيشن',
    title_en: 'Workstations',
    category_slug: 'workstations',
    layout_style: 'carousel',
    visible: true,
    sort_order: 10,
  },
  {
    id: 'sec-monitors',
    kind: 'category_showcase',
    title_ar: 'الشاشات',
    title_en: 'Monitors',
    category_slug: 'monitors',
    layout_style: 'carousel',
    visible: true,
    sort_order: 11,
  },
  {
    id: 'sec-hardware',
    kind: 'category_showcase',
    title_ar: 'مكونات الهاردوير',
    title_en: 'PC Hardware & Storage',
    category_slug: 'hardware',
    layout_style: 'carousel',
    visible: true,
    sort_order: 12,
  },
  {
    id: 'sec-accessories',
    kind: 'category_showcase',
    title_ar: 'الإكسسوارات',
    title_en: 'Accessories',
    category_slug: 'accessories',
    layout_style: 'carousel',
    visible: true,
    sort_order: 13,
  },
  { id: 'sec-why', kind: 'why_choose', title_ar: 'لماذا تختارنا', title_en: 'Why Choose Us', visible: true, sort_order: 14 },
  { id: 'sec-brands', kind: 'brands_strip', title_ar: 'تسوق حسب العلامة التجارية', title_en: 'Shop by Brand', visible: true, sort_order: 15 },
  { id: 'sec-news', kind: 'newsletter', title_ar: 'النشرة البريدية والواتساب', title_en: 'Newsletter Subscription', visible: true, sort_order: 16 },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  store_name_ar: 'بي سي زون ستور',
  store_name_en: 'PC Zone Store',
  tagline_ar: 'متجر الكمبيوتر واللابتوب والهاردوير الاحترافي في مصر',
  tagline_en: 'Your Trusted Destination for Custom PCs, Laptops & Pro Hardware in Egypt',
  primary_color: '#162A45',
  accent_color: '#1CA3EC',
  secondary_color: '#1D3557',
  logo_desktop_light: '',
  logo_desktop_dark: '',
  logo_mobile_light: '',
  logo_mobile_dark: '',
  seo_title_ar: 'PC Zone Store — متجر الكمبيوتر واللابتوب والهاردوير',
  seo_title_en: 'PC Zone Store — PC, Laptops & Hardware',
  seo_description_ar: 'تسوّق أجهزة اللابتوب، التجميعات الاحترافية، كروت الشاشة، الشاشات وقطع الهاردوير بأفضل سعر في مصر مع ضمان حقيقي.',
  seo_description_en: 'Shop gaming & business laptops, custom PC builds, workstations, monitors, and hardware at PC Zone Store with fast Egypt delivery.',
  seo_keywords: 'PC Zone Store, Gaming PC, RTX, Laptops, Monitors, Hardware, Egypt',
  contact_phone: '+20 100 000 0000',
  contact_email: 'support@pczonestore.com',
  contact_address_ar: 'القاهرة — جمهورية مصر العربية',
  contact_address_en: 'Cairo, Egypt — Nationwide Delivery',
  whatsapp_number: '201000000000',
  facebook_url: 'https://facebook.com',
  telegram_url: 'https://t.me',
  youtube_url: 'https://youtube.com',
  instagram_url: 'https://instagram.com',
  store_activity: 'full_pc_store',
  pc_builder_enabled: true,
  nav_items: DEFAULT_NAV_ITEMS,
  home_sections: DEFAULT_HOME_SECTIONS,
};

export function normalizeCategorySlug(raw: string): { slug: string; routePath: string } {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/?category\//, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const slug = cleaned || 'category-item';
  return { slug, routePath: `/category/${slug}` };
}

export function normalizeBrandSlug(raw: string): { slug: string; routePath: string } {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/?mark\//, '')
    .replace(/^\/?brand\//, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const slug = cleaned || 'brand-item';
  return { slug, routePath: `/mark/${slug}` };
}

export function normalizePageSlug(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/?page\//, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'custom-page';
}

export function productMatchesDynamicCategory(product: Product, category: CategoryRecord): boolean {
  const prodCat = (product.category || '').toLowerCase();
  const catSlug = (category.slug || '').toLowerCase();
  const targetCat = String(category.filter_category || category.slug || '').trim().toLowerCase();

  // If the product category matches the category slug directly (e.g. cpus == cpus, vga == vga, laptops == laptops):
  if (prodCat === catSlug) {
    return true;
  }

  const keywords = String(category.filter_keywords || '')
    .split(/[,|]+/)
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  if (keywords.length === 0) {
    return prodCat === targetCat || (targetCat === 'all');
  }

  // Cross-compatibility for components: cpus/vga products vs hardware category
  const isCompatibleCat =
    !targetCat ||
    targetCat === 'all' ||
    prodCat === targetCat ||
    prodCat === catSlug ||
    (targetCat === 'hardware' && (prodCat === 'cpus' || prodCat === 'vga' || prodCat === 'hardware')) ||
    (catSlug === 'cpus' && (prodCat === 'cpus' || prodCat === 'hardware')) ||
    (catSlug === 'vga' && (prodCat === 'vga' || prodCat === 'hardware'));

  if (!isCompatibleCat) return false;

  const hay = `${product.name_en} ${product.name_ar} ${product.specs_en} ${product.specs_ar} ${product.brand} ${product.model_tag} ${product.sku} ${product.cpu || ''} ${product.gpu || ''}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

export function applyActivityPreset(
  current: SiteSettings,
  preset: StoreActivityPreset
): SiteSettings {
  const nav = current.nav_items.map((item) => ({ ...item }));
  const sections = current.home_sections.map((sec) => ({ ...sec }));

  const setNavVisible = (targets: string[], visible: boolean) => {
    for (const item of nav) {
      if (targets.includes(item.target) || targets.includes(item.type)) {
        item.visible = visible;
      }
    }
  };

  const setSectionVisible = (
    match: (sec: HomeSectionConfig) => boolean,
    visible: boolean
  ) => {
    for (const sec of sections) {
      if (match(sec)) sec.visible = visible;
    }
  };

  if (preset === 'full_pc_store') {
    nav.forEach((n) => (n.visible = true));
    sections.forEach((s) => (s.visible = true));
    return {
      ...current,
      store_activity: preset,
      pc_builder_enabled: true,
      nav_items: nav,
      home_sections: sections,
    };
  }

  if (preset === 'laptops_only') {
    setNavVisible(['desktops', 'hardware', 'vga', 'monitors', 'pc_builder'], false);
    setNavVisible(['laptops', 'accessories'], true);
    setSectionVisible(
      (s) =>
        s.kind === 'pc_builder_section' ||
        s.kind === 'bundles_banner' ||
        ['desktops', 'workstations', 'hardware', 'vga', 'monitors'].includes(s.category_slug || ''),
      false
    );
    setSectionVisible(
      (s) =>
        ['hero_slider', 'categories_carousel', 'newly_arrived', 'why_choose', 'brands_strip', 'newsletter'].includes(s.kind) ||
        ['laptops', 'accessories'].includes(s.category_slug || ''),
      true
    );
    return {
      ...current,
      store_activity: preset,
      pc_builder_enabled: false,
      nav_items: nav,
      home_sections: sections,
    };
  }

  if (preset === 'pc_builds_only') {
    setNavVisible(['laptops'], false);
    setNavVisible(['pc_builder', 'desktops', 'hardware', 'vga', 'monitors', 'accessories'], true);
    setSectionVisible((s) => s.category_slug === 'laptops', false);
    setSectionVisible(
      (s) => s.category_slug !== 'laptops',
      true
    );
    return {
      ...current,
      store_activity: preset,
      pc_builder_enabled: true,
      nav_items: nav,
      home_sections: sections,
    };
  }

  if (preset === 'import_monitors') {
    setNavVisible(['pc_builder', 'desktops', 'laptops', 'hardware', 'vga'], false);
    setNavVisible(['monitors', 'accessories'], true);
    setSectionVisible(
      (s) =>
        s.kind === 'pc_builder_section' ||
        s.kind === 'bundles_banner' ||
        ['desktops', 'workstations', 'laptops', 'hardware', 'vga'].includes(s.category_slug || ''),
      false
    );
    setSectionVisible(
      (s) =>
        ['hero_slider', 'categories_carousel', 'newly_arrived', 'why_choose', 'brands_strip', 'newsletter'].includes(s.kind) ||
        ['monitors', 'accessories'].includes(s.category_slug || ''),
      true
    );
    return {
      ...current,
      store_activity: preset,
      pc_builder_enabled: false,
      nav_items: nav,
      home_sections: sections,
    };
  }

  // import_desktops
  setNavVisible(['pc_builder', 'laptops', 'vga'], false);
  setNavVisible(['desktops', 'monitors', 'hardware', 'accessories'], true);
  setSectionVisible(
    (s) => s.kind === 'pc_builder_section' || ['laptops', 'vga'].includes(s.category_slug || ''),
    false
  );
  setSectionVisible(
    (s) => !['pc_builder_section'].includes(s.kind) && !['laptops', 'vga'].includes(s.category_slug || ''),
    true
  );
  return {
    ...current,
    store_activity: preset,
    pc_builder_enabled: false,
    nav_items: nav,
    home_sections: sections,
  };
}

// ==================== PC BUILDER REALISTIC COMPATIBILITY HELPERS ====================

export type BuilderPlatformFilter = 'all' | 'Intel' | 'AMD';
export type BuilderMemoryFilter = 'all' | 'DDR3' | 'DDR4' | 'DDR5';
export type BuilderSlotKey = 'cpu' | 'motherboard' | 'ram' | 'gpu' | 'storage' | 'psu' | 'case' | 'monitor';

export function extractPlatformType(p: Product): 'Intel' | 'AMD' | 'Any' {
  const hay = `${p.name_en} ${p.name_ar} ${p.specs_en} ${p.specs_ar} ${p.cpu || ''} ${p.brand}`.toLowerCase();
  if (hay.includes('intel') || hay.includes('lga') || hay.includes('core i3') || hay.includes('core i5') || hay.includes('core i7') || hay.includes('core i9') || hay.includes('xeon') || hay.includes('h81') || hay.includes('h610') || hay.includes('b760') || hay.includes('z790')) {
    return 'Intel';
  }
  if (hay.includes('amd') || hay.includes('ryzen') || hay.includes('am4') || hay.includes('am5') || hay.includes('b550') || hay.includes('b650') || hay.includes('x670') || hay.includes('a520')) {
    return 'AMD';
  }
  return 'Any';
}

export function extractMemoryType(p: Product): 'DDR3' | 'DDR4' | 'DDR5' | 'Any' {
  const hay = `${p.name_en} ${p.name_ar} ${p.specs_en} ${p.specs_ar} ${p.cpu || ''}`.toLowerCase();
  if (hay.includes('ddr5')) return 'DDR5';
  if (hay.includes('ddr4')) return 'DDR4';
  if (hay.includes('ddr3')) return 'DDR3';
  return 'Any';
}

export function isPcBuilderComponentProduct(p: Product, slotKey: BuilderSlotKey): boolean {
  const cat = String(p.category || '').toLowerCase();
  // Strictly exclude full systems (Laptops, Desktops, Workstations, All-in-One) from component slots!
  if (cat === 'laptops' || cat === 'desktops' || cat === 'workstations' || cat === 'all_in_one') {
    return false;
  }

  const text = `${p.name_en} ${p.name_ar} ${p.specs_en} ${p.specs_ar} ${p.brand} ${p.model_tag} ${p.cpu || ''} ${p.gpu || ''}`.toLowerCase();

  if (slotKey === 'monitor') {
    return cat === 'monitors';
  }
  if (slotKey === 'cpu') {
    return (
      cat === 'cpus' ||
      (cat === 'hardware' &&
        (text.includes('processor') || text.includes('cpu') || text.includes('معالج') || text.includes('بروسيسور') ||
          text.includes('core i') || text.includes('ryzen')) &&
        !text.includes('motherboard') &&
        !text.includes('ماذربورد') &&
        !text.includes('لوحة أم') &&
        !text.includes('laptop'))
    );
  }
  if (slotKey === 'gpu') {
    return (
      cat === 'vga' ||
      (cat === 'hardware' &&
        (text.includes('graphics card') ||
          text.includes('كارت شاشة') ||
          text.includes('rtx ') ||
          text.includes('gtx ') ||
          text.includes('radeon rx') ||
          text.includes('geforce')))
    );
  }

  if (cat !== 'hardware') {
    return false;
  }

  switch (slotKey) {
    case 'motherboard':
      return (
        text.includes('motherboard') ||
        text.includes('mainboard') ||
        text.includes('لوحة أم') ||
        text.includes('ماذربورد') ||
        /\b(h81|h610|b450|b550|b650|b760|z690|z790|x670|a520)\b/.test(text)
      );
    case 'ram':
      return (
        (text.includes('ram') || text.includes('memory') || text.includes('رام') || text.includes('dimm')) &&
        /\b(ddr3|ddr4|ddr5)\b/.test(text) &&
        !text.includes('motherboard') &&
        !text.includes('ماذربورد')
      );
    case 'storage':
      return (
        text.includes('ssd') ||
        text.includes('nvme') ||
        text.includes('hdd') ||
        text.includes('m.2') ||
        text.includes('هارد')
      );
    case 'psu':
      return (
        text.includes('power supply') ||
        text.includes('psu') ||
        text.includes('باور سبلاي') ||
        /\b\d{3,4}w\b/.test(text)
      );
    case 'case':
      return (
        text.includes('pc case') ||
        text.includes('gaming case') ||
        text.includes('chassis') ||
        text.includes('mid tower') ||
        text.includes('كيسة')
      );
    default:
      return false;
  }
}

export function filterBuilderSlotProducts(
  products: Product[],
  slotKey: BuilderSlotKey,
  platform: BuilderPlatformFilter,
  memory: BuilderMemoryFilter,
  search = ''
): Product[] {
  const q = search.trim().toLowerCase();
  return products.filter((p) => {
    if (!isPcBuilderComponentProduct(p, slotKey)) return false;

    if (platform !== 'all' && (slotKey === 'cpu' || slotKey === 'motherboard')) {
      const pPlatform = extractPlatformType(p);
      if (pPlatform !== 'Any' && pPlatform !== platform) return false;
    }

    if (memory !== 'all' && (slotKey === 'cpu' || slotKey === 'motherboard' || slotKey === 'ram')) {
      const pMem = extractMemoryType(p);
      if (pMem !== 'Any' && pMem !== memory) return false;
    }

    if (q) {
      const hay = `${p.name_en} ${p.name_ar} ${p.specs_en} ${p.specs_ar} ${p.brand}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function checkBuildCompatibility(
  selected: Partial<Record<BuilderSlotKey, Product | null>>
): { compatible: boolean; issuesAr: string[]; issuesEn: string[] } {
  const issuesAr: string[] = [];
  const issuesEn: string[] = [];

  const cpu = selected.cpu;
  const mb = selected.motherboard;
  const ram = selected.ram;

  if (cpu && mb) {
    const cpuPlat = extractPlatformType(cpu);
    const mbPlat = extractPlatformType(mb);
    if (cpuPlat !== 'Any' && mbPlat !== 'Any' && cpuPlat !== mbPlat) {
      issuesAr.push(`عدم توافق المنصة: المعالج (${cpuPlat}) لا يعمل مع اللوحة الأم (${mbPlat}).`);
      issuesEn.push(`Platform mismatch: ${cpuPlat} CPU is incompatible with ${mbPlat} Motherboard.`);
    }
  }

  if (mb && ram) {
    const mbMem = extractMemoryType(mb);
    const ramMem = extractMemoryType(ram);
    if (mbMem !== 'Any' && ramMem !== 'Any' && mbMem !== ramMem) {
      issuesAr.push(`عدم توافق الرام: اللوحة الأم تدعم ${mbMem} بينما الرام المختارة ${ramMem}.`);
      issuesEn.push(`Memory mismatch: Motherboard supports ${mbMem}, selected RAM is ${ramMem}.`);
    }
  }

  return { compatible: issuesAr.length === 0, issuesAr, issuesEn };
}

export interface PcBuilderReadyPreset {
  id: string;
  name_ar: string;
  name_en: string;
  subtitle_ar: string;
  subtitle_en: string;
  platform: 'Intel' | 'AMD';
  memory: 'DDR4' | 'DDR5';
  slotSkus: Partial<Record<BuilderSlotKey, string>>;
}

export type PlacementMode = 'end' | 'start' | 'after';

export function computePlacedProductOrder(
  existing: Array<number | { id: number; sort_order?: number }>,
  newId: number | PlacementMode,
  modeOrAnchor?: PlacementMode | number,
  anchorId?: number
): any {
  if (typeof newId === 'number' && (modeOrAnchor === 'end' || modeOrAnchor === 'start' || modeOrAnchor === 'after')) {
    const existingIds = existing.map((item) => (typeof item === 'number' ? item : item.id));
    const list = existingIds.filter((id) => id !== newId);
    const mode = modeOrAnchor as PlacementMode;
    if (mode === 'start') return [newId, ...list];
    if (mode === 'after' && anchorId !== undefined) {
      const idx = list.indexOf(anchorId);
      if (idx !== -1) {
        const copy = [...list];
        copy.splice(idx + 1, 0, newId);
        return copy;
      }
    }
    return [...list, newId];
  }

  const existingProducts = existing as Array<{ id: number; sort_order?: number }>;
  const mode = (newId as PlacementMode) || 'end';
  const anchorProductId = modeOrAnchor as number;

  if (existingProducts.length === 0) return 1;
  const sorted = [...existingProducts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  if (mode === 'start') {
    const minOrder = sorted[0].sort_order ?? 0;
    return minOrder - 1;
  }
  if (mode === 'after' && anchorProductId) {
    const idx = sorted.findIndex((p) => p.id === anchorProductId);
    if (idx !== -1) {
      const currentOrder = sorted[idx].sort_order ?? idx;
      const nextOrder = idx + 1 < sorted.length ? (sorted[idx + 1].sort_order ?? currentOrder + 2) : currentOrder + 2;
      return Math.round((currentOrder + nextOrder) / 2);
    }
  }
  const maxOrder = Math.max(...sorted.map((p) => p.sort_order ?? 0), 0);
  return maxOrder + 1;
}

export const READY_PC_BUILDER_PRESETS: PcBuilderReadyPreset[] = [
  {
    id: 'preset-intel-ddr5-rtx4060',
    name_ar: 'تجميعة الألعاب المتوسطة (Intel Core i5 + DDR5 + RTX 4060)',
    name_en: 'Mid-Range Gaming Build (Intel Core i5 + DDR5 + RTX 4060)',
    subtitle_ar: 'منصة Intel LGA1700 مع رام DDR5 وكارت RTX 4060 للألعاب بدقة 1080p/2K',
    subtitle_en: 'Intel LGA1700 + DDR5 + RTX 4060 for 1080p/2K Gaming',
    platform: 'Intel',
    memory: 'DDR5',
    slotSkus: {
      cpu: 'CPU-INTEL-14400F',
      motherboard: 'MB-MSI-B760M-DDR5',
      ram: 'RAM-LEXAR-16GB-DDR5',
      gpu: 'BS-MSI-RTX4060',
      storage: 'SSD-WD-1TB-NVME',
      psu: 'PSU-MSI-650W',
      case: 'CASE-PCZ-ATX-RGB',
    },
  },
  {
    id: 'preset-amd-ddr4-budget',
    name_ar: 'تجميعة اقتصادية احترافية (AMD Ryzen 5 + DDR4 + RTX 3060)',
    name_en: 'Value Performance Build (AMD Ryzen 5 + DDR4 + RTX 3060)',
    subtitle_ar: 'أفضل قيمة مقابل السعر للأعمال والألعاب الخفيفة والمتوسطة مع منصة AM4 DDR4',
    subtitle_en: 'Best value AM4 DDR4 rig for productivity and 1080p gaming',
    platform: 'AMD',
    memory: 'DDR4',
    slotSkus: {
      cpu: 'CPU-AMD-R5-5600',
      motherboard: 'MB-ASUS-B550M-DDR4',
      ram: 'RAM-KINGSTON-16GB-DDR4',
      gpu: 'GPU-MSI-RTX3060-12G',
      storage: 'BS-LEXAR-NS100-256',
      psu: 'PSU-MSI-650W',
      case: 'CASE-PCZ-ATX-RGB',
    },
  },
];
