import React, { useState, useMemo } from 'react';
import {
  X,
  Plus,
  Cpu,
  Monitor,
  HardDrive,
  ShoppingCart,
  RefreshCw,
  Check,
  Layers,
  Trash2,
  Search,
} from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';
import type { Product } from '../shared/catalogLogic.ts';
import { formatEgpPrice, getPrimaryProductImage } from '../shared/catalogLogic.ts';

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

export type SlotKey = 'cpu' | 'gpu' | 'motherboard' | 'ram' | 'storage' | 'psu' | 'case' | 'monitor';

export interface SlotDefinition {
  key: SlotKey;
  titleEn: string;
  titleAr: string;
  icon: any;
}

export const PC_BUILDER_SLOTS: SlotDefinition[] = [
  { key: 'cpu', titleEn: 'CPU / Processor', titleAr: 'المعالج (البروسيسور)', icon: Cpu },
  { key: 'gpu', titleEn: 'GPU / Graphics Card', titleAr: 'كارت الشاشة (GPU)', icon: Layers },
  { key: 'motherboard', titleEn: 'Motherboard', titleAr: 'اللوحة الأم (Motherboard)', icon: Cpu },
  { key: 'ram', titleEn: 'RAM Memory', titleAr: 'الرام (RAM)', icon: HardDrive },
  { key: 'storage', titleEn: 'Storage (SSD / HDD)', titleAr: 'وحدات التخزين (SSD / HDD)', icon: HardDrive },
  { key: 'psu', titleEn: 'Power Supply (PSU)', titleAr: 'مزود الطاقة (Power Supply)', icon: Cpu },
  { key: 'case', titleEn: 'PC Case', titleAr: 'صندوق الكمبيوتر (Case)', icon: Monitor },
  { key: 'monitor', titleEn: 'Monitor', titleAr: 'الشاشة (Monitor)', icon: Monitor },
];

function matchProductToSlot(p: Product, slotKey: SlotKey): boolean {
  const text = `${p.name_en} ${p.name_ar} ${p.specs_en} ${p.specs_ar} ${p.category} ${p.brand}`.toLowerCase();
  switch (slotKey) {
    case 'cpu':
      return text.includes('cpu') || text.includes('processor') || text.includes('i3') || text.includes('i5') || text.includes('i7') || text.includes('i9') || text.includes('ryzen') || text.includes('معالج') || text.includes('بروسيسور');
    case 'gpu':
      return text.includes('gpu') || text.includes('rtx') || text.includes('gtx') || text.includes('radeon') || text.includes('graphics') || text.includes('كارت') || text.includes('شاشة');
    case 'motherboard':
      return text.includes('motherboard') || text.includes('board') || text.includes('lga') || text.includes('am4') || text.includes('am5') || text.includes('لوحة');
    case 'ram':
      return text.includes('ram') || text.includes('memory') || text.includes('ddr4') || text.includes('ddr5') || text.includes('رام');
    case 'storage':
      return text.includes('ssd') || text.includes('hdd') || text.includes('nvme') || text.includes('m.2') || text.includes('storage') || text.includes('هارد') || text.includes('تخزين');
    case 'psu':
      return text.includes('psu') || text.includes('power') || text.includes('supply') || text.includes('watt') || text.includes('باور') || text.includes('سبلاي');
    case 'case':
      return text.includes('case') || text.includes('tower') || text.includes('chassis') || text.includes('كيسة');
    case 'monitor':
      return text.includes('monitor') || text.includes('screen') || text.includes('display') || text.includes('144hz') || text.includes('240hz') || text.includes('شاشة');
    default:
      return false;
  }
}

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

  const [activeSlot, setActiveSlot] = useState<SlotKey | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const availableProductsForSlot = useMemo(() => {
    if (!activeSlot) return [];
    const matched = products.filter((p) => matchProductToSlot(p, activeSlot));
    const list = matched.length > 0 ? matched : products;
    if (!pickerSearch.trim()) return list;
    const q = pickerSearch.toLowerCase();
    return list.filter(
      (p) =>
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    );
  }, [activeSlot, products, pickerSearch]);

  const totalPriceEgp = useMemo(() => {
    return Object.values(selectedComponents).reduce((sum, item) => sum + (item ? Number(item.price_egp) || 0 : 0), 0);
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
    setSuccessMsg('');
  };

  const handleAddBuildToCart = () => {
    const itemsToAdd = Object.values(selectedComponents).filter(Boolean) as Product[];
    if (itemsToAdd.length === 0) return;

    for (const item of itemsToAdd) {
      onAddToCart(item, lang === 'ar' ? 'تجميعة PC Custom' : 'Custom PC Build');
    }

    setSuccessMsg(
      lang === 'ar'
        ? 'تمت إضافة جميع مكونات التجميعة إلى سلة التسوق بنجاح!'
        : 'All custom PC build components added to cart successfully!'
    );
    setTimeout(() => {
      onClose();
      onOpenCart();
    }, 1200);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="PC Builder"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-6">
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
                  ? 'اختر قطع الهاردوير المناسبة لتجميعة أحلامك واحسب التكلفة والأداء فوراً'
                  : 'Select compatible hardware parts to build your dream rig with instant total and performance'}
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

        {successMsg && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-5 h-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Build Stats Bar (Sigma Navy & Sky Gradient) */}
        <div className="rounded-2xl bg-gradient-to-r from-[#162A45] via-[#1D3557] to-[#0099E5] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[11px] font-bold text-sky-200 uppercase">
                {lang === 'ar' ? 'القطع المتاحة / المختارة' : 'Selected Parts'}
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
            return (
              <div
                key={slot.key}
                className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                  selected
                    ? 'border-[#1CA3EC] bg-[#EEF6FC]/60 dark:bg-sky-950/25'
                    : 'border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#EEF6FC] dark:bg-sky-950 text-[#0099E5] dark:text-[#38bdf8] flex items-center justify-center">
                      <SlotIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                        {lang === 'ar' ? slot.titleAr : slot.titleEn}
                      </div>
                      <div className="text-sm font-extrabold text-[#162A45] dark:text-white">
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
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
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
                {lang === 'ar' ? 'اختر القطعة المناسبة' : 'Select Component'}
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
                <div className="text-center py-8 text-slate-500 text-xs">
                  {lang === 'ar'
                    ? 'لا توجد منتجات متطابقة في هذه الفئة حالياً.'
                    : 'No matching products found in this category.'}
                </div>
              ) : (
                availableProductsForSlot.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedComponents((prev) => ({ ...prev, [activeSlot]: p }));
                      setActiveSlot(null);
                    }}
                    className="w-full text-start p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-[#1CA3EC] hover:bg-[#EEF6FC]/50 dark:hover:bg-sky-950/30 transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-1 flex items-center justify-center shrink-0">
                        <BuilderThumb imageUrl={p.image_url} alt={p.name_en} />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
                          {lang === 'ar' ? p.name_ar || p.name_en : p.name_en}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {p.brand} · {p.condition}
                        </div>
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-xs font-extrabold font-mono-num text-[#0099E5] dark:text-[#38bdf8]">
                        {formatEgpPrice(p.price_egp)}
                      </div>
                      <div className="text-[10px] text-emerald-600 font-bold">
                        {p.in_stock ? (lang === 'ar' ? 'متوفر' : 'In Stock') : (lang === 'ar' ? 'غير متوفر' : 'Out of Stock')}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

