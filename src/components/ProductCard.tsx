import React, { useState } from 'react';
import { Check, Gauge, Heart, Layers, Monitor, Pencil, ShoppingCart } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { estimateHardwareBenchmark, getTierLabel } from '../shared/benchmarkLogic.ts';
import { formatEgpPrice, type Product } from '../shared/catalogLogic.ts';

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
  const [justAdded, setJustAdded] = useState(false);

  const title = lang === 'ar' ? product.name_ar : product.name_en;
  const fallbackBench = estimateHardwareBenchmark(product);
  const benchmarkScore =
    product.benchmark_score && product.benchmark_score > 0
      ? product.benchmark_score
      : fallbackBench.benchmark_score;
  const performanceTier = product.performance_tier || fallbackBench.performance_tier;
  const tierLabel = getTierLabel(performanceTier, lang);

  const quickSpecParts: string[] = [];
  if (product.cpu) quickSpecParts.push(product.cpu);
  if (product.ram_gb && product.ram_gb > 0) quickSpecParts.push(`${product.ram_gb}GB RAM`);
  if (product.refresh_hz && product.refresh_hz > 60) quickSpecParts.push(`${product.refresh_hz}Hz`);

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
      className={`group rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 p-4 flex flex-col justify-between ${className}`}
    >
      <div>
        {/* Top Action Icons: Wishlist & Compare */}
        <div className="flex items-center justify-between mb-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={
              inWishlist
                ? `${lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from wishlist'}: ${title}`
                : `${lang === 'ar' ? 'إضافة للمفضلة' : 'Add to wishlist'}: ${title}`
            }
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              inWishlist
                ? 'text-rose-500 bg-rose-50 dark:bg-rose-950/40'
                : 'text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800'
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
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              inCompare
                ? 'text-purple-600 bg-purple-50 dark:bg-purple-950/40'
                : 'text-slate-400 hover:text-purple-600 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>

        {/* Product Studio Image */}
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="w-full aspect-[4/3] rounded-xl bg-white overflow-hidden flex items-center justify-center p-2 mb-3 cursor-pointer"
        >
          {!imgError && product.image_url ? (
            <img
              src={product.image_url}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain group-hover:scale-103 transition-transform duration-200"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 text-slate-400 rounded-xl p-3">
              <Monitor className="w-10 h-10 mb-1 text-purple-400" />
              <span className="text-xs font-semibold text-slate-500 truncate max-w-full">
                {product.brand}
              </span>
            </div>
          )}
        </button>

        {/* Product Title */}
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="text-start w-full cursor-pointer"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-3 min-h-[3.5rem] hover:text-purple-700 dark:hover:text-purple-400 transition-colors">
            {title}
          </h3>
        </button>

        {quickSpecParts.length > 0 && (
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {quickSpecParts.join(' · ')}
          </p>
        )}
      </div>

      <div className="mt-3 space-y-2.5">
        {/* Estimated Benchmark Score Strip */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800 px-2.5 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-bold text-purple-700 dark:text-purple-300">
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'تقييم الأداء التقديري' : 'Est. Benchmark'}</span>
            </span>
            <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
              {benchmarkScore}/100 · <span className="text-purple-700 dark:text-purple-300">{tierLabel}</span>
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-600 to-violet-500"
              style={{ width: `${Math.min(100, Math.max(10, benchmarkScore))}%` }}
            />
          </div>
        </div>

        {/* Stock Pill & EGP Price Row */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${
              product.in_stock
                ? 'border-emerald-500/60 text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40'
                : 'border-rose-500/60 text-rose-700 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/40'
            }`}
          >
            {product.in_stock ? t.inStock : t.outOfStock}
          </span>

          <span
            dir="ltr"
            className="text-base font-extrabold text-slate-900 dark:text-white font-mono-num whitespace-nowrap"
          >
            {formatEgpPrice(product.price_egp)}
          </span>
        </div>

        {/* Compact Condition / Model / Brand Tags */}
        <div className="flex items-center justify-end flex-wrap gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 whitespace-nowrap">
            {product.condition}
          </span>
          {product.model_tag && (
            <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 whitespace-nowrap max-w-[105px] truncate">
              {product.model_tag}
            </span>
          )}
          <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 whitespace-nowrap">
            {product.brand}
          </span>
        </div>

        {/* Full-Width Purple Primary Action Button */}
        <button
          type="button"
          disabled={!product.in_stock}
          onClick={handlePrimaryAction}
          className={`w-full py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            !product.in_stock
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              : justAdded
                ? 'bg-emerald-600 text-white cursor-pointer'
                : 'bg-purple-700 hover:bg-purple-800 text-white shadow-xs cursor-pointer'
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
