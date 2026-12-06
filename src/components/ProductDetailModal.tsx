import React, { useEffect, useState } from 'react';
import { Check, Cpu, Gauge, Heart, Layers, Monitor, ShoppingCart, X } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { estimateHardwareBenchmark, getTierLabel } from '../shared/benchmarkLogic.ts';
import { formatEgpPrice, getProductImages, type Product } from '../shared/catalogLogic.ts';

interface ProductDetailModalProps {
  product: Product | null;
  lang: Lang;
  inWishlist: boolean;
  inCompare: boolean;
  compareCount?: number;
  onClose: () => void;
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (id: number) => void;
  onOpenCompare?: () => void;
  onAddToCart: (product: Product, customization?: string, extraPriceEgp?: number) => void;
}

const RAM_UPGRADES = [
  { id: 'base', labelAr: 'الذاكرة الأساسية (Standard)', labelEn: 'Standard RAM', extra: 0 },
  { id: 'ram16', labelAr: 'ترقية +16GB RAM', labelEn: 'Upgrade +16GB RAM', extra: 2800 },
  { id: 'ram32', labelAr: 'ترقية +32GB RAM', labelEn: 'Upgrade +32GB RAM', extra: 5400 },
];

const SSD_UPGRADES = [
  { id: 'base', labelAr: 'التخزين الأساسي (Standard)', labelEn: 'Standard Storage', extra: 0 },
  { id: 'ssd512', labelAr: 'إضافة 512GB NVMe SSD', labelEn: 'Add 512GB NVMe SSD', extra: 2200 },
  { id: 'ssd1tb', labelAr: 'إضافة 1TB NVMe SSD', labelEn: 'Add 1TB NVMe SSD', extra: 3900 },
];

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  lang,
  inWishlist,
  inCompare,
  compareCount = 0,
  onClose,
  onToggleWishlist,
  onToggleCompare,
  onOpenCompare,
  onAddToCart,
}) => {
  const t = TEXT[lang];
  const [ramId, setRamId] = useState('base');
  const [ssdId, setSsdId] = useState('base');
  const [added, setAdded] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setImgError(false);
    setRamId('base');
    setSsdId('base');
    setAdded(false);
  }, [product?.id, product?.image_url]);

  if (!product) return null;

  const images = getProductImages(product.image_url);
  const activeImageUrl = images[activeImageIdx] || images[0] || '';

  const title = lang === 'ar' ? product.name_ar : product.name_en;
  const specs = lang === 'ar' ? product.specs_ar : product.specs_en;
  const fallbackBench = estimateHardwareBenchmark(product);
  const overallScore =
    product.benchmark_score && product.benchmark_score > 0
      ? product.benchmark_score
      : fallbackBench.benchmark_score;
  const gamingScore =
    product.gaming_score && product.gaming_score > 0
      ? product.gaming_score
      : fallbackBench.gaming_score;
  const productivityScore =
    product.productivity_score && product.productivity_score > 0
      ? product.productivity_score
      : fallbackBench.productivity_score;
  const tierLabel = getTierLabel(product.performance_tier || fallbackBench.performance_tier, lang);

  const specChips = [
    product.cpu ? { label: lang === 'ar' ? 'المعالج' : 'CPU', val: product.cpu } : null,
    product.gpu ? { label: lang === 'ar' ? 'كارت الشاشة' : 'GPU', val: product.gpu } : null,
    product.ram_gb && product.ram_gb > 0
      ? { label: lang === 'ar' ? 'الرامات' : 'RAM', val: `${product.ram_gb} GB` }
      : null,
    product.storage_gb && product.storage_gb > 0
      ? {
          label: lang === 'ar' ? 'التخزين' : 'Storage',
          val:
            product.storage_gb >= 1024
              ? `${(product.storage_gb / 1024).toFixed(product.storage_gb % 1024 === 0 ? 0 : 1)} TB`
              : `${product.storage_gb} GB`,
        }
      : null,
    product.refresh_hz && product.refresh_hz > 0
      ? { label: lang === 'ar' ? 'التردد' : 'Display', val: `${product.refresh_hz} Hz` }
      : null,
  ].filter(Boolean) as Array<{ label: string; val: string }>;

  const selectedRam = RAM_UPGRADES.find((r) => r.id === ramId) || RAM_UPGRADES[0];
  const selectedSsd = SSD_UPGRADES.find((s) => s.id === ssdId) || SSD_UPGRADES[0];
  const extraPrice = product.customizable ? selectedRam.extra + selectedSsd.extra : 0;
  const totalPrice = product.price_egp + extraPrice;

  const handleConfirm = () => {
    if (!product.in_stock) return;
    const parts: string[] = [];
    if (product.customizable && selectedRam.id !== 'base') {
      parts.push(lang === 'ar' ? selectedRam.labelAr : selectedRam.labelEn);
    }
    if (product.customizable && selectedSsd.id !== 'base') {
      parts.push(lang === 'ar' ? selectedSsd.labelAr : selectedSsd.labelEn);
    }
    onAddToCart(product, parts.join(' + '), extraPrice);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
    }, 600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{product.brand}</span>
            <span>·</span>
            <span>{product.condition}</span>
            <span>·</span>
            <span className="font-mono-num">{product.sku}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5 space-y-2.5">
            <div className="rounded-2xl bg-white dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 p-4 aspect-[4/3] flex items-center justify-center overflow-hidden">
              {!imgError && activeImageUrl ? (
                <img
                  src={activeImageUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/60 text-slate-400 rounded-xl p-4">
                  <Monitor className="w-12 h-12 mb-1.5 text-purple-400" />
                  <span className="text-xs font-semibold text-slate-500">{product.brand}</span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImageIdx(idx);
                      setImgError(false);
                    }}
                    aria-label={`${title} (${idx + 1})`}
                    className={`w-14 h-14 rounded-xl border bg-white p-1 shrink-0 overflow-hidden cursor-pointer transition-all ${
                      idx === activeImageIdx
                        ? 'border-purple-600 ring-2 ring-purple-600/25'
                        : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt="" className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-7 space-y-4">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
              {title}
            </h2>

            <div className="flex items-center gap-3 flex-wrap">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
                  product.in_stock
                    ? 'border-emerald-500/60 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-rose-500/60 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                }`}
              >
                {product.in_stock ? t.inStock : t.outOfStock}
              </span>
              <span className="text-2xl font-extrabold text-purple-700 dark:text-purple-400 font-mono-num">
                {formatEgpPrice(totalPrice)}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2.5">
              <Cpu className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
              <span>{specs}</span>
            </div>

            {specChips.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {specChips.map((chip) => (
                  <div
                    key={chip.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 px-3 py-2"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase">{chip.label}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {chip.val}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Estimated Hardware Benchmark Section */}
            <div className="rounded-2xl border border-purple-200 dark:border-purple-900/60 bg-purple-50/50 dark:bg-purple-950/20 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-purple-800 dark:text-purple-300">
                  <Gauge className="w-4 h-4" />
                  <span>
                    {lang === 'ar' ? 'تقييم الأداء التقديري (Benchmark)' : 'Estimated Performance Benchmark'}
                  </span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-700 text-white text-[11px] font-bold">
                  {tierLabel} · {overallScore}/100
                </span>
              </div>

              <div className="space-y-2 text-xs">
                {[
                  {
                    label: lang === 'ar' ? 'المؤشر العام' : 'Overall Score',
                    score: overallScore,
                    color: 'from-purple-600 to-violet-500',
                  },
                  {
                    label: lang === 'ar' ? 'الألعاب والجرافيكس' : 'Gaming & Graphics',
                    score: gamingScore,
                    color: 'from-fuchsia-600 to-purple-500',
                  },
                  {
                    label: lang === 'ar' ? 'الإنتاجية والعمل' : 'Productivity & Work',
                    score: productivityScore,
                    color: 'from-emerald-500 to-teal-500',
                  },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      <span>{bar.label}</span>
                      <span className="font-mono-num">{bar.score} / 100</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${bar.color}`}
                        style={{ width: `${Math.min(100, Math.max(10, bar.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'درجات تقديرية محسوبة من مواصفات الهاردوير الفعلية لمساعدتك في المقارنة.'
                  : 'Estimated performance score based on hardware specifications for comparison.'}
              </p>
            </div>

            {product.customizable && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'تخصيص الرامات (RAM)' : 'RAM Upgrade'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {RAM_UPGRADES.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRamId(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          ramId === opt.id
                            ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div>{lang === 'ar' ? opt.labelAr : opt.labelEn}</div>
                        {opt.extra > 0 && (
                          <div className="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                            +{formatEgpPrice(opt.extra)}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'تخصيص الهارد (SSD)' : 'Storage Upgrade'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {SSD_UPGRADES.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSsdId(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          ssdId === opt.id
                            ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div>{lang === 'ar' ? opt.labelAr : opt.labelEn}</div>
                        {opt.extra > 0 && (
                          <div className="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                            +{formatEgpPrice(opt.extra)}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!product.in_stock}
                  onClick={handleConfirm}
                  className={`flex-1 py-3 px-5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                    !product.in_stock
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                      : added
                        ? 'bg-emerald-600 text-white cursor-pointer'
                        : 'bg-purple-700 hover:bg-purple-800 text-white cursor-pointer'
                  }`}
                >
                  {added ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'تمت الإضافة للسلة' : 'Added to Cart'}</span>
                    </>
                  ) : !product.in_stock ? (
                    <span>{t.outOfStock}</span>
                  ) : (
                    <>
                      <ShoppingCart className="w-4 h-4" />
                      <span>{t.addToCart}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={t.wishlist}
                  className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                    inWishlist
                      ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-300'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${inWishlist ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onToggleCompare(product.id)}
                  aria-pressed={inCompare}
                  className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    inCompare
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-purple-400 hover:text-purple-700 dark:hover:text-purple-300'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>
                    {inCompare
                      ? lang === 'ar'
                        ? 'تمت الإضافة للمقارنة ✓'
                        : 'In Compare ✓'
                      : lang === 'ar'
                        ? 'قارن'
                        : 'Compare'}
                  </span>
                </button>

                {compareCount > 0 && onOpenCompare && (
                  <button
                    type="button"
                    onClick={onOpenCompare}
                    className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-purple-100 dark:hover:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'ar'
                      ? `عرض المقارنة (${compareCount})`
                      : `View Compare (${compareCount})`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
