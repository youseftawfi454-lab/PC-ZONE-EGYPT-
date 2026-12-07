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
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { PCBuilderModal } from './components/PCBuilderModal.tsx';
import { ProductDetailPage } from './components/ProductDetailPage.tsx';
import { ProductSection } from './components/ProductSection.tsx';
import { TrustAndFooter } from './components/TrustAndFooter.tsx';
import type { Lang } from './i18n/translations.ts';
import {
  apiFetch,
  setAuthToken,
  type ApiUser,
  type PaymentConfig,
  type PaymentMethodRecord,
} from './lib/api.ts';
import {
  filterAndSortProducts,
  parseRoute,
  type CartItem,
  type DrawerFilterSelection,
  type Product,
  type ProductCategory,
} from './shared/catalogLogic.ts';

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

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [routeProduct, setRouteProduct] = useState<Product | null>(null);
  const [routeProductLoading, setRouteProductLoading] = useState(false);

  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(DEFAULT_PAYMENT_CONFIG);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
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

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToStore = useCallback(() => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute({ view: 'store', productId: null });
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
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem('betar_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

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
    fetchProducts();
    fetchPaymentMethods();
    apiFetch<PaymentConfig>('/api/payment-config')
      .then((cfg) => setPaymentConfig(cfg))
      .catch(() => {});
    apiFetch<{ user: ApiUser }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, [fetchProducts, fetchPaymentMethods]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        category: selectedCategory,
        drawerFilter,
        search: searchQuery,
        condition: conditionFilter,
        inStockOnly,
        sort: sortBy,
      }),
    [products, selectedCategory, drawerFilter, searchQuery, conditionFilter, inStockOnly, sortBy]
  );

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
    setDrawerFilter(null);
    setSearchQuery('');
    setConditionFilter('all');
    setInStockOnly(false);
    setSortBy('featured');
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
          onSelectCategory={(cat) => {
            setDrawerFilter(null);
            setSelectedCategory(cat);
            navigateToStore();
          }}
          drawerFilter={drawerFilter}
          onSelectDrawerFilter={(filter) => {
            setDrawerFilter(filter);
            navigateToStore();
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
            else navigateToStore();
          }}
          categoryCounts={categoryCounts}
          onOpenPCBuilder={() => setPcBuilderOpen(true)}
          inStockOnly={inStockOnly}
          onToggleInStockOnly={() => {
            setInStockOnly((v) => !v);
            navigateToStore();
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
              onBackToStore={navigateToStore}
            >
              <AdminDashboard
                lang={lang}
                user={user}
                products={products}
                onRefreshProducts={fetchProducts}
                onRefreshPaymentMethods={fetchPaymentMethods}
                onAuthSuccess={(u, token) => {
                  if (token) setAuthToken(token);
                  setUser(u);
                }}
                onLogout={handleLogout}
                onBackToStore={navigateToStore}
              />
            </ErrorBoundary>
          )
        ) : route.view === 'account' ? (
          <>
            <ErrorBoundary
              lang={lang}
              titleAr="تعذر تحميل بوابة العميل"
              titleEn="Unable to load Customer Dashboard"
              onBackToStore={navigateToStore}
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
                onBackToStore={navigateToStore}
              />
            </ErrorBoundary>

            <TrustAndFooter
              lang={lang}
              onSelectCategory={(cat) => {
                setDrawerFilter(null);
                setSelectedCategory(cat);
                navigateToStore();
              }}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={() => setPcBuilderOpen(true)}
            />
          </>
        ) : route.view === 'product' ? (
          <ErrorBoundary
            lang={lang}
            titleAr="تعذر تحميل صفحة المنتج"
            titleEn="Unable to load product page"
            onBackToStore={navigateToStore}
          >
            <ProductDetailPage
              product={routeProduct}
              allProducts={products}
              loading={routeProductLoading || productsLoading}
              lang={lang}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              onBackToStore={navigateToStore}
              onSelectCategory={(cat) => {
                setDrawerFilter(null);
                setSelectedCategory(cat);
                navigateToStore();
              }}
              onOpenDetail={navigateToProduct}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={toggleCompare}
              onOpenCompare={() => setListModalMode('compare')}
              onAddToCart={handleAddToCart}
            />

            <TrustAndFooter
              lang={lang}
              onSelectCategory={(cat) => {
                setDrawerFilter(null);
                setSelectedCategory(cat);
                navigateToStore();
              }}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={() => setPcBuilderOpen(true)}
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
                onSelectCategory={(cat) => setSelectedCategory(cat)}
                onOpenPCBuilder={() => setPcBuilderOpen(true)}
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
              onSelectCategory={(cat) => {
                setDrawerFilter(null);
                setSelectedCategory(cat);
              }}
              onResetFilters={handleResetFilters}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={toggleCompare}
              onAddToCart={(p) => handleAddToCart(p)}
              onOpenDetail={navigateToProduct}
              onOpenCompare={() => setListModalMode('compare')}
              onOpenPCBuilder={() => setPcBuilderOpen(true)}
            />

            <TrustAndFooter
              lang={lang}
              onSelectCategory={(cat) => {
                setDrawerFilter(null);
                setSelectedCategory(cat);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenCart={() => setCartOpen(true)}
              onOpenWishlist={() => setListModalMode('wishlist')}
              onOpenPCBuilder={() => setPcBuilderOpen(true)}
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
        isOpen={pcBuilderOpen}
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
