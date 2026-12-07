import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Cpu, Layers } from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import type { CategoryRecord, SiteSettings } from '../lib/api.ts';
import { formatEgpPrice, type Product, type ProductCategory } from '../shared/catalogLogic.ts';
import { DEFAULT_SITE_SETTINGS } from '../shared/siteConfig.ts';

interface HeroSectionProps {
  lang: Lang;
  onSelectCategory: (cat: ProductCategory | 'all') => void;
  products?: Product[];
  onOpenPCBuilder?: (tier?: 'entry' | 'mid' | 'pro') => void;
  siteSettings?: SiteSettings;
  dynamicCategories?: CategoryRecord[];
}

const HERO_SLIDES = [
  {
    id: 'rtx',
    category: 'laptops' as ProductCategory,
    gradient: 'from-[#164e18] via-[#2b7a19] to-[#0f2b12]',
    ctaClass: 'bg-[#76b900] hover:bg-[#84cc16] text-slate-950',
    kickerEn: 'GEFORCE RTX WEEK',
    kickerAr: 'عروض كروت ولابتوب RTX',
    titleEn: 'Get the ultimate upgrade.',
    titleAr: 'ارتقِ بأداء جهازك لأقصى مستوى',
    subEn: 'Gaming & Business Laptops · GeForce RTX Series · Fast Egypt Delivery',
    subAr: 'أحدث لابتوبات الألعاب والأعمال وكروت RTX بضمان حقيقي في مصر',
    image: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg',
    badgeEn: 'See All Deals',
    badgeAr: 'عرض جميع العروض',
  },
  {
    id: 'frames',
    category: 'hardware' as ProductCategory,
    gradient: 'from-[#e11d48] via-[#be123c] to-[#0a0f1a]',
    ctaClass: 'bg-[#76b900] hover:bg-[#84cc16] text-slate-950',
    kickerEn: 'FRAMES WIN GAMES',
    kickerAr: 'سلسلة GeForce RTX 50',
    titleEn: 'RTX 50 Series & Pro GPUs',
    titleAr: 'سلسلة كروت الشاشة RTX وتقنيات الأداء',
    subEn: 'Next-Gen Graphics Cards, NVMe Storage & High-Refresh Gaming Monitors',
    subAr: 'أقوى كروت الشاشة ووحدات التخزين والشاشات الاحترافية بأفضل سعر في مصر',
    image: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
    badgeEn: 'Explore Hardware',
    badgeAr: 'اعرف المزيد',
  },
  {
    id: 'desktops',
    category: 'desktops' as ProductCategory,
    gradient: 'from-[#162A45] via-[#1D3557] to-[#0099E5]',
    ctaClass: 'bg-white hover:bg-sky-50 text-[#162A45]',
    kickerEn: 'CUSTOM PC BUNDLES',
    kickerAr: 'تجميعات كمبيوتر متكاملة',
    titleEn: 'ThinkCentre, OptiPlex & Workstations',
    titleAr: 'تجميعات الديسكتوب والوركستيشن',
    subEn: 'Upgradable RAM & NVMe SSD · Tested for Gaming, CAD & AI Workloads',
    subAr: 'تجميعات قابلة للتخصيص والترقية للمصممين والألعاب والشركات',
    image: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
    badgeEn: 'Shop Bundles',
    badgeAr: 'تصفح التجميعات',
  },
];

