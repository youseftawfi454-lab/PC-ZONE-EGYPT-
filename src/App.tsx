import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { CompareWishlistModal } from './components/CompareWishlistModal.tsx';
import { CustomerDashboard } from './components/CustomerDashboard.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { LiveChatWidget } from './components/LiveChatWidget.tsx';
import { PageViewer } from './components/PageViewer.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { PCBuilderModal } from './components/PCBuilderModal.tsx';
import { ProductDetailPage } from './components/ProductDetailPage.tsx';
import { ProductSection } from './components/ProductSection.tsx';
import { TrustAndFooter } from './components/TrustAndFooter.tsx';
import { useWebNotifications } from './hooks/useWebNotifications.ts';
import type { Lang } from './i18n/translations.ts';
import {
  apiFetch,
  setAuthToken,
  type ApiUser,
  type BrandRecord,
  type CategoryRecord,
  type PaymentConfig,
  type PaymentMethodRecord,
  type SiteSettings,
  type StorePageRecord,
} from './lib/api.ts';
import {
  filterAndSortProducts,
  parseRoute,
  type CartItem,
  type DrawerFilterSelection,
  type Product,
  type ProductCategory,
} from './shared/catalogLogic.ts';
import { DEFAULT_SITE_SETTINGS, productMatchesDynamicCategory } from './shared/siteConfig.ts';

