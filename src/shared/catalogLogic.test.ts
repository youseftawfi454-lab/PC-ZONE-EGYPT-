import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  DRAWER_CATEGORIES,
  filterAndSortProducts,
  formatEgpPrice,
  isValidEgyptianPhone,
  parseAdminSection,
  parseRoute,
  sanitizeText,
  validateCheckoutInput,
  type Product,
} from './catalogLogic';

test('formatEgpPrice formats Egyptian pounds with thousand separators', () => {
  assert.equal(formatEgpPrice(68500), 'EGP 68,500');
  assert.equal(formatEgpPrice(0), 'EGP 0');
});

test('isValidEgyptianPhone validates Vodafone/Orange/Etisalat/WE numbers', () => {
  assert.equal(isValidEgyptianPhone('01012345678'), true);
  assert.equal(isValidEgyptianPhone('01198765432'), true);
  assert.equal(isValidEgyptianPhone('01234567890'), true);
  assert.equal(isValidEgyptianPhone('01555555555'), true);
  assert.equal(isValidEgyptianPhone('+201012345678'), true);
  assert.equal(isValidEgyptianPhone('0223456789'), false);
  assert.equal(isValidEgyptianPhone('12345'), false);
});

test('calculateOrderTotals applies shipping threshold and FIRST coupon', () => {
  const belowThreshold = calculateOrderTotals([{ unitPriceEgp: 5000, quantity: 1 }], 'Cairo');
  assert.equal(belowThreshold.subtotalEgp, 5000);
  assert.equal(belowThreshold.shippingEgp, 95);
  assert.equal(belowThreshold.totalEgp, 5095);

  const freeViaCoupon = calculateOrderTotals([{ unitPriceEgp: 5000, quantity: 1 }], 'Cairo', 'FIRST');
  assert.equal(freeViaCoupon.shippingEgp, 0);
  assert.equal(freeViaCoupon.totalEgp, 5000);

  const couponPct = calculateOrderTotals([{ unitPriceEgp: 10000, quantity: 1 }], 'Cairo', 'PCZONE5');
  assert.equal(couponPct.discountEgp, 500);

  const aboveThreshold = calculateOrderTotals([{ unitPriceEgp: 30000, quantity: 1 }], 'Alexandria');
  assert.equal(aboveThreshold.shippingEgp, 0);
  assert.equal(aboveThreshold.totalEgp, 30000);
});

test('validateCheckoutInput rejects mobile_wallet and enforces InstaPay & Visa/Mastercard rules', () => {
  const legacyWalletRejected = validateCheckoutInput({
    customerName: 'Youssef',
    customerPhone: '01012345678',
    city: 'Cairo',
    address: 'Nasr City, Street 10, Bldg 4',
    paymentMethod: 'mobile_wallet',
    paymentSenderPhone: '01099887766',
  });
  assert.equal(legacyWalletRejected.valid, false);

  const missingCardholder = validateCheckoutInput({
    customerName: 'Youssef',
    customerPhone: '01012345678',
    city: 'Cairo',
    address: 'Nasr City, Street 10, Bldg 4',
    paymentMethod: 'visa_mastercard',
    paymentSenderName: '',
  });
  assert.equal(missingCardholder.valid, false);

  const badLast4 = validateCheckoutInput({
    customerName: 'Youssef',
    customerPhone: '01012345678',
    city: 'Cairo',
    address: 'Nasr City, Street 10, Bldg 4',
    paymentMethod: 'visa_mastercard',
    paymentSenderName: 'Youssef Adel',
    cardLast4: '12',
  });
  assert.equal(badLast4.valid, false);

  const validCard = validateCheckoutInput({
    customerName: 'Youssef',
    customerPhone: '01012345678',
    city: 'Cairo',
    address: 'Nasr City, Street 10, Bldg 4',
    paymentMethod: 'visa_mastercard',
    paymentSenderName: 'Youssef Adel',
    cardLast4: '4242',
  });
  assert.equal(validCard.valid, true);

  const missingInstapaySender = validateCheckoutInput({
    customerName: 'Youssef',
    customerPhone: '01012345678',
    city: 'Cairo',
    address: 'Nasr City, Street 10, Bldg 4',
    paymentMethod: 'instapay',
    paymentSenderName: '',
  });
  assert.equal(missingInstapaySender.valid, false);

  const validInstapay = validateCheckoutInput({
    customerName: 'Youssef',
    customerPhone: '01012345678',
    city: 'Cairo',
    address: 'Nasr City, Street 10, Bldg 4',
    paymentMethod: 'instapay',
    paymentSenderName: 'Yousef IPA',
    paymentScreenshotUrl: '/uploads/payments/ipa.png',
  });
  assert.equal(validInstapay.valid, true);

  const validCod = validateCheckoutInput({
    customerName: 'Mona Ali',
    customerPhone: '01122334455',
    city: 'Giza',
    address: 'Dokki, Tahrir St, Apt 12',
    paymentMethod: 'cod',
  });
  assert.equal(validCod.valid, true);
});

