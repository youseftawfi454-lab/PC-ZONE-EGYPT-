import test from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from './catalogLogic.ts';
import {
  DEFAULT_SITE_SETTINGS,
  applyActivityPreset,
  checkBuildCompatibility,
  computePlacedProductOrder,
  filterBuilderSlotProducts,
  isPcBuilderComponentProduct,
  normalizeBrandSlug,
  normalizeCategorySlug,
  normalizePageSlug,
  productMatchesDynamicCategory,
  type CategoryRecord,
} from './siteConfig.ts';

const MOCK_LAPTOP: Product = {
  id: 1,
  sku: 'LAP-1',
  name_en: 'Lenovo LOQ Gaming Laptop Core i7 RTX 4060',
  name_ar: 'لابتوب Lenovo LOQ',
  specs_en: '16GB DDR5 · RTX 4060 · 512GB SSD',
  specs_ar: 'معالج Core i7',
  category: 'laptops',
  brand: 'Lenovo',
  condition: 'New',
  model_tag: 'LOQ',
  price_egp: 65000,
  in_stock: true,
  customizable: true,
  image_url: '/img.jpg',
  featured: true,
};

const MOCK_INTEL_CPU: Product = {
  id: 2,
  sku: 'CPU-1',
  name_en: 'Intel Core i5-14400F Desktop Processor LGA1700 DDR5/DDR4',
  name_ar: 'معالج Intel Core i5-14400F',
  specs_en: 'LGA1700 · Supports DDR5 / DDR4',
  specs_ar: 'يدعم DDR5 و DDR4',
  category: 'hardware',
  brand: 'Intel',
  condition: 'New',
  model_tag: '14400F',
  price_egp: 9500,
  in_stock: true,
  customizable: false,
  image_url: '/img.jpg',
  featured: false,
};

const MOCK_AMD_MB_DDR4: Product = {
  id: 3,
  sku: 'MB-1',
  name_en: 'ASUS PRIME B550M-K AMD AM4 DDR4 Motherboard',
  name_ar: 'لوحة أم ASUS B550M DDR4',
  specs_en: 'AMD AM4 · DDR4 · Micro-ATX',
  specs_ar: 'منصة AMD AM4 · رام DDR4',
  category: 'hardware',
  brand: 'ASUS',
  condition: 'New',
  model_tag: 'B550M',
  price_egp: 5800,
  in_stock: true,
  customizable: false,
  image_url: '/img.jpg',
  featured: false,
};

const MOCK_RAM_DDR5: Product = {
  id: 4,
  sku: 'RAM-1',
  name_en: 'Lexar 16GB DDR5 5600MHz Desktop RAM Memory',
  name_ar: 'رام Lexar 16GB DDR5',
  specs_en: '16GB DDR5 UDIMM 5600MHz',
  specs_ar: 'ذاكرة DDR5 للكمبيوتر',
  category: 'hardware',
  brand: 'Lexar',
  condition: 'New',
  model_tag: 'DDR5-16G',
  price_egp: 3200,
  in_stock: true,
  customizable: false,
  image_url: '/img.jpg',
  featured: false,
};

test('normalizeCategorySlug, normalizeBrandSlug, and normalizePageSlug normalize paths cleanly', () => {
  assert.deepEqual(normalizeCategorySlug('/category/vga'), { slug: 'vga', routePath: '/category/vga' });
  assert.deepEqual(normalizeCategorySlug('GPUs & VGA'), { slug: 'gpus-vga', routePath: '/category/gpus-vga' });
  assert.deepEqual(normalizeBrandSlug('/mark/msi'), { slug: 'msi', routePath: '/mark/msi' });
  assert.equal(normalizePageSlug('/page/Privacy Policy'), 'privacy-policy');
});

test('applyActivityPreset hides non-matching sections & PC Builder when laptops_only is selected', () => {
  const updated = applyActivityPreset(DEFAULT_SITE_SETTINGS, 'laptops_only');
  assert.equal(updated.store_activity, 'laptops_only');
  assert.equal(updated.pc_builder_enabled, false);
  const pcBuilderNav = updated.nav_items.find((n) => n.type === 'pc_builder');
  assert.equal(pcBuilderNav?.visible, false);
  const laptopsNav = updated.nav_items.find((n) => n.target === 'laptops');
  assert.equal(laptopsNav?.visible, true);
});