const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  instapayHandle: 'pczonestore@instapay',
};

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = window.localStorage.getItem('betar_lang');
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('betar_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [dynamicCategories, setDynamicCategories] = useState<CategoryRecord[]>([]);
  const [dynamicBrands, setDynamicBrands] = useState<BrandRecord[]>([]);
  const [dynamicPages, setDynamicPages] = useState<
    Array<Pick<StorePageRecord, 'id' | 'slug' | 'title_ar' | 'title_en' | 'show_in_footer' | 'is_published'>>
  >([]);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [routeProduct, setRouteProduct] = useState<Product | null>(null);
  const [routeProductLoading, setRouteProductLoading] = useState(false);

  const [activePage, setActivePage] = useState<StorePageRecord | null>(null);
  const [activePageLoading, setActivePageLoading] = useState(false);

  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(DEFAULT_PAYMENT_CONFIG);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>(
    () => parseRoute(window.location.pathname).categorySlug || 'all'
  );
  const [selectedBrandSlug, setSelectedBrandSlug] = useState<string | null>(
    () => parseRoute(window.location.pathname).brandSlug || null
  );
  const [drawerFilter, setDrawerFilter] = useState<DrawerFilterSelection | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'all' | 'New' | 'Used'>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem('betar_cart');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [couponCode, setCouponCode] = useState('');

  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      const raw = window.localStorage.getItem('betar_wishlist');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [compareIds, setCompareIds] = useState<number[]>([]);

  const [user, setUser] = useState<ApiUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [listModalMode, setListModalMode] = useState<'wishlist' | 'compare' | null>(null);
  const [chatOpenSignal, setChatOpenSignal] = useState(0);
  const [pcBuilderOpen, setPcBuilderOpen] = useState(false);

  const [customerRoomCode] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('betar_chat_room_code');
    } catch {
      return null;
    }
  });

  const customerNotifs = useWebNotifications({
    enabled: route.view !== 'admin',
    lang,
    chatRoomCode: customerRoomCode,
  });

  useEffect(() => {
    const onPopState = () => {
      const nextRoute = parseRoute(window.location.pathname);
      setRoute(nextRoute);
      if (nextRoute.categorySlug) {
        setSelectedCategory(nextRoute.categorySlug);
        setSelectedBrandSlug(null);
      } else if (nextRoute.brandSlug) {
        setSelectedBrandSlug(nextRoute.brandSlug);
        setSelectedCategory('all');
      } else if (nextRoute.view === 'store') {
        setSelectedCategory('all');
        setSelectedBrandSlug(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToStore = useCallback((resetFilters = false) => {
    if (resetFilters) {
      setSelectedCategory('all');
      setSelectedBrandSlug(null);
      setDrawerFilter(null);
    }
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute({ view: 'store', productId: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToCategory = useCallback((cat: ProductCategory | 'all') => {
    setDrawerFilter(null);
    setSelectedBrandSlug(null);
    setSelectedCategory(cat);
    if (cat === 'all') {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
      setRoute({ view: 'store', productId: null });
    } else {
      const targetPath = `/category/${encodeURIComponent(String(cat))}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      setRoute({ view: 'store', productId: null, categorySlug: String(cat) });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToBrand = useCallback((slug: string) => {
    const clean = slug.trim().toLowerCase();
    setDrawerFilter(null);
    setSelectedCategory('all');
    setSelectedBrandSlug(clean);
    const targetPath = `/mark/${encodeURIComponent(clean)}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute({ view: 'store', productId: null, brandSlug: clean });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToPage = useCallback((slug: string) => {
    const clean = slug.trim().toLowerCase();
    const targetPath = `/page/${encodeURIComponent(clean)}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute({ view: 'page', productId: null, pageSlug: clean });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToAdmin = useCallback(() => {
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    setRoute({ view: 'admin', productId: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToAccount = useCallback(() => {
    if (window.location.pathname !== '/account') {
      window.history.pushState({}, '', '/account');
    }
    setRoute({ view: 'account', productId: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToProduct = useCallback((product: Product) => {
    const targetPath = `/product/${product.id}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRouteProduct(product);
    setRoute({ view: 'product', productId: product.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenPCBuilder = useCallback(() => {
    if (siteSettings.pc_builder_enabled === false) return;
    setPcBuilderOpen(true);
  }, [siteSettings.pc_builder_enabled]);

  const handleNavigateLink = useCallback(
    (href: string) => {
      const clean = String(href || '').trim();
      if (!clean) return;
      if (clean.startsWith('http://') || clean.startsWith('https://')) {
        window.location.assign(clean);
        return;
      }
      if (clean === '/pc-builder' || clean === 'pc-builder') {
        handleOpenPCBuilder();
        return;
      }
      if (clean.startsWith('/page/')) {
        navigateToPage(clean.replace(/^\/page\//, ''));
        return;
      }
      if (clean.startsWith('/category/')) {
        navigateToCategory(clean.replace(/^\/category\//, ''));
        return;
      }
      if (clean.startsWith('/mark/') || clean.startsWith('/brand/')) {
        navigateToBrand(clean.replace(/^\/(mark|brand)\//, ''));
        return;
      }
      if (clean.startsWith('/admin')) {
        navigateToAdmin();
        return;
      }
      if (clean.startsWith('/account')) {
        navigateToAccount();
        return;
      }
      navigateToStore(true);
    },
    [
      handleOpenPCBuilder,
      navigateToAccount,
      navigateToAdmin,
      navigateToBrand,
      navigateToCategory,
      navigateToPage,
      navigateToStore,
    ]
  );

  useEffect(() => {
    if (route.view !== 'product' || !route.productId) {
      setRouteProduct(null);
      return;
    }
    const found = products.find((p) => p.id === route.productId);
    if (found) {
      setRouteProduct(found);
      setRouteProductLoading(false);
      return;
    }
    let cancelled = false;
    setRouteProductLoading(true);
    apiFetch<{ product: Product }>(`/api/products/${route.productId}`)
      .then((res) => {
        if (!cancelled) setRouteProduct(res.product || null);
      })
      .catch(() => {
        if (!cancelled) setRouteProduct(null);
      })
      .finally(() => {
        if (!cancelled) setRouteProductLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.view, route.productId, products]);

  useEffect(() => {
    if (route.view !== 'page' || !route.pageSlug) {
      setActivePage(null);
      return;
    }
    let cancelled = false;
    setActivePageLoading(true);
    apiFetch<{ page: StorePageRecord }>(`/api/pages/${encodeURIComponent(route.pageSlug)}`)
      .then((res) => {
        if (!cancelled) setActivePage(res.page || null);
      })
      .catch(() => {
        if (!cancelled) setActivePage(null);
      })
      .finally(() => {
        if (!cancelled) setActivePageLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.view, route.pageSlug]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem('betar_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--pcz-primary', siteSettings.primary_color || '#162A45');
    root.style.setProperty('--pcz-accent', siteSettings.accent_color || '#1CA3EC');
    root.style.setProperty('--pcz-secondary', siteSettings.secondary_color || '#1D3557');

    const storeTitle = lang === 'ar' ? siteSettings.seo_title_ar : siteSettings.seo_title_en;
    const storeDesc = lang === 'ar' ? siteSettings.seo_description_ar : siteSettings.seo_description_en;

    if (route.view === 'admin') {
      document.title = `لوحة الإدارة — ${siteSettings.store_name_en || 'PC Zone Store'}`;
    } else if (route.view === 'page' && activePage) {
      document.title = `${lang === 'ar' ? activePage.title_ar : activePage.title_en} — ${siteSettings.store_name_en}`;
    } else if (storeTitle) {
      document.title = storeTitle;
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && storeDesc) {
      metaDesc.setAttribute('content', storeDesc);
    }
  }, [siteSettings, lang, route.view, activePage]);

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    try {
      window.localStorage.setItem('betar_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('betar_cart', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem('betar_wishlist', JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  const fetchSiteConfig = useCallback(async () => {
    try {
      const res = await apiFetch<{
        settings?: SiteSettings;
        categories?: CategoryRecord[];
        brands?: BrandRecord[];
        pages?: Array<
          Pick<StorePageRecord, 'id' | 'slug' | 'title_ar' | 'title_en' | 'show_in_footer' | 'is_published'>
        >;
      }>('/api/site-config');
      if (res.settings) {
        setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...res.settings });
      }
      if (Array.isArray(res.categories)) setDynamicCategories(res.categories);
      if (Array.isArray(res.brands)) setDynamicBrands(res.brands);
      if (Array.isArray(res.pages)) setDynamicPages(res.pages);
    } catch {
      // fallback to defaults cleanly
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const res = await apiFetch<{ products: Product[] }>('/api/products');
      setProducts(res.products || []);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const fetchPaymentMethods = useCallback(async () => {
    try {
      const res = await apiFetch<{ paymentMethods: PaymentMethodRecord[] }>('/api/payment-methods');
      setPaymentMethods(res.paymentMethods || []);
    } catch {
      // fallback remains in CheckoutModal
    }
  }, []);

  useEffect(() => {
    fetchSiteConfig();
    fetchProducts();
    fetchPaymentMethods();
    apiFetch<PaymentConfig>('/api/payment-config')
      .then((cfg) => setPaymentConfig(cfg))
      .catch(() => {});
    apiFetch<{ user: ApiUser }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, [fetchSiteConfig, fetchProducts, fetchPaymentMethods]);

  const activeBrand = useMemo<BrandRecord | null>(() => {
    if (!selectedBrandSlug) return null;
    const found = dynamicBrands.find((b) => b.slug.toLowerCase() === selectedBrandSlug.toLowerCase());
    if (found) return found;
    return {
      id: 0,
      slug: selectedBrandSlug,
      route_path: `/mark/${selectedBrandSlug}`,
      name_ar: selectedBrandSlug.toUpperCase(),
      name_en: selectedBrandSlug.toUpperCase(),
      description_ar: `منتجات ${selectedBrandSlug.toUpperCase()}`,
      description_en: `${selectedBrandSlug.toUpperCase()} Products`,
      logo_url: '',
      featured_category: '',
      is_active: true,
      sort_order: 99,
    };
  }, [selectedBrandSlug, dynamicBrands]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    for (const cat of dynamicCategories) {
      counts[cat.slug] = products.filter((p) => productMatchesDynamicCategory(p, cat)).length;
    }
    return counts;
  }, [products, dynamicCategories]);

  const filteredProducts = useMemo(() => {
    const dynamicCatObj =
      selectedCategory !== 'all'
        ? (dynamicCategories.find((c) => c.slug.toLowerCase() === String(selectedCategory).toLowerCase()) ||
           dynamicCategories.find((c) => c.filter_category.toLowerCase() === String(selectedCategory).toLowerCase()))
        : undefined;

    const useDynamicMatch = Boolean(dynamicCatObj && !drawerFilter);

    let list = filterAndSortProducts(products, {
      category: useDynamicMatch ? 'all' : selectedCategory,
      drawerFilter,
      search: searchQuery,
      condition: conditionFilter,
      inStockOnly,
      sort: sortBy,
    });

    if (useDynamicMatch && dynamicCatObj) {
      list = list.filter((p) => productMatchesDynamicCategory(p, dynamicCatObj));
    }

    if (selectedBrandSlug) {
      const slugNorm = selectedBrandSlug.toLowerCase();
      const brandEn = (activeBrand?.name_en || '').toLowerCase();
      const brandAr = (activeBrand?.name_ar || '').toLowerCase();
      list = list.filter((p) => {
        const pb = String(p.brand || '').toLowerCase();
        return (
          pb === slugNorm ||
          pb.includes(slugNorm) ||
          (brandEn && pb.includes(brandEn)) ||
          (brandAr && pb.includes(brandAr))
        );
      });
    }

    return list;
  }, [
    products,
    selectedCategory,
    dynamicCategories,
    drawerFilter,
    searchQuery,
    conditionFilter,
    inStockOnly,
    sortBy,
    selectedBrandSlug,
    activeBrand,
  ]);

  const handleAddToCart = (
    product: Product,
    customization = '',
    extraPriceEgp = 0,
    quantity = 1
  ) => {
    if (!product.in_stock) return;
    const safeQty = Math.max(1, Math.min(20, quantity));
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.product.id === product.id && (item.customization || '') === customization
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + safeQty,
        };
        return next;
      }
      return [...prev, { product, quantity: safeQty, customization, extraPriceEgp }];
    });
  };

  const handleUpdateCartQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === idx ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleWishlist = (id: number) => {
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      const next = [...prev, id].slice(-4);
      return next;
    });
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedBrandSlug(null);
    setDrawerFilter(null);
    setSearchQuery('');
    setConditionFilter('all');
    setInStockOnly(false);
    setSortBy('featured');
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute({ view: 'store', productId: null });
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem('betar_chat_room_code');
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setAuthOpen(false);
  };

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const showHero =
    route.view === 'store' &&
    selectedCategory === 'all' &&
    !selectedBrandSlug &&
    drawerFilter === null &&
    searchQuery.trim() === '' &&
    conditionFilter === 'all' &&
    !inStockOnly &&
    sortBy === 'featured';

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F7FA] dark:bg-[#09111e] text-slate-900 dark:text-slate-100 transition-colors">
      {route.view !== 'admin' && (
        <Header
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((prev) => !prev)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onSelectCategory={navigateToCategory}
          drawerFilter={drawerFilter}
          onSelectDrawerFilter={(filter) => {
            setSelectedBrandSlug(null);
            setDrawerFilter(filter);
            navigateToStore(false);
          }}
          cartCount={cart.reduce((s, i) => s + i.quantity, 0)}
          wishlistCount={wishlistIds.length}
          compareCount={compareIds.length}
          onOpenCart={() => setCartOpen(true)}
          onOpenWishlist={() => setListModalMode('wishlist')}
          onOpenCompare={() => setListModalMode('compare')}
          user={user}
          onOpenAuth={() => setAuthOpen(true)}
          onNavigateAccount={navigateToAccount}
          activeView={route.view}
          onNavigateView={(view) => {
            if (view === 'admin') navigateToAdmin();
            else if (view === 'account') navigateToAccount();
            else navigateToStore(false);
          }}
          categoryCounts={categoryCounts}
          onOpenPCBuilder={handleOpenPCBuilder}
          inStockOnly={inStockOnly}
          onToggleInStockOnly={() => {
            setInStockOnly((v) => !v);
            navigateToStore(false);
          }}
          siteSettings={siteSettings}
          dynamicCategories={dynamicCategories}
          dynamicPages={dynamicPages}
          onNavigatePage={navigateToPage}
          notifications={customerNotifs.notifications}
          unreadNotifCount={customerNotifs.unreadCount}
          pushPermission={customerNotifs.permission}
          onEnableNotifications={() => {
            void customerNotifs.subscribePush();
          }}
          onMarkNotifsRead={() => {
            void customerNotifs.markAllRead();
          }}
        />
      )}

      <main>
        {route.view === 'admin' ? (
          !authChecked ? (
            <section dir="rtl" className="min-h-screen flex items-center justify-center px-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
                جاري التحقق من جلسة الإدارة...
              </div>
            </section>
          ) : (
            <ErrorBoundary
              lang="ar"
              titleAr="تعذر تحميل لوحة الإدارة"
              titleEn="Unable to load Admin Dashboard"
              onBackToStore={() => navigateToStore(true)}
            >
              <AdminDashboard
                lang={lang}
                user={user}
                products={products}
                onRefreshProducts={fetchProducts}
                onRefreshPaymentMethods={fetchPaymentMethods}
                onRefreshSiteConfig={fetchSiteConfig}
                onAuthSuccess={(u, token) => {
                  if (token) setAuthToken(token);
                  setUser(u);
                }}
                onLogout={handleLogout}
                onBackToStore={() => navigateToStore(true)}
              />
            </ErrorBoundary>
          )
        ) : route.view === 'account' ? (
          <>
            <ErrorBoundary
              lang={lang}
              titleAr="تعذر تحميل بوابة العميل"
              titleEn="Unable to load Customer Dashboard"
              onBackToStore={() => navigateToStore(true)}
            >
              <CustomerDashboard
                lang={lang}
                user={user}
                authChecked={authChecked}
                onAuthSuccess={(u, token) => {
                  if (token) setAuthToken(token);
                  setUser(u);
                }}
                onOpenAuth={() => setAuthOpen(true)}
                onOpenChat={() => setChatOpenSignal((s) => s + 1)}
                onLogout={handleLogout}
                onBackToStore={() => navigateToStore(true)}
              />
            </ErrorBoundary>

            <TrustAndFooter
              lang={lang}
              onSelectCategory={navigateToCategory}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={handleOpenPCBuilder}
              siteSettings={siteSettings}
              dynamicCategories={dynamicCategories}
              dynamicBrands={dynamicBrands}
              dynamicPages={dynamicPages}
              onSelectBrandSlug={navigateToBrand}
              onNavigatePage={navigateToPage}
            />
          </>
        ) : route.view === 'page' ? (
          <ErrorBoundary
            lang={lang}
            titleAr="تعذر تحميل الصفحة"
            titleEn="Unable to load page"
            onBackToStore={() => navigateToStore(true)}
          >
            <PageViewer
              lang={lang}
              page={activePage}
              loading={activePageLoading}
              onBackToStore={() => navigateToStore(true)}
              onNavigateLink={handleNavigateLink}
            />

            <TrustAndFooter
              lang={lang}
              onSelectCategory={navigateToCategory}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={handleOpenPCBuilder}
              siteSettings={siteSettings}
              dynamicCategories={dynamicCategories}
              dynamicBrands={dynamicBrands}
              dynamicPages={dynamicPages}
              onSelectBrandSlug={navigateToBrand}
              onNavigatePage={navigateToPage}
            />
          </ErrorBoundary>
        ) : route.view === 'product' ? (
          <ErrorBoundary
            lang={lang}
            titleAr="تعذر تحميل صفحة المنتج"
            titleEn="Unable to load product page"
            onBackToStore={() => navigateToStore(true)}
          >
            <ProductDetailPage
              product={routeProduct}
              allProducts={products}
              loading={routeProductLoading || productsLoading}
              lang={lang}
              user={user}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              onBackToStore={() => navigateToStore(true)}
              onSelectCategory={navigateToCategory}
              onOpenDetail={navigateToProduct}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={toggleCompare}
              onOpenCompare={() => setListModalMode('compare')}
              onAddToCart={handleAddToCart}
            />

            <TrustAndFooter
              lang={lang}
              onSelectCategory={navigateToCategory}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={handleOpenPCBuilder}
              siteSettings={siteSettings}
              dynamicCategories={dynamicCategories}
              dynamicBrands={dynamicBrands}
              dynamicPages={dynamicPages}
              onSelectBrandSlug={navigateToBrand}
              onNavigatePage={navigateToPage}
            />
          </ErrorBoundary>
        ) : (
          <ErrorBoundary
            lang={lang}
            titleAr="تعذر تحميل واجهة المتجر"
            titleEn="Unable to load storefront"
          >
            {showHero && (
              <HeroSection
                lang={lang}
                products={products}
                onSelectCategory={navigateToCategory}
                onOpenPCBuilder={handleOpenPCBuilder}
                siteSettings={siteSettings}
                dynamicCategories={dynamicCategories}
              />
            )}

            <ProductSection
              products={products}
              filteredProducts={filteredProducts}
              loading={productsLoading}
              lang={lang}
              selectedCategory={selectedCategory}
              drawerFilter={drawerFilter}
              searchQuery={searchQuery}
              conditionFilter={conditionFilter}
              onConditionChange={setConditionFilter}
              inStockOnly={inStockOnly}
              onInStockOnlyChange={setInStockOnly}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onSelectCategory={navigateToCategory}
              onResetFilters={handleResetFilters}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={toggleCompare}
              onAddToCart={(p) => handleAddToCart(p)}
              onOpenDetail={navigateToProduct}
              onOpenCompare={() => setListModalMode('compare')}
              onOpenPCBuilder={handleOpenPCBuilder}
              siteSettings={siteSettings}
              dynamicCategories={dynamicCategories}
              activeBrand={activeBrand}
            />

            <TrustAndFooter
              lang={lang}
              onSelectCategory={navigateToCategory}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={handleOpenPCBuilder}
              siteSettings={siteSettings}
              dynamicCategories={dynamicCategories}
              dynamicBrands={dynamicBrands}
              dynamicPages={dynamicPages}
              onSelectBrandSlug={navigateToBrand}
              onNavigatePage={navigateToPage}
            />
          </ErrorBoundary>
        )}
      </main>

      <CartDrawer
        open={cartOpen}
        lang={lang}
        items={cart}
        couponCode={couponCode}
        onApplyCoupon={setCouponCode}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClose={() => setCartOpen(false)}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        lang={lang}
        items={cart}
        couponCode={couponCode}
        user={user}
        paymentConfig={paymentConfig}
        paymentMethods={paymentMethods}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={() => {
          setCart([]);
          setCouponCode('');
        }}
        onAuthSuccess={(u, token) => {
          if (token) setAuthToken(token);
          setUser(u);
        }}
        onOpenAccount={navigateToAccount}
      />

      <AuthModal
        open={authOpen}
        lang={lang}
        user={user}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={(u, token) => {
          if (token) setAuthToken(token);
          setUser(u);
        }}
        onLogout={handleLogout}
        onOpenChat={() => {
          setAuthOpen(false);
          setChatOpenSignal((s) => s + 1);
        }}
        onOpenPortal={() => {
          setAuthOpen(false);
          navigateToAccount();
        }}
      />

      <CompareWishlistModal
        mode={listModalMode}
        lang={lang}
        items={listModalMode === 'wishlist' ? wishlistProducts : compareProducts}
        onClose={() => setListModalMode(null)}
        onRemove={(id) => (listModalMode === 'wishlist' ? toggleWishlist(id) : toggleCompare(id))}
        onAddToCart={(p) => handleAddToCart(p)}
      />

      <PCBuilderModal
        lang={lang}
        isOpen={siteSettings.pc_builder_enabled !== false && pcBuilderOpen}
        onClose={() => setPcBuilderOpen(false)}
        products={products}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
      />

      {route.view !== 'admin' && (
        <LiveChatWidget lang={lang} user={user} openSignal={chatOpenSignal} />
      )}
      <OfflineIndicator lang={lang} />
    </div>
  );
}
