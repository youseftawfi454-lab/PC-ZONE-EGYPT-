import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cpu,
  Gauge,
  Heart,
  Layers,
  MessageSquarePlus,
  Minus,
  Monitor,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import { apiFetch, type ApiUser } from '../lib/api.ts';
import { estimateHardwareBenchmark, getTierLabel } from '../shared/benchmarkLogic.ts';
import {
  formatEgpPrice,
  getPrimaryProductImage,
  getProductImages,
  type Product,
  type ProductCategory,
} from '../shared/catalogLogic.ts';
import {
  deriveProductSpecRows,
  type ProductReviewRecord,
  type ProductSpecRow,
} from '../shared/specSheet.ts';
import { ProductCard } from './ProductCard.tsx';
import { RichContentView } from './RichContentView.tsx';

interface ProductDetailPageProps {
  product: Product | null;
  allProducts: Product[];
  loading: boolean;
  lang: Lang;
  user?: ApiUser | null;
  wishlistIds: number[];
  compareIds: number[];
  onBackToStore: () => void;
  onSelectCategory: (cat: ProductCategory) => void;
  onOpenDetail: (product: Product) => void;
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (id: number) => void;
  onOpenCompare?: () => void;
  onAddToCart: (
    product: Product,
    customization?: string,
    extraPriceEgp?: number,
    quantity?: number
  ) => void;
}

type DetailTab = 'specs' | 'reviews' | 'compare';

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