export const InvertedSectionHeader: React.FC<{
  title: string;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
}> = ({ title, leftSlot, rightSlot }) => {
  return (
    <div className="relative flex items-start justify-between gap-2 px-4 sm:px-7 pt-0 pb-5 min-h-[60px]">
      <div className="pt-3.5 shrink-0 z-10">{leftSlot}</div>

      {/* Centered White Inverted-Tab Header Cutout */}
      <div className="relative mx-auto -mt-px bg-[#F4F7FA] dark:bg-[#09111e] rounded-b-[26px] px-6 sm:px-10 py-2.5 sm:py-3 shadow-xs">
        {/* Left Concave Fillet */}
        <svg
          className="w-5 h-5 absolute -left-5 top-0 text-[#F4F7FA] dark:text-[#09111e] pointer-events-none"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M0 0 L20 0 L20 20 A20 20 0 0 0 0 0 Z" />
        </svg>

        {/* Right Concave Fillet */}
        <svg
          className="w-5 h-5 absolute -right-5 top-0 text-[#F4F7FA] dark:text-[#09111e] pointer-events-none"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M0 0 L20 0 A20 20 0 0 0 0 20 Z" />
        </svg>

        <h2 className="text-base sm:text-xl font-extrabold tracking-wide text-[#0099E5] dark:text-[#38bdf8] whitespace-nowrap">
          {title}
        </h2>
      </div>

      <div className="pt-3 shrink-0 z-10">{rightSlot}</div>
    </div>
  );
};

