import React, { useEffect, useState } from 'react';
import { Check, Cpu, Gauge, Heart, Layers, Monitor, Pencil, ShoppingCart } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { estimateHardwareBenchmark, getTierLabel } from '../shared/benchmarkLogic.ts';
import { formatEgpPrice, getPrimaryProductImage, type Product } from '../shared/catalogLogic.ts';

interface ProductCardProps {
  product: Product;
  lang: Lang;
  inWishlist: boolean;
  inCompare: boolean;
  onToggleWishlist: (productId: number) => void;
  onToggleCompare: (productId: number) => void;
  onAddToCart: (product: Product) => void;
  onOpenDetail: (product: Product) => void;
  className?: string;
}

const BRAND_LOGO_MAP: Record<string, string> = {
  lenovo: '/brands/lenovo.png',
  dell: '/brands/dell.png',
  hp: '/brands/hp.png',
  asus: '/brands/asus.png',
  msi: '/brands/msi.png',
  'western digital': '/brands/wd.png',
  wd: '/brands/wd.png',
  lexar: '/brands/lexar.png',
  logitech: '/brands/logitech.jpeg',
};

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  lang,
  inWishlist,
  inCompare,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onOpenDetail,
  className = '',
}) => {
  const t = TEXT[lang];
  const [imgError, setImgError] = useState(false);
  const [brandLogoError, setBrandLogoError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const primaryImage = getPrimaryProductImage(product.image_url);
  const brandLogoSrc = BRAND_LOGO_MAP[product.brand.trim().toLowerCase()];

  useEffect(() => {
    setImgError(false);
  }, [primaryImage]);

  useEffect(() => {
    setBrandLogoError(false);
  }, [brandLogoSrc]);

  const title = lang === 'ar' ? product.name_ar : product.name_en;
  const fallbackBench = estimateHardwareBenchmark(product);
  const benchmarkScore =
    product.benchmark_score && product.benchmark_score > 0
      ? product.benchmark_score
      : fallbackBench.benchmark_score;
  const performanceTier = product.performance_tier || fallbackBench.performance_tier;
  const tierLabel = getTierLabel(performanceTier, lang);

  const hasDiscount = Boolean(product.old_price_egp && product.old_price_egp > product.price_egp);
  const discountPct = hasDiscount
    ? Math.round(((product.old_price_egp! - product.price_egp) / product.old_price_egp!) * 100)
    : 0;

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!product.in_stock) return;
    if (product.customizable) {
      onOpenDetail(product);
      return;
    }
    onAddToCart(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      className={`group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-4 flex flex-col justify-between ${className}`}
    >
      <div>
        {/* Top Row: Discount Pill Badge (-20%) or Stock Indicator */}
        <div className="flex items-center justify-between gap-2 mb-2 min-h-[24px]">
          {hasDiscount ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F59E0B] text-white text-[11px] font-extrabold shadow-2xs">
              -{discountPct}%
            </span>
          ) : (
            <span
              className={`text-[11px] font-bold whitespace-nowrap ${
                product.in_stock
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {product.in_stock ? t.inStock : t.outOfStock}
            </span>
          )}

          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            {product.condition}
          </span>
        </div>

        {/* Product Title (2 lines max, navigates to /product/:id) */}
        <a
          href={`/product/${product.id}`}
          onClick={(e) => {
            e.preventDefault();
            onOpenDetail(product);
          }}
          className="block text-start w-full cursor-pointer"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 min-h-[2.5rem] hover:text-[#0099E5] dark:hover:text-[#38bdf8] transition-colors">
            {title}
          </h3>
        </a>

        {/* Bold Blue Price + Strikethrough Old Price */}
        <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
          <span dir="ltr" className="text-base font-extrabold text-[#0099E5] dark:text-[#38bdf8] font-mono-num">
            {formatEgpPrice(product.price_egp)}
          </span>
          {hasDiscount && (
            <span dir="ltr" className="text-xs text-rose-500 line-through font-mono-num">
              {formatEgpPrice(product.old_price_egp!)}
            </span>
          )}
        </div>

        {/* Brand Badge / Logo Below Price (Matches Screenshot 6) */}
        <div className="mt-2 flex items-center gap-2 min-h-[26px]">
          {brandLogoSrc && !brandLogoError ? (
            <div className="h-6 px-1.5 rounded bg-white border border-slate-100 flex items-center justify-center">
              <img
                src={brandLogoSrc}
                alt={product.brand}
                onError={() => setBrandLogoError(true)}
                className="h-4 w-auto max-w-[54px] object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : (
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br from-[#1CA3EC] to-[#162A45] text-white shrink-0">
              <Cpu className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="text-[11px] font-bold text-[#162A45] dark:text-slate-300 truncate">
            {product.brand}
          </span>
        </div>

        {/* Centered Product Studio Image with Floating Wishlist & Compare Icons */}
        <div className="relative mt-2.5">
          <a
            href={`/product/${product.id}`}
            onClick={(e) => {
              e.preventDefault();
              onOpenDetail(product);
            }}
            className="w-full aspect-[4/3] rounded-xl bg-white overflow-hidden flex items-center justify-center p-2 cursor-pointer"
          >
            {!imgError && primaryImage ? (
              <img
                src={primaryImage}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-contain group-hover:scale-103 transition-transform duration-200"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/50 text-slate-400 rounded-xl p-3">
                <Monitor className="w-10 h-10 mb-1 text-[#1CA3EC]" />
                <span className="text-xs font-semibold text-slate-500 truncate max-w-full">
                  {product.brand}
                </span>
              </div>
            )}
          </a>

          <div className="absolute top-1.5 end-1.5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={
                inWishlist
                  ? `${lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from wishlist'}: ${title}`
                  : `${lang === 'ar' ? 'إضافة للمفضلة' : 'Add to wishlist'}: ${title}`
              }
              className={`w-8 h-8 rounded-full border shadow-xs flex items-center justify-center transition-colors cursor-pointer bg-white/95 dark:bg-slate-800/95 ${
                inWishlist
                  ? 'text-rose-500 border-rose-200 dark:border-rose-800'
                  : 'text-[#0099E5] border-slate-200 dark:border-slate-700 hover:text-rose-500'
              }`}
            >
              <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              aria-label={
                inCompare
                  ? `${lang === 'ar' ? 'إزالة من المقارنة' : 'Remove from compare'}: ${title}`
                  : `${lang === 'ar' ? 'إضافة للمقارنة' : 'Compare'}: ${title}`
              }
              className={`w-8 h-8 rounded-full border shadow-xs flex items-center justify-center transition-colors cursor-pointer bg-white/95 dark:bg-slate-800/95 ${
                inCompare
                  ? 'text-white bg-[#0099E5] border-[#0099E5]'
                  : 'text-slate-500 border-slate-200 dark:border-slate-700 hover:text-[#0099E5]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {/* Compact Hardware Benchmark Metadata Line */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
          <span className="inline-flex items-center gap-1 font-semibold text-[#162A45] dark:text-sky-300">
            <Gauge className="w-3.5 h-3.5 text-[#1CA3EC] shrink-0" />
            <span>{tierLabel}</span>
          </span>
          <span className="font-mono-num font-bold text-slate-700 dark:text-slate-300">
            {benchmarkScore}/100
          </span>
        </div>

        {/* Full-Width Soft Light-Blue Rounded "Add to Cart" Button (Matches Screenshot 6) */}
        <button
          type="button"
          disabled={!product.in_stock}
          onClick={handlePrimaryAction}
          className={`w-full py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            !product.in_stock
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              : justAdded
                ? 'bg-emerald-600 text-white cursor-pointer'
                : 'bg-[#EEF6FC] hover:bg-[#1CA3EC] text-[#162A45] hover:text-white dark:bg-slate-800 dark:text-[#38bdf8] dark:hover:bg-[#1CA3EC] dark:hover:text-white cursor-pointer'
          }`}
        >
          {!product.in_stock ? (
            <span>{t.outOfStock}</span>
          ) : justAdded ? (
            <>
              <Check className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تمت الإضافة' : 'Added'}</span>
            </>
          ) : product.customizable ? (
            <>
              <Pencil className="w-4 h-4" />
              <span>{t.customize}</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" />
              <span>{t.addToCart}</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
};
