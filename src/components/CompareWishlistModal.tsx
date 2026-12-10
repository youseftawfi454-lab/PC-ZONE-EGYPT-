import React, { useState } from 'react';
import { Gauge, Monitor, ShoppingCart, Trash2, X } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { estimateHardwareBenchmark, getTierLabel } from '../shared/benchmarkLogic.ts';
import { formatEgpPrice, getPrimaryProductImage, type Product } from '../shared/catalogLogic.ts';
import { stripHtmlTags } from '../shared/richText.ts';

const SafeThumb: React.FC<{ src?: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = 'w-20 h-16',
}) => {
  const [failed, setFailed] = useState(false);
  const resolved = getPrimaryProductImage(src);
  if (!resolved || failed) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-xl text-sky-400 shrink-0`}
      >
        <Monitor className="w-6 h-6" />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain bg-white rounded-xl p-1 shrink-0`}
    />
  );
};

interface CompareWishlistModalProps {
  mode: 'wishlist' | 'compare' | null;
  lang: Lang;
  items: Product[];
  onClose: () => void;
  onRemove: (productId: number) => void;
  onAddToCart: (product: Product) => void;
}

export const CompareWishlistModal: React.FC<CompareWishlistModalProps> = ({
  mode,
  lang,
  items,
  onClose,
  onRemove,
  onAddToCart,
}) => {
  if (!mode) return null;
  const t = TEXT[lang];
  const title = mode === 'wishlist' ? t.wishlist : t.compare;

  const getBench = (p: Product) => {
    const est = estimateHardwareBenchmark(p);
    return {
      cpu: p.cpu || est.cpu || '—',
      gpu: p.gpu || est.gpu || '—',
      ram_gb: p.ram_gb && p.ram_gb > 0 ? p.ram_gb : est.ram_gb,
      storage_gb: p.storage_gb && p.storage_gb > 0 ? p.storage_gb : est.storage_gb,
      refresh_hz: p.refresh_hz && p.refresh_hz > 0 ? p.refresh_hz : est.refresh_hz,
      benchmark_score:
        p.benchmark_score && p.benchmark_score > 0 ? p.benchmark_score : est.benchmark_score,
      gaming_score: p.gaming_score && p.gaming_score > 0 ? p.gaming_score : est.gaming_score,
      productivity_score:
        p.productivity_score && p.productivity_score > 0
          ? p.productivity_score
          : est.productivity_score,
      performance_tier: p.performance_tier || est.performance_tier,
    };
  };

  const benchMap = new Map(items.map((p) => [p.id, getBench(p)]));
  const maxOverall = Math.max(0, ...items.map((p) => benchMap.get(p.id)?.benchmark_score ?? 0));
  const maxGaming = Math.max(0, ...items.map((p) => benchMap.get(p.id)?.gaming_score ?? 0));
  const maxProductivity = Math.max(
    0,
    ...items.map((p) => benchMap.get(p.id)?.productivity_score ?? 0)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {title} ({items.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <p className="py-10 text-center text-slate-500 dark:text-slate-400 font-medium">
            {mode === 'wishlist'
              ? lang === 'ar'
                ? 'لا توجد منتجات في المفضلة بعد.'
                : 'Your wishlist is empty.'
              : lang === 'ar'
                ? 'اختر منتجين أو أكثر للمقارنة.'
                : 'Select products using the compare icon to compare specs.'}
          </p>
        ) : mode === 'wishlist' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {items.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-4 p-3 rounded-2xl border border-slate-200 dark:border-slate-800"
              >
                <SafeThumb
                  src={p.image_url}
                  alt={lang === 'ar' ? p.name_ar : p.name_en}
                  className="w-20 h-16"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {lang === 'ar' ? p.name_ar : p.name_en}
                  </h3>
                  <div className="text-sm font-extrabold text-sky-700 dark:text-sky-400 font-mono-num mt-1">
                    {formatEgpPrice(p.price_egp)}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      disabled={!p.in_stock}
                      onClick={() => onAddToCart(p)}
                      className="px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs font-bold disabled:bg-slate-300 cursor-pointer"
                    >
                      {p.in_stock ? t.addToCart : t.outOfStock}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(p.id)}
                      aria-label={lang === 'ar' ? 'إزالة' : 'Remove'}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 px-3.5 py-2.5 text-xs font-medium text-sky-900 dark:text-sky-200 flex items-center gap-2">
              <Gauge className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                {lang === 'ar'
                  ? 'درجات الأداء أدناه تقديرية ومحسوبة من مواصفات الهاردوير لمقارنة الأجهزة جنباً إلى جنب.'
                  : 'Benchmark ratings below are estimated performance scores based on hardware specifications.'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 px-3 text-slate-500 font-semibold">
                      {lang === 'ar' ? 'المواصفات' : 'Attribute'}
                    </th>
                    {items.map((p) => (
                      <th key={p.id} className="py-3 px-3 min-w-[200px] text-start">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <SafeThumb
                              src={p.image_url}
                              alt={lang === 'ar' ? p.name_ar : p.name_en}
                              className="w-12 h-10 border border-slate-100"
                            />
                            <span className="font-bold text-slate-900 dark:text-white line-clamp-2">
                              {lang === 'ar' ? p.name_ar : p.name_en}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemove(p.id)}
                            aria-label={lang === 'ar' ? 'إزالة' : 'Remove'}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'السعر' : 'Price'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-extrabold text-sky-700 font-mono-num">
                        {formatEgpPrice(p.price_egp)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'تقييم البنشمارك التقديري' : 'Est. Benchmark Score'}
                    </td>
                    {items.map((p) => {
                      const b = benchMap.get(p.id)!;
                      const isBest = items.length > 1 && b.benchmark_score === maxOverall;
                      return (
                        <td key={p.id} className="py-3 px-3">
                          <div className="flex items-center gap-2 font-mono-num font-extrabold">
                            <span className={isBest ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                              {b.benchmark_score}/100
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                              {getTierLabel(b.performance_tier, lang)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 mt-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isBest ? 'bg-emerald-500' : 'bg-sky-600'}`}
                              style={{ width: `${b.benchmark_score}%` }}
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'أداء الألعاب (تقديري)' : 'Est. Gaming Score'}
                    </td>
                    {items.map((p) => {
                      const b = benchMap.get(p.id)!;
                      const isBest = items.length > 1 && b.gaming_score === maxGaming;
                      return (
                        <td
                          key={p.id}
                          className={`py-3 px-3 font-mono-num font-bold ${
                            isBest ? 'text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          {b.gaming_score}/100
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'أداء الإنتاجية (تقديري)' : 'Est. Productivity Score'}
                    </td>
                    {items.map((p) => {
                      const b = benchMap.get(p.id)!;
                      const isBest = items.length > 1 && b.productivity_score === maxProductivity;
                      return (
                        <td
                          key={p.id}
                          className={`py-3 px-3 font-mono-num font-bold ${
                            isBest ? 'text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          {b.productivity_score}/100
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'المعالج (CPU)' : 'CPU'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs font-semibold">
                        {benchMap.get(p.id)!.cpu}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'كارت الشاشة (GPU)' : 'GPU'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs font-semibold">
                        {benchMap.get(p.id)!.gpu}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'الرامات / التخزين' : 'RAM / Storage'}
                    </td>
                    {items.map((p) => {
                      const b = benchMap.get(p.id)!;
                      const ramText = b.ram_gb > 0 ? `${b.ram_gb}GB RAM` : '—';
                      const storText =
                        b.storage_gb >= 1024
                          ? `${Math.round(b.storage_gb / 1024)}TB`
                          : b.storage_gb > 0
                            ? `${b.storage_gb}GB`
                            : '—';
                      return (
                        <td key={p.id} className="py-3 px-3 text-xs font-mono-num">
                          {ramText} · {storText}
                          {b.refresh_hz > 0 ? ` · ${b.refresh_hz}Hz` : ''}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'العلامة / الحالة' : 'Brand / Condition'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs">
                        {p.brand} · {p.condition}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'التوفر' : 'Availability'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        <span className={p.in_stock ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                          {p.in_stock ? t.inStock : t.outOfStock}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {lang === 'ar' ? 'المواصفات التقنية' : 'Key Specs'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs leading-relaxed whitespace-pre-line">
                        {stripHtmlTags(lang === 'ar' ? p.specs_ar : p.specs_en)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3" />
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        <button
                          type="button"
                          disabled={!p.in_stock}
                          onClick={() => onAddToCart(p)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold disabled:bg-slate-300 cursor-pointer"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>{t.addToCart}</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