function formatStorageDisplay(gb?: number): string {
  if (!gb || gb <= 0) return '—';
  return gb >= 1024 ? `${(gb / 1024).toFixed(gb % 1024 === 0 ? 0 : 1)} TB` : `${gb} GB`;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  loading,
  lang,
  user,
  wishlistIds,
  compareIds,
  onBackToStore,
  onSelectCategory,
  onOpenDetail,
  onToggleWishlist,
  onToggleCompare,
  onOpenCompare,
  onAddToCart,
}) => {
  const t = TEXT[lang];
  const [ramId, setRamId] = useState('base');
  const [ssdId, setSsdId] = useState('base');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  // Tabbed Specifications / Reviews / Comparison state
  const [activeTab, setActiveTab] = useState<DetailTab>('specs');

  // Reviews State
  const [reviews, setReviews] = useState<ProductReviewRecord[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewerName, setReviewerName] = useState(user?.name || '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Comparison peer IDs (same category)
  const [selectedCompareIds, setSelectedCompareIds] = useState<number[]>([]);

  useEffect(() => {
    setActiveImageIdx(0);
    setImgError(false);
    setRamId('base');
    setSsdId('base');
    setQuantity(1);
    setAdded(false);
    setActiveTab('specs');
    setReviewFeedback(null);
  }, [product?.id, product?.image_url]);

  useEffect(() => {
    if (user?.name && !reviewerName) {
      setReviewerName(user.name);
    }
  }, [user?.name, reviewerName]);

  const loadReviews = useCallback(async (productId: number) => {
    setReviewsLoading(true);
    try {
      const data = await apiFetch<{
        reviews: ProductReviewRecord[];
        averageRating: number;
        reviewCount: number;
      }>(`/api/products/${productId}/reviews`);
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setAverageRating(Number(data.averageRating || 0));
      setReviewCount(Number(data.reviewCount || 0));
    } catch {
      setReviews([]);
      setAverageRating(0);
      setReviewCount(0);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (product?.id) {
      void loadReviews(product.id);
    }
  }, [product?.id, loadReviews]);

  const sameCategoryPeers = useMemo(() => {
    if (!product) return [];
    return allProducts.filter((p) => p.category === product.category && p.id !== product.id);
  }, [allProducts, product]);

  useEffect(() => {
    if (!product) {
      setSelectedCompareIds([]);
      return;
    }
    setSelectedCompareIds(sameCategoryPeers.slice(0, 2).map((p) => p.id));
  }, [product?.id, sameCategoryPeers]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return sameCategoryPeers.slice(0, 4);
  }, [sameCategoryPeers, product]);

  const specRows: ProductSpecRow[] = useMemo(() => {
    if (!product) return [];
    return deriveProductSpecRows(product);
  }, [product]);

  const comparedProducts = useMemo(() => {
    if (!product) return [];
    const peers = sameCategoryPeers.filter((p) => selectedCompareIds.includes(p.id));
    return [product, ...peers];
  }, [product, sameCategoryPeers, selectedCompareIds]);

  const mergedComparisonRows = useMemo(() => {
    if (comparedProducts.length === 0) return [];

    // 1. Collect all structured spec_rows labels across compared products in insertion order
    const orderedKeys: Array<{ key: string; labelAr: string; labelEn: string }> = [];
    const perProductMaps = comparedProducts.map((p) => {
      const rows = deriveProductSpecRows(p);
      const map = new Map<string, { ar: string; en: string }>();
      for (const r of rows) {
        const key = (r.label_en || r.label_ar).trim().toLowerCase();
        if (!key) continue;
        if (!orderedKeys.some((entry) => entry.key === key)) {
          orderedKeys.push({
            key,
            labelAr: r.label_ar || r.label_en,
            labelEn: r.label_en || r.label_ar,
          });
        }
        map.set(key, {
          ar: r.value_ar || r.value_en,
          en: r.value_en || r.value_ar,
        });
      }
      return map;
    });

    return orderedKeys.map((entry) => ({
      key: entry.key,
      labelAr: entry.labelAr,
      labelEn: entry.labelEn,
      values: perProductMaps.map((map) => map.get(entry.key) || null),
    }));
  }, [comparedProducts]);

  if (loading && !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 animate-pulse grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 h-80 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
          <div className="lg:col-span-7 space-y-4">
            <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-xl w-3/4" />
            <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded-xl w-1/3" />
            <div className="h-24 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 space-y-4 shadow-sm">
          <Monitor className="w-12 h-12 mx-auto text-[#1d8cd8]" />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'المنتج غير موجود' : 'Product Not Found'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === 'ar'
              ? 'ربما تم حذف هذا المنتج أو تغيّر رابطه.'
              : 'This product may have been removed or is no longer available.'}
          </p>
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#1d8cd8] text-white text-sm font-bold cursor-pointer"
          >
            {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</span>
          </button>
        </div>
      </div>
    );
  }

  const images = getProductImages(product.image_url);
  const activeImageUrl = images[activeImageIdx] || images[0] || '';
  const title = lang === 'ar' ? product.name_ar : product.name_en;
  const specs = lang === 'ar' ? product.specs_ar : product.specs_en;
  const categoryMeta = CATEGORIES.find((c) => c.id === product.category);
  const inWishlist = wishlistIds.includes(product.id);
  const inCompare = compareIds.includes(product.id);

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
          val: formatStorageDisplay(product.storage_gb),
        }
      : null,
    product.refresh_hz && product.refresh_hz > 0
      ? { label: lang === 'ar' ? 'معدل التحديث' : 'Refresh Rate', val: `${product.refresh_hz} Hz` }
      : null,
    { label: lang === 'ar' ? 'العلامة التجارية' : 'Brand', val: product.brand },
    { label: lang === 'ar' ? 'الحالة' : 'Condition', val: product.condition },
    { label: 'SKU', val: product.sku },
  ].filter(Boolean) as Array<{ label: string; val: string }>;

  const selectedRam = RAM_UPGRADES.find((r) => r.id === ramId) || RAM_UPGRADES[0];
  const selectedSsd = SSD_UPGRADES.find((s) => s.id === ssdId) || SSD_UPGRADES[0];
  const extraPrice = product.customizable ? selectedRam.extra + selectedSsd.extra : 0;
  const unitPrice = product.price_egp + extraPrice;
  const totalPrice = unitPrice * quantity;

  const hasDiscount = Boolean(product.old_price_egp && product.old_price_egp > product.price_egp);

  const handleAdd = () => {
    if (!product.in_stock) return;
    const parts: string[] = [];
    if (product.customizable && selectedRam.id !== 'base') {
      parts.push(lang === 'ar' ? selectedRam.labelAr : selectedRam.labelEn);
    }
    if (product.customizable && selectedSsd.id !== 'base') {
      parts.push(lang === 'ar' ? selectedSsd.labelAr : selectedSsd.labelEn);
    }
    onAddToCart(product, parts.join(' + '), extraPrice, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewFeedback(null);
    const trimmedName = reviewerName.trim();
    const trimmedComment = reviewComment.trim();
    if (trimmedName.length < 2 || trimmedComment.length < 2) {
      setReviewFeedback({
        type: 'err',
        text:
          lang === 'ar'
            ? 'يرجى كتابة الاسم والتعليق (حرفان على الأقل).'
            : 'Please enter your name and comment (at least 2 characters).',
      });
      return;
    }

    setReviewSubmitting(true);
    try {
      await apiFetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          reviewerName: trimmedName,
          rating: reviewRating,
          comment: trimmedComment,
        }),
      });
      setReviewComment('');
      setReviewRating(5);
      setReviewFeedback({
        type: 'ok',
        text: lang === 'ar' ? 'تم نشر تقييمك بنجاح.' : 'Your review has been published.',
      });
      await loadReviews(product.id);
    } catch (err: any) {
      setReviewFeedback({
        type: 'err',
        text:
          err?.message ||
          (lang === 'ar' ? 'تعذر حفظ التقييم حالياً.' : 'Failed to submit review.'),
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const toggleComparePeer = (peerId: number) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(peerId)) {
        return prev.filter((id) => id !== peerId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), peerId];
      }
      return [...prev, peerId];
    });
  };

  const tabItems: Array<{ id: DetailTab; labelAr: string; labelEn: string; count?: number }> = [
    { id: 'specs', labelAr: 'المواصفات', labelEn: 'Specifications' },
    { id: 'reviews', labelAr: 'التقييمات', labelEn: 'Reviews', count: reviewCount },
    { id: 'compare', labelAr: 'المقارنة', labelEn: 'Comparison' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-8">
      {/* Breadcrumb & Back to Store */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center justify-between flex-wrap gap-3 text-xs sm:text-sm"
      >
        <div className="flex items-center flex-wrap gap-1.5 text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={onBackToStore}
            className="font-bold text-[#1565a8] dark:text-sky-400 hover:underline cursor-pointer"
          >
            PC Zone Store
          </button>
          <span>/</span>
          {categoryMeta && (
            <>
              <button
                type="button"
                onClick={() => onSelectCategory(categoryMeta.id)}
                className="font-semibold hover:text-[#1d8cd8] cursor-pointer"
              >
                {lang === 'ar' ? categoryMeta.labelAr : categoryMeta.labelEn}
              </button>
              <span>/</span>
            </>
          )}
          <span className="font-bold text-slate-800 dark:text-slate-200 line-clamp-1 max-w-[260px] sm:max-w-md">
            {title}
          </span>
        </div>

        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#1d8cd8] cursor-pointer"
        >
          {lang === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
          <span>{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</span>
        </button>
      </nav>

      {/* Main Product Showcase Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Multi-Image Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-2xl bg-white border border-slate-100 dark:border-slate-800 p-4 aspect-[4/3] flex items-center justify-center overflow-hidden">
            {!imgError && activeImageUrl ? (
              <img
                src={activeImageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/60 text-slate-400 rounded-xl p-6">
                <Monitor className="w-16 h-16 mb-2 text-[#1d8cd8]" />
                <span className="text-sm font-bold text-slate-500">{product.brand}</span>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {images.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(idx);
                    setImgError(false);
                  }}
                  aria-label={`${title} (${idx + 1})`}
                  className={`w-16 h-16 rounded-xl border bg-white p-1.5 shrink-0 overflow-hidden cursor-pointer transition-all ${
                    idx === activeImageIdx
                      ? 'border-[#1d8cd8] ring-2 ring-sky-400/30'
                      : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={src} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}

          {/* Store Trust Mini Cards */}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 p-3 flex items-center gap-2.5">
              <Truck className="w-5 h-5 text-[#1d8cd8] shrink-0" />
              <div className="text-[11px]">
                <div className="font-extrabold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'شحن سريع في مصر' : 'Fast Egypt Shipping'}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {lang === 'ar' ? 'توصيل لجميع المحافظات' : 'All governorates'}
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 p-3 flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="text-[11px]">
                <div className="font-extrabold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'ضمان معتمد' : 'Tested & Warranted'}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {lang === 'ar' ? 'فحص شامل قبل الشحن' : '100% quality checked'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Title, Pricing, Specs, Upgrades, Actions */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-xs font-bold text-[#1565a8] dark:text-sky-300">
                {product.brand}
              </span>
              <span
                className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold border ${
                  product.in_stock
                    ? 'border-emerald-500/60 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-rose-500/60 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                }`}
              >
                {product.in_stock ? t.inStock : t.outOfStock}
              </span>
              <span className="text-xs font-mono-num text-slate-400">{product.sku}</span>
              {reviewCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-mono-num">{averageRating.toFixed(1)}</span>
                  <span className="text-slate-400">({reviewCount})</span>
                </button>
              )}
            </div>

            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-snug">
              {title}
            </h1>

            <div className="flex items-baseline gap-3 flex-wrap pt-1">
              <span
                dir="ltr"
                className="text-2xl sm:text-3xl font-extrabold text-[#1565a8] dark:text-sky-400 font-mono-num"
              >
                {formatEgpPrice(totalPrice)}
              </span>
              {hasDiscount && (
                <span dir="ltr" className="text-base text-rose-500 line-through font-mono-num">
                  {formatEgpPrice(product.old_price_egp!)}
                </span>
              )}
              {quantity > 1 && (
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  ({formatEgpPrice(unitPrice)} × {quantity})
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2.5">
            <Cpu className="w-5 h-5 text-[#1d8cd8] shrink-0 mt-1" />
            <RichContentView
              content={specs}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="flex-1 min-w-0"
            />
          </div>

          {/* Hardware Spec Chips Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {specChips.map((chip) => (
              <div
                key={chip.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 px-3 py-2.5"
              >
                <div className="text-[10px] font-bold text-slate-400 uppercase">{chip.label}</div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                  {chip.val}
                </div>
              </div>
            ))}
          </div>

          {/* Hardware Benchmark Panel */}
          <div className="rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#162A45] dark:text-sky-300">
                <Gauge className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'تقييم الأداء التقديري (Hardware Benchmark)'
                    : 'Estimated Performance Benchmark'}
                </span>
              </span>
              <span className="px-3 py-0.5 rounded-full bg-[#162A45] text-white text-xs font-bold">
                {tierLabel} · {overallScore}/100
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                {
                  label: lang === 'ar' ? 'المؤشر العام' : 'Overall Score',
                  score: overallScore,
                  color: 'from-[#0d4a82] to-[#2898e3]',
                },
                {
                  label: lang === 'ar' ? 'الألعاب والجرافيكس' : 'Gaming & Graphics',
                  score: gamingScore,
                  color: 'from-sky-500 to-cyan-400',
                },
                {
                  label: lang === 'ar' ? 'الإنتاجية والعمل' : 'Productivity & Work',
                  score: productivityScore,
                  color: 'from-emerald-500 to-teal-500',
                },
              ].map((bar) => (
                <div
                  key={bar.label}
                  className="space-y-1.5 bg-white dark:bg-slate-900/70 rounded-xl p-2.5 border border-slate-200/60 dark:border-slate-800"
                >
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    <span>{bar.label}</span>
                    <span className="font-mono-num">{bar.score}/100</span>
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
          </div>

          {/* Interactive RAM & SSD Upgrades */}
          {product.customizable && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {lang === 'ar' ? 'ترقية الرامات (RAM)' : 'RAM Upgrade'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {RAM_UPGRADES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRamId(opt.id)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        ramId === opt.id
                          ? 'border-[#1d8cd8] bg-sky-50 dark:bg-sky-950/50 text-[#162A45] dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div>{lang === 'ar' ? opt.labelAr : opt.labelEn}</div>
                      {opt.extra > 0 && (
                        <div className="text-[11px] font-bold text-[#1d8cd8] dark:text-sky-400 mt-0.5">
                          +{formatEgpPrice(opt.extra)}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {lang === 'ar' ? 'ترقية التخزين (SSD)' : 'Storage Upgrade'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {SSD_UPGRADES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSsdId(opt.id)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        ssdId === opt.id
                          ? 'border-[#1d8cd8] bg-sky-50 dark:bg-sky-950/50 text-[#162A45] dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div>{lang === 'ar' ? opt.labelAr : opt.labelEn}</div>
                      {opt.extra > 0 && (
                        <div className="text-[11px] font-bold text-[#1d8cd8] dark:text-sky-400 mt-0.5">
                          +{formatEgpPrice(opt.extra)}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Quantity Stepper + Add to Cart + Wishlist/Compare */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono-num font-extrabold text-sm">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!product.in_stock}
                onClick={handleAdd}
                className={`flex-1 min-w-[190px] py-3.5 px-6 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-colors ${
                  !product.in_stock
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                    : added
                      ? 'bg-emerald-600 text-white cursor-pointer'
                      : 'bg-[#162A45] hover:bg-[#1d8cd8] text-white shadow-sm cursor-pointer'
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
                    <span>
                      {t.addToCart} ({formatEgpPrice(totalPrice)})
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={t.wishlist}
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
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
                    ? 'border-[#1d8cd8] bg-sky-50 dark:bg-sky-950/50 text-[#1565a8] dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-[#1d8cd8]'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span>
                  {inCompare
                    ? lang === 'ar'
                      ? 'تمت الإضافة للمقارنة ✓'
                      : 'In Compare ✓'
                    : lang === 'ar'
                      ? 'إضافة للمقارنة'
                      : 'Compare'}
                </span>
              </button>

              {compareIds.length > 0 && onOpenCompare && (
                <button
                  type="button"
                  onClick={onOpenCompare}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-950/60 text-[#1565a8] dark:text-sky-300 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar'
                    ? `عرض المقارنة (${compareIds.length})`
                    : `View Compare (${compareIds.length})`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Product Details Tabs: Specifications | Reviews | Comparison */}
      <section
        aria-label={lang === 'ar' ? 'تفاصيل المنتج' : 'Product details'}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
      >
        <div
          role="tablist"
          aria-label={lang === 'ar' ? 'أقسام تفاصيل المنتج' : 'Product detail tabs'}
          className="flex items-center gap-6 sm:gap-9 px-5 sm:px-7 border-b border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-900"
        >
          {tabItems.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`product-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`product-tabpanel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-4 text-sm sm:text-[15px] whitespace-nowrap shrink-0 cursor-pointer transition-colors -mb-px border-b-2 flex items-center gap-1.5 ${
                  isActive
                    ? 'border-[#162A45] dark:border-[#0099E5] text-slate-900 dark:text-white font-bold'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
                }`}
              >
                <span>{lang === 'ar' ? tab.labelAr : tab.labelEn}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="text-xs font-mono-num text-slate-400 dark:text-slate-500">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: SPECIFICATIONS (Two-Column Table matching Reference Screenshot) */}
        {activeTab === 'specs' && (
          <div
            role="tabpanel"
            id="product-tabpanel-specs"
            aria-labelledby="product-tab-specs"
            className="p-4 sm:p-6"
          >
            {specRows.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'لا توجد مواصفات فنية مسجلة لهذا المنتج بعد.'
                  : 'No technical specifications listed for this product yet.'}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                <table className="w-full border-collapse text-[13px] sm:text-sm">
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {specRows.map((row) => {
                      const label =
                        lang === 'ar'
                          ? row.label_ar || row.label_en
                          : row.label_en || row.label_ar;
                      const value =
                        lang === 'ar'
                          ? row.value_ar || row.value_en
                          : row.value_en || row.value_ar;
                      return (
                        <tr key={row.id}>
                          <th
                            scope="row"
                            className="w-[42%] sm:w-[240px] md:w-[280px] px-4 py-3 sm:px-5 sm:py-3.5 text-start font-medium text-slate-600 dark:text-slate-300 bg-[#F4F7FA] dark:bg-slate-800/75 align-top"
                          >
                            {label}
                          </th>
                          <td className="px-4 py-3 sm:px-5 sm:py-3.5 text-start font-normal text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 tabular-nums break-words align-top">
                            <span dir="auto" className="inline-block max-w-full">
                              {value}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REVIEWS */}
        {activeTab === 'reviews' && (
          <div
            role="tabpanel"
            id="product-tabpanel-reviews"
            aria-labelledby="product-tab-reviews"
            className="p-4 sm:p-6 space-y-6"
          >
            {/* Rating Summary Strip */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-slate-800/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="text-3xl sm:text-4xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                  {reviewCount > 0 ? averageRating.toFixed(1) : '—'}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(averageRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {reviewCount > 0
                      ? lang === 'ar'
                        ? `بناءً على ${reviewCount} تقييم من العملاء`
                        : `Based on ${reviewCount} customer review${reviewCount === 1 ? '' : 's'}`
                      : lang === 'ar'
                        ? 'كن أول من يقيّم هذا المنتج'
                        : 'Be the first to review this product'}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Add Review Form */}
              <form
                onSubmit={handleReviewSubmit}
                className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                  <MessageSquarePlus className="w-4 h-4 text-[#0099E5]" />
                  <span>{lang === 'ar' ? 'أضف تقييمك للمنتج' : 'Write a Review'}</span>
                </div>

                <div>
                  <label
                    htmlFor="review-author-name"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {lang === 'ar' ? 'الاسم *' : 'Your Name *'}
                  </label>
                  <input
                    id="review-author-name"
                    type="text"
                    required
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: أحمد محمد' : 'e.g. Karim Adel'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'التقييم *' : 'Rating *'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} ${lang === 'ar' ? 'نجوم' : 'stars'}`}
                        aria-pressed={reviewRating === star}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-amber-400 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= reviewRating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs font-mono-num font-bold text-slate-600 dark:text-slate-300 ms-2">
                      {reviewRating}/5
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {lang === 'ar' ? 'تعليقك وتجربتك *' : 'Your Comment *'}
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'اكتب رأيك في الأداء، التبريد، أو جودة التصنيع...'
                        : 'Share your experience with performance, thermals, or build quality...'
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                {reviewFeedback && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                      reviewFeedback.type === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {reviewFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#162A45] hover:bg-[#1d8cd8] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  {reviewSubmitting
                    ? lang === 'ar'
                      ? 'جاري النشر...'
                      : 'Submitting...'
                    : lang === 'ar'
                      ? 'إرسال التقييم'
                      : 'Submit Review'}
                </button>
              </form>

              {/* Saved Customer Reviews List */}
              <div className="lg:col-span-7 space-y-3">
                {reviewsLoading ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                    {lang === 'ar' ? 'جاري تحميل التقييمات...' : 'Loading reviews...'}
                  </div>
                ) : reviews.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center space-y-1.5">
                    <Star className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                    <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'ar' ? 'لا توجد تقييمات حتى الآن' : 'No reviews yet'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'ar'
                        ? 'شارك تجربتك مع هذا المنتج لمساعدة المشترين الآخرين.'
                        : 'Share your feedback to help other shoppers compare.'}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                    {reviews.map((rev) => (
                      <article key={rev.id} className="p-4 sm:p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                              {rev.reviewer_name}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-3.5 h-3.5 ${
                                    star <= rev.rating
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <time className="text-[11px] font-mono-num text-slate-400">
                            {new Date(rev.created_at).toLocaleDateString(
                              lang === 'ar' ? 'ar-EG' : 'en-US'
                            )}
                          </time>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {rev.comment}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SAME-CATEGORY COMPARISON */}
        {activeTab === 'compare' && (
          <div
            role="tabpanel"
            id="product-tabpanel-compare"
            aria-labelledby="product-tab-compare"
            className="p-4 sm:p-6 space-y-5"
          >
            {sameCategoryPeers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'لا توجد منتجات أخرى من نفس الفئة للمقارنة بها حالياً.'
                  : 'There are currently no other products in this category to compare.'}
              </div>
            ) : (
              <>
                {/* Category Peer Selector */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                    {lang === 'ar'
                      ? 'قارن مع منتجات أخرى من نفس الفئة (اختر حتى 3 منتجات):'
                      : 'Compare with other products in the same category (select up to 3):'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {sameCategoryPeers.slice(0, 6).map((peer) => {
                      const active = selectedCompareIds.includes(peer.id);
                      return (
                        <button
                          key={peer.id}
                          type="button"
                          onClick={() => toggleComparePeer(peer.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1d8cd8] bg-sky-50 dark:bg-sky-950/50 text-[#1565a8] dark:text-sky-300'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#1d8cd8]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span className="max-w-[160px] truncate">
                            {lang === 'ar' ? peer.name_ar : peer.name_en}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Comparison Matrix Table */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-900">
                  <table className="w-full min-w-[640px] border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800">
                        <th className="w-[170px] sm:w-[220px] px-4 py-4 text-start font-semibold text-slate-600 dark:text-slate-300 bg-[#F4F7FA] dark:bg-slate-800/75 align-top">
                          {lang === 'ar' ? 'المنتج والمواصفة' : 'Specification'}
                        </th>
                        {comparedProducts.map((item, colIdx) => {
                          const itemName = lang === 'ar' ? item.name_ar : item.name_en;
                          const itemThumb = getPrimaryProductImage(item.image_url);
                          return (
                            <th
                              key={item.id}
                              className={`min-w-[200px] px-4 py-4 text-start align-top font-bold ${
                                colIdx === 0
                                  ? 'bg-sky-50/40 dark:bg-sky-950/20'
                                  : 'bg-white dark:bg-slate-900'
                              }`}
                            >
                              <div className="space-y-2.5">
                                <div className="h-24 rounded-xl border border-slate-100 dark:border-slate-800 bg-white p-2 flex items-center justify-center overflow-hidden">
                                  <img
                                    src={itemThumb}
                                    alt={itemName}
                                    className="max-h-full max-w-full object-contain"
                                  />
                                </div>
                                <div className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 min-h-[2.25rem]">
                                  {itemName}
                                </div>
                                <div
                                  dir="ltr"
                                  className="text-sm font-extrabold text-[#1565a8] dark:text-sky-400 font-mono-num"
                                >
                                  {formatEgpPrice(item.price_egp)}
                                </div>
                                {colIdx === 0 ? (
                                  <span className="inline-block text-[11px] font-bold text-[#1565a8] dark:text-sky-300">
                                    {lang === 'ar' ? 'المنتج المعروض حالياً' : 'Currently Viewing'}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onOpenDetail(item)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#1d8cd8] text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    {lang === 'ar' ? 'عرض التفاصيل' : 'View Product'}
                                  </button>
                                )}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      <tr>
                        <th
                          scope="row"
                          className="px-4 py-3 text-start font-medium text-slate-600 dark:text-slate-300 bg-[#F4F7FA] dark:bg-slate-800/75"
                        >
                          {lang === 'ar' ? 'العلامة التجارية' : 'Brand'}
                        </th>
                        {comparedProducts.map((item) => (
                          <td
                            key={item.id}
                            className="px-4 py-3 text-start text-slate-900 dark:text-slate-100"
                          >
                            {item.brand || '—'}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th
                          scope="row"
                          className="px-4 py-3 text-start font-medium text-slate-600 dark:text-slate-300 bg-[#F4F7FA] dark:bg-slate-800/75"
                        >
                          {lang === 'ar' ? 'تقييم الأداء' : 'Benchmark Score'}
                        </th>
                        {comparedProducts.map((item) => {
                          const score =
                            item.benchmark_score && item.benchmark_score > 0
                              ? item.benchmark_score
                              : estimateHardwareBenchmark(item).benchmark_score;
                          return (
                            <td
                              key={item.id}
                              className="px-4 py-3 text-start font-mono-num font-bold text-[#1565a8] dark:text-sky-400"
                            >
                              {score}/100
                            </td>
                          );
                        })}
                      </tr>

                      {mergedComparisonRows.map((mRow) => (
                        <tr key={mRow.key}>
                          <th
                            scope="row"
                            className="px-4 py-3 text-start font-medium text-slate-600 dark:text-slate-300 bg-[#F4F7FA] dark:bg-slate-800/75 align-top"
                          >
                            {lang === 'ar' ? mRow.labelAr : mRow.labelEn}
                          </th>
                          {mRow.values.map((val, cIdx) => (
                            <td
                              key={`${mRow.key}-${comparedProducts[cIdx]?.id}`}
                              className="px-4 py-3 text-start text-slate-900 dark:text-slate-100 tabular-nums align-top"
                            >
                              <span dir="auto" className="inline-block max-w-full">
                                {val ? (lang === 'ar' ? val.ar : val.en) : '—'}
                              </span>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Related Products Grid */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4 pt-2">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'منتجات مشابهة قد تعجبك' : 'Related Products'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedProducts.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                lang={lang}
                inWishlist={wishlistIds.includes(rel.id)}
                inCompare={compareIds.includes(rel.id)}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onAddToCart={(p) => onAddToCart(p)}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
