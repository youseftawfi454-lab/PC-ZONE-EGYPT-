import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cpu,
  HardDrive,
  Layers,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';
import type { Product } from '../shared/catalogLogic.ts';
import { formatEgpPrice, getPrimaryProductImage } from '../shared/catalogLogic.ts';
import {
  checkBuildCompatibility,
  extractMemoryType,
  extractPlatformType,
  filterBuilderSlotProducts,
  READY_PC_BUILDER_PRESETS,
  type BuilderMemoryFilter,
  type BuilderPlatformFilter,
  type BuilderSlotKey,
  type PcBuilderReadyPreset,
} from '../shared/siteConfig.ts';

const BuilderThumb: React.FC<{ imageUrl?: string; alt: string }> = ({ imageUrl, alt }) => {
  const [failed, setFailed] = useState(false);
  const resolved = getPrimaryProductImage(imageUrl);
  if (!resolved || failed) {
    return <Monitor className="w-5 h-5 text-[#1CA3EC]" />;
  }
  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-contain"
    />
  );
};

interface PCBuilderModalProps {
  lang: Lang;
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onAddToCart: (product: Product, customization?: string) => void;
  onOpenCart: () => void;
}

export type SlotKey = BuilderSlotKey;

export interface SlotDefinition {
  key: SlotKey;
  titleEn: string;
  titleAr: string;
  icon: any;
}

export const PC_BUILDER_SLOTS: SlotDefinition[] = [
  { key: 'cpu', titleEn: 'CPU / Processor', titleAr: 'المعالج (البروسيسور)', icon: Cpu },
  { key: 'motherboard', titleEn: 'Motherboard', titleAr: 'اللوحة الأم (Motherboard)', icon: Cpu },
  { key: 'ram', titleEn: 'RAM Memory', titleAr: 'الرام (DDR3 / DDR4 / DDR5)', icon: HardDrive },
  { key: 'gpu', titleEn: 'GPU / Graphics Card', titleAr: 'كارت الشاشة (VGA / GPU)', icon: Layers },
  { key: 'storage', titleEn: 'Storage (SSD / HDD)', titleAr: 'وحدات التخزين (NVMe / SSD)', icon: HardDrive },
  { key: 'psu', titleEn: 'Power Supply (PSU)', titleAr: 'مزود الطاقة (Power Supply)', icon: Cpu },
  { key: 'case', titleEn: 'PC Case', titleAr: 'صندوق الكمبيوتر (Case)', icon: Monitor },
  { key: 'monitor', titleEn: 'Monitor', titleAr: 'الشاشة (Monitor)', icon: Monitor },
];

