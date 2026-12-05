import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Pause, Play } from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import type { DrawerFilterSelection, Product, ProductCategory } from '../shared/catalogLogic.ts';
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
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => onViewAll(categoryId)}
          className="text-sm font-bold text-purple-700 dark:text-purple-400 hover:underline whitespace-nowrap cursor-pointer"
        >
          {t.viewAll}
        </button>
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-2"
        >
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

        {products.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => scrollByAmount('prev')}
              aria-label={lang === 'ar' ? 'السابق' : 'Previous'}
              className="hidden sm:flex absolute top-1/2 -translate-y-1/2 start-1 z-10 w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md items-center justify-center text-purple-700 dark:text-purple-300 hover:scale-105 transition-transform cursor-pointer"
            >
              {lang === 'ar' ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount('next')}
              aria-label={lang === 'ar' ? 'التالي' : 'Next'}
              className="hidden sm:flex absolute top-1/2 -translate-y-1/2 end-1 z-10 w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md items-center justify-center text-purple-700 dark:text-purple-300 hover:scale-105 transition-transform cursor-pointer"
            >
              {lang === 'ar' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </>
        )}
      </div>

      {/* Pause / Play Carousel Button (Matches Screenshot 2 & 4) */}
      <div>
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-white dark:bg-slate-900 text-xs font-semibold text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-colors cursor-pointer"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{paused ? t.resumeCarousel : t.pauseCarousel}</span>
        </button>
      </div>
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
}) => {
  const t = TEXT[lang];
  const isFilteredView =
    Boolean(drawerFilter) ||
    selectedCategory !== 'all' ||
    searchQuery.trim().length > 0 ||
    conditionFilter !== 'all' ||
    inStockOnly ||
    sortBy !== 'featured';

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 animate-pulse p-4"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-12">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'New', 'Used'] as const).map((cond) => (
            <button
              key={cond}
              type="button"
              onClick={() => onConditionChange(cond)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                conditionFilter === cond
                  ? 'bg-purple-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cond === 'all'
                ? t.allConditions
                : cond === 'New'
                  ? t.conditionNew
                  : t.conditionUsed}
            </button>
          ))}

          <label className="inline-flex items-center gap-2 ms-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockOnlyChange(e.target.checked)}
              className="w-4 h-4 accent-purple-700 rounded cursor-pointer"
            />
            <span>{t.inStockOnly}</span>
          </label>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {compareIds.length > 0 && onOpenCompare && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-xs font-bold text-purple-700 dark:text-purple-300 hover:bg-purple-100 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar'
                  ? `مقارنة (${compareIds.length})`
                  : `Compare (${compareIds.length})`}
              </span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
            aria-label={lang === 'ar' ? 'ترتيب المنتجات' : 'Sort products'}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-purple-600 cursor-pointer"
          >
            <option value="featured">{t.sortFeatured}</option>
            <option value="price_asc">{t.sortPriceAsc}</option>
            <option value="price_desc">{t.sortPriceDesc}</option>
          </select>

          {isFilteredView && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-purple-500 cursor-pointer"
            >
              {t.resetFilters}
            </button>
          )}
        </div>
      </div>

      {/* Either Filtered Grid OR Sectioned Carousels */}
      {isFilteredView ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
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
                className="text-sm font-bold text-purple-700 dark:text-purple-400 hover:underline cursor-pointer"
              >
                {t.allProducts}
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
              <p className="text-slate-600 dark:text-slate-300 font-semibold">
                {t.noProductsMatch}
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="px-5 py-2 rounded-xl bg-purple-700 text-white text-sm font-bold hover:bg-purple-800 cursor-pointer"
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