export const HeroSection: React.FC<HeroSectionProps> = ({
  lang,
  onSelectCategory,
  products = [],
  onOpenPCBuilder,
  siteSettings = DEFAULT_SITE_SETTINGS,
  dynamicCategories = [],
}) => {
  const t = TEXT[lang];
  const [slideIdx, setSlideIdx] = useState(0);
  const categoryScrollRef = useRef<HTMLDivElement | null>(null);
  const buildsScrollRef = useRef<HTMLDivElement | null>(null);

  const pcBuilderEnabled = siteSettings.pc_builder_enabled !== false;
  const isSectionVisible = (kind: string) => {
    const found = (siteSettings.home_sections || []).find((s) => s.kind === kind);
    return found ? found.visible !== false : true;
  };

  const categoryItems =
    dynamicCategories.length > 0
      ? dynamicCategories.filter((c) => c.is_active !== false)
      : CATEGORIES.map((c, idx) => ({
          id: idx + 1,
          slug: c.id,
          route_path: `/category/${c.id}`,
          name_ar: c.labelAr,
          name_en: c.labelEn,
          image_url: c.image,
          filter_category: c.id,
          filter_keywords: '',
          show_in_nav: true,
          is_active: true,
          sort_order: idx + 1,
        }));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: 'prev' | 'next') => {
    const el = ref.current;
    if (!el) return;
    const step = 300;
    const isRtl = lang === 'ar';
    const delta = dir === 'next' ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const buildTiers = useMemo(() => {
    const hardwareCount = products.filter((p) => p.category === 'hardware').length;
    const desktopPrices = products
      .filter((p) => p.category === 'desktops' || p.category === 'workstations' || p.category === 'hardware')
      .map((p) => p.price_egp)
      .filter((n) => n > 0)
      .sort((a, b) => a - b);

    const entryStart = desktopPrices[0] ? Math.max(12500, desktopPrices[0] * 3) : 32050;
    const midStart = Math.round(entryStart * 1.48);
    const proStart = Math.round(entryStart * 2.25);

    return [
      {
        id: 'mid' as const,
        badgeEn: 'MID RANGE BUILD',
        badgeAr: 'تجميعة فئة متوسطة',
        titleEn: 'LGA1851 Mid Range',
        titleAr: 'تجميعة RTX قوية للألعاب 2K والمونتاج',
        count: Math.max(hardwareCount + 6, 18),
        startingPrice: midStart,
        gradient: 'from-[#090d16] via-[#1b1035] to-[#162A45]',
        chips: ['Intel LGA1851', 'RAM DDR5', 'GeForce RTX'],
      },
      {
        id: 'entry' as const,
        badgeEn: 'ENTRY LEVEL BUILD',
        badgeAr: 'تجميعة اقتصادية',
        titleEn: 'AMD AM5 APU',
        titleAr: 'تجميعة Ryzen & Core i5 للألعاب والعمل',
        count: Math.max(hardwareCount, 12),
        startingPrice: entryStart,
        gradient: 'from-[#0b0f19] via-[#1c132d] to-[#0f172a]',
        chips: ['Ryzen AM5', 'RAM DDR5', 'NVMe SSD'],
      },
      {
        id: 'pro' as const,
        badgeEn: 'HIGH END BUILD',
        badgeAr: 'تجميعة احترافية',
        titleEn: 'Creator & 4K Flagship Build',
        titleAr: 'وركستيشن للتصميم والذكاء الاصطناعي 4K',
        count: Math.max(products.length, 24),
        startingPrice: proStart,
        gradient: 'from-[#081221] via-[#162A45] to-[#005f99]',
        chips: ['Core Ultra / R9', 'RTX 5070+', '64GB RAM'],
      },
    ];
  }, [products]);

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-1 pb-6 space-y-8 sm:space-y-10">
      {/* 1. Hero Promo Slider */}
      {isSectionVisible('hero_slider') && (
      <div
        className={`relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br ${currentSlide.gradient} text-white shadow-lg`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 px-14 py-8 sm:px-20 sm:py-11 min-h-[270px] md:min-h-[340px]">
          <div className="md:col-span-7 space-y-3 text-start">
            <span className="inline-block text-xs font-extrabold tracking-widest uppercase text-white/85">
              {lang === 'ar' ? currentSlide.kickerAr : currentSlide.kickerEn}
            </span>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              {lang === 'ar' ? currentSlide.titleAr : currentSlide.titleEn}
            </h1>

            <p className="text-sm sm:text-base text-white/90 max-w-xl">
              {lang === 'ar' ? currentSlide.subAr : currentSlide.subEn}
            </p>

            <div className="pt-2 flex items-center flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onSelectCategory(currentSlide.category)}
                className={`px-5 py-2.5 rounded-lg font-extrabold text-sm transition-colors shadow-sm cursor-pointer ${currentSlide.ctaClass}`}
              >
                {lang === 'ar' ? currentSlide.badgeAr : currentSlide.badgeEn}
              </button>
              {onOpenPCBuilder && pcBuilderEnabled && (
                <button
                  type="button"
                  onClick={() => onOpenPCBuilder()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-sm border border-white/25 transition-colors cursor-pointer"
                >
                  <Cpu className="w-4 h-4" />
                  <span>{t.buildYourPc}</span>
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-5 flex justify-center">
            <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-xl w-full max-w-[320px] aspect-[4/3] flex items-center justify-center overflow-hidden">
              <img
                src={currentSlide.image}
                alt={lang === 'ar' ? currentSlide.titleAr : currentSlide.titleEn}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>

        {/* Circular Translucent White Left/Right Navigation Arrows */}
        <button
          type="button"
          onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
          aria-label={lang === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
          className="flex absolute top-1/2 -translate-y-1/2 start-2.5 sm:start-4 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white text-[#162A45] items-center justify-center shadow-md transition-colors cursor-pointer"
        >
          {lang === 'ar' ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
        <button
          type="button"
          onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
          aria-label={lang === 'ar' ? 'الشريحة التالية' : 'Next slide'}
          className="flex absolute top-1/2 -translate-y-1/2 end-2.5 sm:end-4 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white text-[#162A45] items-center justify-center shadow-md transition-colors cursor-pointer"
        >
          {lang === 'ar' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </button>

        <div className="flex items-center justify-center gap-2 pb-4">
          {HERO_SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlideIdx(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
              }`}
            />
          ))}
        </div>
      </div>
      )}

      {/* 2. Category & Brand Highlight 2x2 / 4-Column Visual Promo Cards */}
      {isSectionVisible('promo_cards') && (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onSelectCategory('hardware')}
          className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#090d16] via-[#5e0814] to-[#b91c1c] text-white p-4 text-start shadow-[0_6px_0_0_rgba(28,163,236,0.25)] hover:shadow-[0_6px_0_0_rgba(28,163,236,0.6)] hover:-translate-y-0.5 transition-all cursor-pointer min-h-[160px] flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-extrabold tracking-widest uppercase text-rose-200">
              {lang === 'ar' ? 'كروت الشاشة' : 'GPUs · XFX / RTX'}
            </span>
            <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
              {lang === 'ar' ? 'أحدث كروت RTX & RX' : 'RTX & Radeon GPUs'}
            </h3>
          </div>
          <div className="w-full h-24 sm:h-28 rounded-xl bg-white p-1.5 flex items-center justify-center mt-2">
            <img
              src="/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg"
              alt="Graphics Cards & Hardware"
              className="h-full object-contain group-hover:scale-105 transition-transform"
              referrerPolicy="no-referrer"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => (onOpenPCBuilder ? onOpenPCBuilder() : onSelectCategory('desktops'))}
          className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0a1026] via-[#172554] to-[#1CA3EC] text-white p-4 text-start shadow-[0_6px_0_0_rgba(28,163,236,0.25)] hover:shadow-[0_6px_0_0_rgba(28,163,236,0.6)] hover:-translate-y-0.5 transition-all cursor-pointer min-h-[160px] flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-extrabold tracking-widest uppercase text-sky-200">
              {lang === 'ar' ? 'التجميعات · BUNDLES' : 'BUNDLES · التجميعات'}
            </span>
            <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
              {lang === 'ar' ? 'تجميعات احترافية جاهزة' : 'Custom PC Builds'}
            </h3>
          </div>
          <div className="w-full h-24 sm:h-28 rounded-xl bg-white p-1.5 flex items-center justify-center mt-2">
            <img
              src="/src/assets/images/desktop_tower_studio_1796425694716.jpg"
              alt="PC Bundles"
              className="h-full object-contain group-hover:scale-105 transition-transform"
              referrerPolicy="no-referrer"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectCategory('accessories')}
          className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0099E5] via-[#1CA3EC] to-[#0369a1] text-white p-4 text-start shadow-[0_6px_0_0_rgba(28,163,236,0.25)] hover:shadow-[0_6px_0_0_rgba(28,163,236,0.6)] hover:-translate-y-0.5 transition-all cursor-pointer min-h-[160px] flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-extrabold tracking-widest uppercase text-sky-100">LOGITECH G</span>
            <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
              {lang === 'ar' ? 'إكسسوارات الجيمنج' : 'Pro Peripherals'}
            </h3>
          </div>
          <div className="w-full h-24 sm:h-28 rounded-xl bg-white p-1.5 flex items-center justify-center mt-2">
            <img
              src="/src/assets/images/accessories_combo_studio_1796425695844.jpg"
              alt="Gaming Accessories"
              className="h-full object-contain group-hover:scale-105 transition-transform"
              referrerPolicy="no-referrer"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectCategory('laptops')}
          className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0c1210] via-[#144019] to-[#4d7c0f] text-white p-4 text-start shadow-[0_6px_0_0_rgba(28,163,236,0.25)] hover:shadow-[0_6px_0_0_rgba(28,163,236,0.6)] hover:-translate-y-0.5 transition-all cursor-pointer min-h-[160px] flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-extrabold tracking-widest uppercase text-lime-200">RTX LAPTOPS</span>
            <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
              {lang === 'ar' ? 'لابتوبات RTX للألعاب والعمل' : 'RTX Laptops for All'}
            </h3>
          </div>
          <div className="w-full h-24 sm:h-28 rounded-xl bg-white p-1.5 flex items-center justify-center mt-2">
            <img
              src="/src/assets/images/gaming_laptop_studio_1796425693713.jpg"
              alt="RTX Laptops"
              className="h-full object-contain group-hover:scale-105 transition-transform"
              referrerPolicy="no-referrer"
            />
          </div>
        </button>
      </div>
      )}

      {/* 3. Horizontal Shop by Category Carousel */}
      {isSectionVisible('categories_carousel') && (
      <div className="relative">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#162A45] dark:text-white">
              {t.shopByCategory}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t.shopByCategorySub}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollRow(categoryScrollRef, 'prev')}
              aria-label={lang === 'ar' ? 'السابق' : 'Previous categories'}
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-[#0099E5] hover:border-[#1CA3EC] cursor-pointer"
            >
              {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => scrollRow(categoryScrollRef, 'next')}
              aria-label={lang === 'ar' ? 'التالي' : 'Next categories'}
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-[#0099E5] hover:border-[#1CA3EC] cursor-pointer"
            >
              {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div ref={categoryScrollRef} className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth py-1.5">
          {categoryItems.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className="group shrink-0 w-44 sm:w-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 border-b-4 border-b-[#1CA3EC] p-3.5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all text-center cursor-pointer"
            >
              <div className="aspect-[4/3] rounded-xl bg-white overflow-hidden flex items-center justify-center p-2 mb-2.5">
                <img
                  src={cat.image_url || '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg'}
                  alt={lang === 'ar' ? cat.name_ar : cat.name_en}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                />
              </div>
              <span className="block text-sm font-extrabold text-[#0099E5] dark:text-[#38bdf8] whitespace-nowrap truncate">
                {lang === 'ar' ? cat.name_ar : cat.name_en}
              </span>
            </button>
          ))}
        </div>
      </div>
      )}

      {/* 4. "BUILD YOUR PC" Curved Sky-Blue Section */}
      {onOpenPCBuilder && pcBuilderEnabled && isSectionVisible('pc_builder_section') && (
        <div className="rounded-[28px] bg-gradient-to-b from-[#25AAF0] via-[#1CA3EC] to-[#0099E5] pb-6 shadow-md overflow-hidden">
          <InvertedSectionHeader
            title={t.buildYourPc}
            leftSlot={
              <button
                type="button"
                onClick={() => onOpenPCBuilder()}
                className="inline-flex items-center gap-1.5 text-white text-xs sm:text-sm font-extrabold hover:underline cursor-pointer"
              >
                <span>{lang === 'ar' ? 'الكل' : 'ALL'}</span>
                {lang === 'ar' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            }
            rightSlot={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollRow(buildsScrollRef, 'prev')}
                  aria-label="Previous build tiers"
                  className="w-8 h-8 rounded-full bg-white/30 hover:bg-white/45 text-white flex items-center justify-center cursor-pointer"
                >
                  {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => scrollRow(buildsScrollRef, 'next')}
                  aria-label="Next build tiers"
                  className="w-8 h-8 rounded-full bg-white/30 hover:bg-white/45 text-white flex items-center justify-center cursor-pointer"
                >
                  {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            }
          />

          <div
            ref={buildsScrollRef}
            className="px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {buildTiers.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => onOpenPCBuilder(tier.id)}
                className="group rounded-2xl bg-white dark:bg-slate-900 overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all text-start cursor-pointer flex flex-col justify-between"
              >
                <div className={`bg-gradient-to-br ${tier.gradient} p-4 text-white relative overflow-hidden`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-base sm:text-lg font-extrabold tracking-tight uppercase leading-tight">
                      {lang === 'ar' ? tier.badgeAr : tier.badgeEn}
                    </span>
                    <Cpu className="w-5 h-5 text-[#1CA3EC] shrink-0" />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-20 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0">
                      <img
                        src="/src/assets/images/desktop_tower_studio_1796425694716.jpg"
                        alt={lang === 'ar' ? tier.titleAr : tier.titleEn}
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      {tier.chips.map((c) => (
                        <span
                          key={c}
                          className="px-2 py-0.5 rounded bg-white text-[#162A45] text-[10px] font-extrabold tracking-wide w-fit"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-2 bg-white dark:bg-slate-900">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base line-clamp-1">
                    {lang === 'ar' ? tier.titleAr : tier.titleEn}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Layers className="w-3.5 h-3.5 text-[#0099E5]" />
                    <span>
                      {tier.count} {lang === 'ar' ? 'قطعة متوافقة' : 'Products'}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {lang === 'ar' ? 'تبدأ من ' : 'Starting from '}
                    <span dir="ltr" className="font-extrabold text-[#162A45] dark:text-[#38bdf8] font-mono-num">
                      {formatEgpPrice(tier.startingPrice)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
