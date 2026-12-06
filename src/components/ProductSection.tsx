import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Cpu, Layers, Pause, Play } from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import type { DrawerFilterSelection, Product, ProductCategory } from '../shared/catalogLogic.ts';
import { InvertedSectionHeader } from './HeroSection.tsx';
import { ProductCard } from './ProductCard.tsx';

interface CategoryCarouselRowProps {
  title: string;
  categoryId: ProductCategory;
  products: Product[];
  lang: Lang;
  wishlistIds: number[];
  compareIds: number[];
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (id: number) => void;
  onAddToCart: (p: Product) => void;
  onOpenDetail: (p: Product) => void;
  onViewAll: (cat: ProductCategory) => void;
}

const CategoryCarouselRow: React.FC<CategoryCarouselRowProps> = ({
  title,
  categoryId,
  products,
  lang,
  wishlistIds,
  compareIds,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onOpenDetail,
  onViewAll,
}) => {
  const t = TEXT[lang];
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(true);

  useEffect(() => {
    if (paused || products.length <= 2) return;
    const timer = window.setInterval(() => {
      const el = scrollRef.current;
      if (!el) return;
      const step = 300;
      const delta = lang === 'ar' ? -step : step;
      el.scrollBy({ left: delta, behavior: 'smooth' });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [paused, products.length, lang]);

  const scrollByAmount = (dir: 'prev' | 'next') => {
    const el = scrollRef.current;
    if (!el) return;
    const step = 310;
    const isRtl = lang === 'ar';
    const delta = dir === 'next' ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (products.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#162A45] dark:text-white">{title}</h2>
        <button
          type="button"
          onClick={() => onViewAll(categoryId)}
          className="text-sm font-bold text-[#0099E5] dark:text-[#38bdf8] hover:underline whitespace-nowrap cursor-pointer"
        >
          {t.viewAll}
        </button>
      </div>

      <div className="relative">
        <div ref={scrollRef} className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-2">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              lang={lang}
              inWishlist={wishlistIds.includes(product.id)}
              inCompare={compareIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
              onAddToCart={onAddToCart}
              onOpenDetail={onOpenDetail}
              className="shrink-0 w-[260px] sm:w-[285px]"
            />
          ))}
        </div>

        {products.length > 2 && (
          <>
            <button
              type="button"
              onClick={() => scrollByAmount('prev')}
              aria-label={lang === 'ar' ? 'السابق' : 'Previous'}
              className="hidden sm:flex absolute top-1/2 -translate-y-1/2 start-1 z-10 w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md items-center justify-center text-[#0099E5] dark:text-sky-300 hover:scale-105 transition-transform cursor-pointer"
            >
              {lang === 'ar' ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount('next')}
              aria-label={lang === 'ar' ? 'التالي' : 'Next'}
              className="hidden sm:flex absolute top-1/2 -translate-y-1/2 end-1 z-10 w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md items-center justify-center text-[#0099E5] dark:text-sky-300 hover:scale-105 transition-transform cursor-pointer"
            >
              {lang === 'ar' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </>
        )}
      </div>

      {products.length > 4 && (
        <div>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-xs font-semibold text-[#162A45] dark:text-sky-300 hover:bg-[#EEF6FC] dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5 text-[#0099E5]" /> : <Pause className="w-3.5 h-3.5 text-[#0099E5]" />}
            <span>{paused ? t.resumeCarousel : t.pauseCarousel}</span>
          </button>
        </div>
      )}
    </section>
  );
};

interface ProductSectionProps {
  products: Product[];
  filteredProducts: Product[];
  loading: boolean;
  lang: Lang;
  selectedCategory: ProductCategory | 'all';
  drawerFilter?: DrawerFilterSelection | null;
  searchQuery: string;
  conditionFilter: 'all' | 'New' | 'Used';
  onConditionChange: (val: 'all' | 'New' | 'Used') => void;
  inStockOnly: boolean;
  onInStockOnlyChange: (val: boolean) => void;
  sortBy: 'featured' | 'price_asc' | 'price_desc';
  onSortChange: (val: 'featured' | 'price_asc' | 'price_desc') => void;
  onSelectCategory: (cat: ProductCategory | 'all') => void;
  onResetFilters: () => void;
  wishlistIds: number[];
  compareIds: number[];
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (id: number) => void;
  onAddToCart: (p: Product) => void;
  onOpenDetail: (p: Product) => void;
  onOpenCompare?: () => void;
  onOpenPCBuilder?: () => void;
}

export const ProductSection: React.FC<ProductSectionProps> = ({
  products,
  filteredProducts,
  loading,
  lang,
  selectedCategory,
  drawerFilter,
  searchQuery,
  conditionFilter,
  onConditionChange,
  inStockOnly,
  onInStockOnlyChange,
  sortBy,
  onSortChange,
  onSelectCategory,
  onResetFilters,
  wishlistIds,
  compareIds,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onOpenDetail,
  onOpenCompare,
  onOpenPCBuilder,
}) => {
  const t = TEXT[lang];
  const newlyScrollRef = useRef<HTMLDivElement | null>(null);

  const isFilteredView =
    Boolean(drawerFilter) ||
    selectedCategory !== 'all' ||
    searchQuery.trim().length > 0 ||
    conditionFilter !== 'all' ||
    inStockOnly ||
    sortBy !== 'featured';

  const scrollNewly = (dir: 'prev' | 'next') => {
    const el = newlyScrollRef.current;
    if (!el) return;
    const step = 300;
    const isRtl = lang === 'ar';
    const delta = dir === 'next' ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 animate-pulse p-4"
          />
        ))}
      </div>
    );
  }

  const newlyArrived = [...products].sort((a, b) => b.id - a.id).slice(0, 8);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-12">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'New', 'Used'] as const).map((cond) => (
            <button
              key={cond}
              type="button"
              onClick={() => onConditionChange(cond)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                conditionFilter === cond
                  ? 'bg-[#162A45] text-white'
                  : 'bg-[#F4F7FA] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#EEF6FC] dark:hover:bg-slate-700'
              }`}
            >
              {cond === 'all' ? t.allConditions : cond === 'New' ? t.conditionNew : t.conditionUsed}
            </button>
          ))}

          <label className="inline-flex items-center gap-2 ms-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockOnlyChange(e.target.checked)}
              className="w-4 h-4 accent-[#0099E5] rounded cursor-pointer"
            />
            <span>{t.inStockOnly}</span>
          </label>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {compareIds.length > 0 && onOpenCompare && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF6FC] dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-xs font-bold text-[#162A45] dark:text-sky-300 hover:bg-sky-100 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#0099E5]" />
              <span>{lang === 'ar' ? `مقارنة (${compareIds.length})` : `Compare (${compareIds.length})`}</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
            aria-label={lang === 'ar' ? 'ترتيب المنتجات' : 'Sort products'}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#1CA3EC] cursor-pointer"
          >
            <option value="featured">{t.sortFeatured}</option>
            <option value="price_asc">{t.sortPriceAsc}</option>
            <option value="price_desc">{t.sortPriceDesc}</option>
          </select>

          {isFilteredView && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#1CA3EC] cursor-pointer"
            >
              {t.resetFilters}
            </button>
          )}
        </div>
      </div>

      {isFilteredView ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#162A45] dark:text-white">
              {drawerFilter
                ? lang === 'ar'
                  ? drawerFilter.labelAr
                  : drawerFilter.labelEn
                : selectedCategory === 'all'
                  ? t.allProducts
                  : lang === 'ar'
                    ? CATEGORIES.find((c) => c.id === selectedCategory)?.labelAr
                    : CATEGORIES.find((c) => c.id === selectedCategory)?.labelEn}
              <span className="ms-2 text-sm font-semibold text-slate-500 tabular-nums">
                ({filteredProducts.length})
              </span>
            </h2>
            {(selectedCategory !== 'all' || drawerFilter) && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-sm font-bold text-[#0099E5] dark:text-sky-400 hover:underline cursor-pointer"
              >
                {t.allProducts}
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
              <p className="text-slate-600 dark:text-slate-300 font-semibold">{t.noProductsMatch}</p>
              <button
                type="button"
                onClick={onResetFilters}
                className="px-5 py-2 rounded-xl bg-[#162A45] text-white text-sm font-bold hover:bg-[#0099E5] cursor-pointer"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  lang={lang}
                  inWishlist={wishlistIds.includes(product.id)}
                  inCompare={compareIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onAddToCart={onAddToCart}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-12">
          {/* "NEWLY ARRIVED" Curved Sky-Blue Section (Exact Sigma Inverted-Tab Cutout) */}
          {newlyArrived.length > 0 && (
            <section className="rounded-[28px] bg-gradient-to-b from-[#25AAF0] via-[#1CA3EC] to-[#0099E5] pb-6 shadow-md overflow-hidden">
              <InvertedSectionHeader
                title={t.newlyArrived}
                leftSlot={<div className="w-10 hidden sm:block" />}
                rightSlot={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => scrollNewly('prev')}
                      aria-label={lang === 'ar' ? 'السابق' : 'Previous'}
                      className="w-8 h-8 rounded-full bg-white/30 hover:bg-white/45 text-white flex items-center justify-center cursor-pointer"
                    >
                      {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollNewly('next')}
                      aria-label={lang === 'ar' ? 'التالي' : 'Next'}
                      className="w-8 h-8 rounded-full bg-white/30 hover:bg-white/45 text-white flex items-center justify-center cursor-pointer"
                    >
                      {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  </div>
                }
              />

              <div
                ref={newlyScrollRef}
                className="px-4 sm:px-6 flex gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-1"
              >
                {newlyArrived.map((product) => (
                  <ProductCard
                    key={`new-${product.id}`}
                    product={product}
                    lang={lang}
                    inWishlist={wishlistIds.includes(product.id)}
                    inCompare={compareIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onToggleCompare={onToggleCompare}
                    onAddToCart={onAddToCart}
                    onOpenDetail={onOpenDetail}
                    className="shrink-0 w-[250px] sm:w-[275px]"
                  />
                ))}
              </div>
            </section>
          )}

          {/* BUNDLES / التجميعات Promotional Spotlight Banner */}
          <div className="rounded-3xl overflow-hidden bg-gradient-to-r from-[#091224] via-[#162A45] to-[#0077b6] text-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
            <div className="space-y-2 text-center md:text-start">
              <span className="text-xs font-extrabold uppercase tracking-widest text-[#38bdf8]">
                BUNDLES · التجميعات
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold">
                {lang === 'ar' ? 'تجميعات PC كاملة مصممة خصيصاً لك' : 'Ready-to-Ship & Custom PC Bundles'}
              </h3>
              <p className="text-sm text-sky-100/85 max-w-xl">
                {lang === 'ar'
                  ? 'اختر المعالج وكارت الشاشة والرام والشاشة في دقائق عبر صانع التجميعات أو استعرض التجميعات المختبرة.'
                  : 'Pick your CPU, GPU, Motherboard, RAM & Monitor in minutes with PC Builder or shop tested bundles.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                {onOpenPCBuilder && (
                  <button
                    type="button"
                    onClick={onOpenPCBuilder}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1CA3EC] hover:bg-[#0099E5] text-white font-bold text-sm shadow-sm cursor-pointer"
                  >
                    <Cpu className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'افتح صانع التجميعات' : 'Open PC Builder'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectCategory('desktops')}
                  className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm cursor-pointer"
                >
                  {lang === 'ar' ? 'تصفح التجميعات' : 'View Desktops'}
                </button>
              </div>
            </div>

            <div className="w-full max-w-[260px] aspect-[16/10] rounded-2xl bg-white p-3 flex items-center justify-center shrink-0">
              <img
                src="/src/assets/images/desktop_tower_studio_1796425694716.jpg"
                alt="PC Zone Store Bundles"
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {CATEGORIES.map((cat) => {
            const catProducts = products.filter((p) => p.category === cat.id);
            return (
              <CategoryCarouselRow
                key={cat.id}
                categoryId={cat.id}
                title={lang === 'ar' ? cat.labelAr : cat.labelEn}
                products={catProducts}
                lang={lang}
                wishlistIds={wishlistIds}
                compareIds={compareIds}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onAddToCart={onAddToCart}
                onOpenDetail={onOpenDetail}
                onViewAll={(c) => onSelectCategory(c)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