test('PC Builder excludes laptops strictly from component slots and checks Intel/AMD & DDR4/DDR5 compatibility', () => {
  assert.equal(isPcBuilderComponentProduct(MOCK_LAPTOP, 'cpu'), false);
  assert.equal(isPcBuilderComponentProduct(MOCK_LAPTOP, 'gpu'), false);
  assert.equal(isPcBuilderComponentProduct(MOCK_LAPTOP, 'motherboard'), false);
  assert.equal(isPcBuilderComponentProduct(MOCK_INTEL_CPU, 'cpu'), true);

  const list = [MOCK_LAPTOP, MOCK_INTEL_CPU, MOCK_AMD_MB_DDR4, MOCK_RAM_DDR5];
  const cpus = filterBuilderSlotProducts(list, 'cpu', 'Intel', 'all');
  assert.equal(cpus.length, 1);
  assert.equal(cpus[0].sku, 'CPU-1');

  const ddr5Ram = filterBuilderSlotProducts(list, 'ram', 'all', 'DDR5');
  assert.equal(ddr5Ram.length, 1);
  assert.equal(ddr5Ram[0].sku, 'RAM-1');

  const compat = checkBuildCompatibility({
    cpu: MOCK_INTEL_CPU,
    motherboard: MOCK_AMD_MB_DDR4,
    ram: MOCK_RAM_DDR5,
  });
  assert.equal(compat.compatible, false);
  assert.equal(compat.issuesAr.length, 2);
});

test('computePlacedProductOrder places products at end, start, or right after a specific product ID', () => {
  assert.deepEqual(computePlacedProductOrder([10, 20, 30], 40, 'end'), [10, 20, 30, 40]);
  assert.deepEqual(computePlacedProductOrder([10, 20, 30], 40, 'start'), [40, 10, 20, 30]);
  assert.deepEqual(computePlacedProductOrder([10, 20, 30], 40, 'after', 10), [10, 40, 20, 30]);
  assert.deepEqual(computePlacedProductOrder([10, 20, 30], 30, 'after', 10), [10, 30, 20]);
  assert.deepEqual(computePlacedProductOrder([10, 20, 30], 40, 'after', 999), [10, 20, 30, 40]);
});

test('PC Builder accepts dedicated cpus and vga categories in their matching slots only', () => {
  const dedicatedCpu: Product = { ...MOCK_INTEL_CPU, id: 90, category: 'cpus', name_en: 'i7-14700 Box', specs_en: '' };
  const dedicatedGpu: Product = { ...MOCK_INTEL_CPU, id: 91, category: 'vga', name_en: 'RTX 4070', specs_en: '' };
  assert.equal(isPcBuilderComponentProduct(dedicatedCpu, 'cpu'), true);
  assert.equal(isPcBuilderComponentProduct(dedicatedCpu, 'gpu'), false);
  assert.equal(isPcBuilderComponentProduct(dedicatedGpu, 'gpu'), true);
  assert.equal(isPcBuilderComponentProduct(dedicatedGpu, 'cpu'), false);
});

test('productMatchesDynamicCategory matches direct slugs and hardware component categories', () => {
  const cpuProd: Product = { ...MOCK_INTEL_CPU, id: 101, category: 'cpus', name_en: 'Intel Core i7-14700', specs_en: 'LGA1700' };
  const hardwareCpuProd: Product = { ...MOCK_INTEL_CPU, id: 102, category: 'hardware', name_en: 'Intel Core i5-14400F Processor', specs_en: 'CPU' };
  const vgaProd: Product = { ...MOCK_INTEL_CPU, id: 103, category: 'vga', name_en: 'MSI RTX 4060 GPU', specs_en: '8GB GDDR6' };

  const cpuCategory = {
    id: 1,
    slug: 'cpus',
    route_path: '/category/cpus',
    name_ar: 'المعالجات',
    name_en: 'Processors',
    filter_category: 'cpus',
    filter_keywords: 'processor,cpu,core i,ryzen,معالج',
    sort_order: 3,
    image_url: '',
    show_in_nav: true,
    is_active: true,
  };

  const vgaCategory: CategoryRecord = {
    id: 2,
    slug: 'vga',
    route_path: '/category/vga',
    name_ar: 'كروت الشاشة',
    name_en: 'Graphics Cards',
    filter_category: 'vga',
    filter_keywords: 'rtx,gtx,radeon,graphics card,كارت شاشة',
    sort_order: 4,
    image_url: '',
    show_in_nav: true,
    is_active: true,
  };

  assert.equal(productMatchesDynamicCategory(cpuProd, cpuCategory), true);
  assert.equal(productMatchesDynamicCategory(hardwareCpuProd, cpuCategory), true);
  assert.equal(productMatchesDynamicCategory(vgaProd, cpuCategory), false);
  assert.equal(productMatchesDynamicCategory(vgaProd, vgaCategory), true);
});