export const PCBuilderModal: React.FC<PCBuilderModalProps> = ({
  lang,
  isOpen,
  onClose,
  products,
  onAddToCart,
  onOpenCart,
}) => {
  const [selectedComponents, setSelectedComponents] = useState<Record<SlotKey, Product | null>>({
    cpu: null,
    gpu: null,
    motherboard: null,
    ram: null,
    storage: null,
    psu: null,
    case: null,
    monitor: null,
  });

  const [platformFilter, setPlatformFilter] = useState<BuilderPlatformFilter>('all');
  const [memoryFilter, setMemoryFilter] = useState<BuilderMemoryFilter>('all');
  const [activeSlot, setActiveSlot] = useState<SlotKey | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Strict hardware/component filtering — NEVER falls back to laptops or prebuilt desktops!
  const availableProductsForSlot = useMemo(() => {
    if (!activeSlot) return [];
    return filterBuilderSlotProducts(
      products,
      activeSlot,
      platformFilter,
      memoryFilter,
      pickerSearch
    );
  }, [activeSlot, products, platformFilter, memoryFilter, pickerSearch]);

  const compatibility = useMemo(
    () => checkBuildCompatibility(selectedComponents),
    [selectedComponents]
  );

  const totalPriceEgp = useMemo(() => {
    return Object.values(selectedComponents).reduce(
      (sum, item) => sum + (item ? Number(item.price_egp) || 0 : 0),
      0
    );
  }, [selectedComponents]);

  const averageBenchmark = useMemo(() => {
    const scores = Object.values(selectedComponents)
      .map((item) => (item ? Number(item.benchmark_score) || 0 : 0))
      .filter((s) => s > 0);
    if (scores.length === 0) return 0;
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  }, [selectedComponents]);

  const selectedCount = useMemo(() => {
    return Object.values(selectedComponents).filter(Boolean).length;
  }, [selectedComponents]);

  const handleApplyPreset = (preset: PcBuilderReadyPreset) => {
    setPlatformFilter(preset.platform);
    setMemoryFilter(preset.memory);
    const next: Record<SlotKey, Product | null> = {
      cpu: null,
      motherboard: null,
      ram: null,
      gpu: null,
      storage: null,
      psu: null,
      case: null,
      monitor: null,
    };

    for (const slot of PC_BUILDER_SLOTS) {
      const targetSku = preset.slotSkus[slot.key];
      let matched = targetSku
        ? products.find((p) => p.sku.toUpperCase() === targetSku.toUpperCase()) || null
        : null;
      if (!matched && targetSku) {
        const candidates = filterBuilderSlotProducts(
          products,
          slot.key,
          preset.platform,
          preset.memory
        );
        matched = candidates[0] || null;
      }
      next[slot.key] = matched;
    }

    setSelectedComponents(next);
    setSuccessMsg(
      lang === 'ar'
        ? `تم تطبيق ${preset.name_ar} بنجاح — يمكنك تعديل أي قطعة بحرية.`
        : `Applied "${preset.name_en}" — feel free to customize any part.`
    );
  };

  const handleClearBuild = () => {
    setSelectedComponents({
      cpu: null,
      gpu: null,
      motherboard: null,
      ram: null,
      storage: null,
      psu: null,
      case: null,
      monitor: null,
    });
    setPlatformFilter('all');
    setMemoryFilter('all');
    setSuccessMsg('');
  };

  const handleAddBuildToCart = () => {
    const itemsToAdd = Object.values(selectedComponents).filter(Boolean) as Product[];
    if (itemsToAdd.length === 0) return;

    for (const item of itemsToAdd) {
      if (item.in_stock) {
        onAddToCart(item, lang === 'ar' ? 'تجميعة PC Custom' : 'Custom PC Build');
      }
    }

    setSuccessMsg(
      lang === 'ar'
        ? 'تمت إضافة جميع مكونات التجميعة إلى سلة التسوق بنجاح!'
        : 'All custom PC build components added to cart successfully!'
    );
    setTimeout(() => {
      onClose();
      onOpenCart();
    }, 1000);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="PC Builder"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#EEF6FC] dark:bg-sky-950/60 text-[#0099E5] dark:text-[#38bdf8] flex items-center justify-center font-bold">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#162A45] dark:text-white">
                {lang === 'ar' ? 'صانع تجميعات الكمبيوتر (PC Builder)' : 'Custom PC Builder'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'اختر مكونات الديسكتوب المتوافقة فقط (بدون لابتوب) أو ابدأ من تجميعة جاهزة مقترحة'
                  : 'Select compatible desktop hardware parts only (laptops excluded) or load a ready preset'}
              </p>
            </div>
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

        {/* Ready Presets (2 Realistic Ready Builds) */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#162A45] dark:text-sky-300">
            <Sparkles className="w-4 h-4 text-[#1CA3EC]" />
            <span>{lang === 'ar' ? 'تجميعات جاهزة مقترحة بضغطة واحدة:' : 'Quick Ready Build Presets:'}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {READY_PC_BUILDER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="text-start rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800/70 hover:border-[#1CA3EC] p-3.5 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-[#162A45] dark:text-white group-hover:text-[#0099E5]">
                    {lang === 'ar' ? preset.name_ar : preset.name_en}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#1CA3EC]/15 text-[#0099E5] text-[10px] font-bold shrink-0">
                    {preset.platform} · {preset.memory}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'ar' ? preset.subtitle_ar : preset.subtitle_en}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Platform & Memory Compatibility Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F7FA] dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 me-1">
              {lang === 'ar' ? 'المنصة:' : 'Platform:'}
            </span>
            {(['all', 'Intel', 'AMD'] as BuilderPlatformFilter[]).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  platformFilter === plat
                    ? 'bg-[#162A45] text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {plat === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : plat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 me-1">
              {lang === 'ar' ? 'نوع الرام:' : 'Memory:'}
            </span>
            {(['all', 'DDR3', 'DDR4', 'DDR5'] as BuilderMemoryFilter[]).map((mem) => (
              <button
                key={mem}
                type="button"
                onClick={() => setMemoryFilter(mem)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  memoryFilter === mem
                    ? 'bg-[#0099E5] text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {mem === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : mem}
              </button>
            ))}
          </div>
        </div>

        {/* Compatibility Alert */}
        {selectedCount >= 2 && (
          <div
            className={`rounded-2xl border p-3.5 text-xs font-bold flex items-start gap-2.5 ${
              compatibility.compatible
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300'
            }`}
          >
            {compatibility.compatible ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {lang === 'ar'
                    ? 'فحص التوافق: جميع القطع المختارة متوافقة معاً 100%.'
                    : 'Compatibility Check: All selected parts are 100% compatible.'}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div className="space-y-1">
                  {(lang === 'ar' ? compatibility.issuesAr : compatibility.issuesEn).map((msg, i) => (
                    <div key={i}>{msg}</div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {successMsg && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-5 h-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Build Stats Bar */}
        <div className="rounded-2xl bg-gradient-to-r from-[#162A45] via-[#1D3557] to-[#0099E5] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[11px] font-bold text-sky-200 uppercase">
                {lang === 'ar' ? 'القطع المختارة' : 'Selected Parts'}
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono-num">
                {selectedCount} / {PC_BUILDER_SLOTS.length}
              </div>
            </div>
            <div className="h-8 w-px bg-white/25" />
            <div>
              <div className="text-[11px] font-bold text-sky-200 uppercase">
                {lang === 'ar' ? 'مؤشر الأداء التقريبي' : 'Avg Performance'}
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono-num">
                {averageBenchmark > 0 ? `${averageBenchmark}/100` : '—'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div>
              <div className="text-[11px] font-bold text-sky-200 uppercase text-end">
                {lang === 'ar' ? 'إجمالي السعر' : 'Estimated Total'}
              </div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono-num text-amber-300">
                {formatEgpPrice(totalPriceEgp)}
              </div>
            </div>
          </div>
        </div>

        {/* Slots Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PC_BUILDER_SLOTS.map((slot) => {
            const selected = selectedComponents[slot.key];
            const SlotIcon = slot.icon;
            const slotCompatibleCount = filterBuilderSlotProducts(
              products,
              slot.key,
              platformFilter,
              memoryFilter
            ).length;
            return (
              <div
                key={slot.key}
                className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                  selected
                    ? 'border-[#1CA3EC] bg-[#EEF6FC]/60 dark:bg-sky-950/25'
                    : 'border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#EEF6FC] dark:bg-sky-950 text-[#0099E5] dark:text-[#38bdf8] flex items-center justify-center shrink-0">
                      <SlotIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {lang === 'ar' ? slot.titleAr : slot.titleEn}
                        <span className="ms-1.5 text-[10px] text-[#0099E5]">({slotCompatibleCount})</span>
                      </div>
                      <div className="text-sm font-extrabold text-[#162A45] dark:text-white truncate">
                        {selected
                          ? lang === 'ar'
                            ? selected.name_ar || selected.name_en
                            : selected.name_en
                          : lang === 'ar'
                            ? 'غير مضاف (اختر قطعة)'
                            : 'Not selected'}
                      </div>
                    </div>
                  </div>

                  {selected && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedComponents((prev) => ({ ...prev, [slot.key]: null }))
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                      title={lang === 'ar' ? 'إزالة القطعة' : 'Remove part'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {selected ? (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                    <span className="font-mono-num font-extrabold text-[#0099E5] dark:text-[#38bdf8]">
                      {formatEgpPrice(selected.price_egp)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSlot(slot.key);
                        setPickerSearch('');
                      }}
                      className="font-bold text-[#162A45] dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تغيير القطعة' : 'Change Part'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlot(slot.key);
                      setPickerSearch('');
                    }}
                    className="w-full py-2.5 rounded-xl border border-dashed border-[#1CA3EC] text-[#0099E5] dark:text-[#38bdf8] hover:bg-[#EEF6FC] dark:hover:bg-sky-950/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'ar' ? `اختيار ${slot.titleAr}` : `Select ${slot.titleEn}`}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={handleClearBuild}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إعادة ضبط التجميعة' : 'Reset Build'}</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'إغلاق' : 'Close'}
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleAddBuildToCart}
              className="px-6 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة التجميعة للسلة' : 'Add Build to Cart'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Component Picker Modal */}
      {activeSlot && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#162A45] dark:text-white">
                {lang === 'ar'
                  ? `اختر ${PC_BUILDER_SLOTS.find((s) => s.key === activeSlot)?.titleAr || 'القطعة'}`
                  : `Select ${PC_BUILDER_SLOTS.find((s) => s.key === activeSlot)?.titleEn || 'Component'}`}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="absolute start-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث عن الموديل أو العلامة التجارية...' : 'Search brand or model...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 ps-9 pe-3 py-2 text-xs focus:outline-none focus:border-[#1CA3EC]"
              />
            </div>

            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {availableProductsForSlot.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs space-y-2">
                  <p>
                    {lang === 'ar'
                      ? 'لا توجد قطع متطابقة مع الفلتر المحدد حالياً.'
                      : 'No matching desktop components for the current platform/RAM filter.'}
                  </p>
                  {(platformFilter !== 'all' || memoryFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlatformFilter('all');
                        setMemoryFilter('all');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1CA3EC] text-white font-bold text-xs cursor-pointer"
                    >
                      {lang === 'ar' ? 'عرض كل المنصات والرامات' : 'Reset Platform & RAM Filters'}
                    </button>
                  )}
                </div>
              ) : (
                availableProductsForSlot.map((p) => {
                  const pPlat = extractPlatformType(p);
                  const pMem = extractMemoryType(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedComponents((prev) => ({ ...prev, [activeSlot]: p }));
                        setActiveSlot(null);
                      }}
                      className="w-full text-start p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-[#1CA3EC] hover:bg-[#EEF6FC]/50 dark:hover:bg-sky-950/30 transition-all flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-1 flex items-center justify-center shrink-0">
                          <BuilderThumb imageUrl={p.image_url} alt={p.name_en} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
                            {lang === 'ar' ? p.name_ar || p.name_en : p.name_en}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span>{p.brand}</span>
                            {pPlat !== 'Any' && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                                {pPlat}
                              </span>
                            )}
                            {pMem !== 'Any' && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-[#0099E5] text-[10px] font-bold">
                                {pMem}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="text-xs font-extrabold font-mono-num text-[#0099E5] dark:text-[#38bdf8]">
                          {formatEgpPrice(p.price_egp)}
                        </div>
                        <div
                          className={`text-[10px] font-bold ${
                            p.in_stock ? 'text-emerald-600' : 'text-rose-500'
                          }`}
                        >
                          {p.in_stock
                            ? lang === 'ar'
                              ? 'متوفر'
                              : 'In Stock'
                            : lang === 'ar'
                              ? 'غير متوفر'
                              : 'Out of Stock'}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