test('filterAndSortProducts filters by category, stock, search, drawerFilter, and sorts by price', () => {
  const sample: Product[] = [
    {
      id: 1,
      sku: 'A1',
      name_en: 'Lenovo LOQ',
      name_ar: 'لينوفو',
      specs_en: 'RTX 5050',
      specs_ar: 'RTX 5050',
      category: 'laptops',
      brand: 'Lenovo',
      condition: 'New',
      model_tag: 'LOQ',
      price_egp: 68500,
      in_stock: true,
      customizable: true,
      image_url: '/a.jpg',
      featured: true,
      cpu: 'Intel Core i7-13650HX',
      gpu: 'NVIDIA RTX 5050 8GB',
    },
    {
      id: 2,
      sku: 'B2',
      name_en: 'MSI GeForce RTX 4060 VENTUS',
      name_ar: 'كارت شاشة MSI RTX 4060',
      specs_en: 'NVIDIA RTX 4060 8GB GDDR6',
      specs_ar: 'كارت شاشة RTX 4060',
      category: 'hardware',
      brand: 'MSI',
      condition: 'New',
      model_tag: 'RTX-4060',
      price_egp: 17900,
      in_stock: true,
      customizable: false,
      image_url: '/b.jpg',
      featured: false,
      gpu: 'NVIDIA RTX 4060 8GB',
    },
    {
      id: 3,
      sku: 'C3',
      name_en: 'Lexar NS100 256GB SSD',
      name_ar: 'هارد SSD داخلي Lexar',
      specs_en: '256GB SATA III',
      specs_ar: '256 جيجا SATA',
      category: 'hardware',
      brand: 'Lexar',
      condition: 'New',
      model_tag: 'NS100',
      price_egp: 1650,
      in_stock: false,
      customizable: false,
      image_url: '/c.jpg',
      featured: false,
    },
    {
      id: 4,
      sku: 'D4',
      name_en: 'Dell OptiPlex 7070 Tower',
      name_ar: 'كمبيوتر Dell OptiPlex 7070',
      specs_en: 'Intel Core i7-9700',
      specs_ar: 'Core i7-9700',
      category: 'desktops',
      brand: 'Dell',
      condition: 'Used',
      model_tag: '7070',
      price_egp: 13900,
      in_stock: true,
      customizable: true,
      image_url: '/d.jpg',
      featured: false,
      cpu: 'Intel Core i7-9700',
    },
  ];

  assert.equal(filterAndSortProducts(sample, { inStockOnly: true }).length, 3);
  assert.equal(filterAndSortProducts(sample, { search: 'loq' })[0].id, 1);
  assert.equal(filterAndSortProducts(sample, { sort: 'price_asc' })[0].id, 3);

  const gpusNvidia = DRAWER_CATEGORIES.find((c) => c.id === 'gpus')?.children?.find(
    (s) => s.id === 'gpus-nvidia'
  )?.filter;
  const gpusAmd = DRAWER_CATEGORIES.find((c) => c.id === 'gpus')?.children?.find(
    (s) => s.id === 'gpus-amd'
  )?.filter;
  const prebuiltIntel = DRAWER_CATEGORIES.find((c) => c.id === 'prebuilt')?.children?.find(
    (s) => s.id === 'prebuilt-intel'
  )?.filter;
  const storageSsd = DRAWER_CATEGORIES.find((c) => c.id === 'storage_ram')?.children?.find(
    (s) => s.id === 'storage-ssd'
  )?.filter;

  assert.deepEqual(
    filterAndSortProducts(sample, { drawerFilter: gpusNvidia }).map((p) => p.id),
    [2]
  );
  assert.deepEqual(
    filterAndSortProducts(sample, { drawerFilter: gpusAmd }).map((p) => p.id),
    []
  );
  assert.deepEqual(
    filterAndSortProducts(sample, { drawerFilter: prebuiltIntel }).map((p) => p.id),
    [4]
  );
  assert.deepEqual(
    filterAndSortProducts(sample, { drawerFilter: storageSsd }).map((p) => p.id),
    [3]
  );
});

test('sanitizeText strips angle brackets and control chars', () => {
  assert.equal(sanitizeText('  <script>alert(1)</script>  '), 'scriptalert(1)/script');
});

test('parseRoute resolves /admin, /account, /product/:id, and storefront routes accurately', () => {
  assert.deepEqual(parseRoute('/admin'), { view: 'admin', productId: null });
  assert.deepEqual(parseRoute('/admin/'), { view: 'admin', productId: null });
  assert.deepEqual(parseRoute('/ADMIN/orders'), { view: 'admin', productId: null });
  assert.deepEqual(parseRoute('/admin/?tab=products'), { view: 'admin', productId: null });
  assert.deepEqual(parseRoute('/account'), { view: 'account', productId: null });
  assert.deepEqual(parseRoute('/account/'), { view: 'account', productId: null });
  assert.deepEqual(parseRoute('/product/42'), { view: 'product', productId: 42 });
  assert.deepEqual(parseRoute('/products/108/'), { view: 'product', productId: 108 });
  assert.deepEqual(parseRoute('/'), { view: 'store', productId: null });
  assert.deepEqual(parseRoute('/unknown-page'), { view: 'store', productId: null });
});

test('parseAdminSection resolves separated admin sub-routes cleanly', () => {
  assert.equal(parseAdminSection('/admin'), null);
  assert.equal(parseAdminSection('/admin/payments'), 'payments');
  assert.equal(parseAdminSection('/admin/messages'), 'messages');
  assert.equal(parseAdminSection('/admin/chat'), 'messages');
  assert.equal(parseAdminSection('/admin/categories'), 'categories');
  assert.equal(parseAdminSection('/admin/products'), 'products');
  assert.equal(parseAdminSection('/admin/site-settings'), 'site_settings');
  assert.equal(parseAdminSection('/admin', '?tab=payments'), 'payments');
  assert.equal(parseAdminSection('/admin', '?tab=messages'), 'messages');
});

test('buildWhatsAppUrl formats Egyptian local and international phone numbers cleanly', async () => {
  const { buildWhatsAppUrl } = await import('./catalogLogic.ts');
  const urlLocal = buildWhatsAppUrl('01012345678', 'أحمد');
  assert.ok(urlLocal?.startsWith('https://wa.me/201012345678?text='));
  const urlIntl = buildWhatsAppUrl('+20 112-345-6789', 'Mohamed');
  assert.ok(urlIntl?.startsWith('https://wa.me/201123456789?text='));
  assert.equal(buildWhatsAppUrl('123', 'Bad'), null);
});

test('filterAndSortProducts honors admin sort_order ascending by default', () => {
  const sample: Product[] = [
    {
      id: 1,
      sku: 'C1',
      name_en: 'CPU First ID Low Priority',
      name_ar: 'معالج 1',
      specs_en: 'LGA1700',
      specs_ar: 'LGA1700',
      category: 'cpus',
      brand: 'Intel',
      condition: 'New',
      model_tag: '14400F',
      price_egp: 9500,
      in_stock: true,
      customizable: false,
      image_url: '/a.jpg',
      featured: true,
      sort_order: 30,
    },
    {
      id: 2,
      sku: 'C2',
      name_en: 'CPU Second ID High Priority',
      name_ar: 'معالج 2',
      specs_en: 'LGA1700',
      specs_ar: 'LGA1700',
      category: 'cpus',
      brand: 'Intel',
      condition: 'New',
      model_tag: '14700',
      price_egp: 19500,
      in_stock: true,
      customizable: false,
      image_url: '/b.jpg',
      featured: false,
      sort_order: 10,
    },
    {
      id: 3,
      sku: 'C3',
      name_en: 'CPU Third ID Mid Priority',
      name_ar: 'معالج 3',
      specs_en: 'AM5',
      specs_ar: 'AM5',
      category: 'cpus',
      brand: 'AMD',
      condition: 'New',
      model_tag: '7800X3D',
      price_egp: 22900,
      in_stock: true,
      customizable: false,
      image_url: '/c.jpg',
      featured: false,
      sort_order: 20,
    },
  ];

  assert.deepEqual(
    filterAndSortProducts(sample, { category: 'cpus', sort: 'featured' }).map((p) => p.sku),
    ['C2', 'C3', 'C1']
  );
});

