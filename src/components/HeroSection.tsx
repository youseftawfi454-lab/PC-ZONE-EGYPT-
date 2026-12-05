import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import type { ProductCategory } from '../shared/catalogLogic.ts';

interface HeroSectionProps {
  lang: Lang;
  onSelectCategory: (cat: ProductCategory | 'all') => void;
}

const HERO_SLIDES = [
  {
    id: 'business',
    category: 'laptops' as ProductCategory,
    gradient: 'from-blue-700 via-blue-600 to-indigo-700',
    kickerEn: 'BUSINESS',
    kickerAr: 'أجهزة الأعمال',
    titleEn: 'LAPTOP COLLECTION',
    titleAr: 'تشكيلة لابتوب الأعمال',
    subEn: 'Enterprise Dell Latitude & ThinkPad · Tested & Warranted',
    subAr: 'أجهزة Dell و Lenovo للشركات والبرمجة بضمان معتمد',
    image: '/src/assets/images/business_laptop_studio_1796425694502.jpg',
    badgeEn: 'Warranty Included',
    badgeAr: 'ضمان حقيقي',
  },
  {
    id: 'gaming',
    category: 'laptops' as ProductCategory,
    gradient: 'from-purple-950 via-purple-800 to-indigo-900',
    kickerEn: 'RTX 50 SERIES',
    kickerAr: 'أقوى أداء للألعاب',
    titleEn: 'GAMING LAPTOPS',
    titleAr: 'لابتوب الألعاب الاحترافية',
    subEn: 'Lenovo LOQ & ASUS ROG Strix G16 · 144Hz–165Hz IPS Displays',
    subAr: 'Lenovo LOQ و ASUS ROG Strix بشاشات 165Hz وكروت RTX',
    image: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg',
    badgeEn: 'NEW ARRIVALS',
    badgeAr: 'وصل حديثاً',
  },
  {
    id: 'desktops',
    category: 'desktops' as ProductCategory,
    gradient: 'from-violet-700 via-purple-700 to-fuchsia-700',
    kickerEn: 'COMPUTER',
    kickerAr: 'كمبيوتر مكتبي',
    titleEn: 'DESKTOP COLLECTION',
    titleAr: 'أجهزة الديسكتوب والوركستيشن',
    subEn: 'ThinkCentre, OptiPlex & HP Z Workstations · Custom RAM & SSD',
    subAr: 'تجميعات ديسكتوب ووركستيشن قابلة للتخصيص حسب احتياجك',
    image: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
    badgeEn: 'Custom Upgrades',
    badgeAr: 'تخصيص فوري',
  },
];

export const HeroSection: React.FC<HeroSectionProps> = ({ lang, onSelectCategory }) => {
  const t = TEXT[lang];
  const [slideIdx, setSlideIdx] = useState(0);
  const categoryScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];

  const scrollCategories = (dir: 'prev' | 'next') => {
    const el = categoryScrollRef.current;
    if (!el) return;
    const step = 280;
    const isRtl = lang === 'ar';
    const delta = dir === 'next' ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-8">
      {/* Main Hero Promo Carousel */}
      <div
        className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${currentSlide.gradient} text-white shadow-md`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 px-5 py-7 sm:px-16 sm:py-10 min-h-[240px] md:min-h-[300px]">
          <div className="md:col-span-7 space-y-3 text-start">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-white/90 bg-white/15 px-3 py-1 rounded-lg">
              <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
              <span>{lang === 'ar' ? currentSlide.kickerAr : currentSlide.kickerEn}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              {lang === 'ar' ? currentSlide.titleAr : currentSlide.titleEn}
            </h1>

            <p className="text-sm sm:text-base text-white/85 max-w-xl">
              {lang === 'ar' ? currentSlide.subAr : currentSlide.subEn}
            </p>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectCategory(currentSlide.category)}
                className="px-5 py-2.5 rounded-xl bg-white text-purple-900 font-bold text-sm hover:bg-slate-100 transition-colors shadow-sm cursor-pointer"
              >
                {lang === 'ar' ? 'تسوق الآن' : 'Shop Collection'}
              </button>
              <span className="text-xs font-semibold text-white/90">
                {lang === 'ar' ? currentSlide.badgeAr : currentSlide.badgeEn}
              </span>
            </div>
          </div>

          <div className="md:col-span-5 flex justify-center">
            <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-lg w-full max-w-[300px] aspect-[4/3] flex items-center justify-center overflow-hidden">
              <img
                src={currentSlide.image}
                alt={lang === 'ar' ? currentSlide.titleAr : currentSlide.titleEn}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>

        {/* Carousel Prev / Next */}
        <button
          type="button"
          onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
          aria-label={lang === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
          className="hidden sm:flex absolute top-1/2 -translate-y-1/2 start-3 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
        >
          {lang === 'ar' ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
        <button
          type="button"
          onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
          aria-label={lang === 'ar' ? 'الشريحة التالية' : 'Next slide'}
          className="hidden sm:flex absolute top-1/2 -translate-y-1/2 end-3 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
        >
          {lang === 'ar' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </button>

        {/* Pill Pagination Dots */}
        <div className="flex items-center justify-center gap-2 pb-4">
          {HERO_SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlideIdx(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Shop by Category Carousel (Matches Screenshots 11-16) */}
      <div>
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              {t.shopByCategory}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {t.shopByCategorySub}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCategories('prev')}
              aria-label={lang === 'ar' ? 'السابق' : 'Previous categories'}
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-purple-500 cursor-pointer"
            >
              {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => scrollCategories('next')}
              aria-label={lang === 'ar' ? 'التالي' : 'Next categories'}
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-purple-500 cursor-pointer"
            >
              {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div
          ref={categoryScrollRef}
          className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth py-1"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="group shrink-0 w-40 sm:w-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-3 shadow-xs hover:shadow-md hover:border-purple-300 dark:hover:border-purple-700 transition-all text-center cursor-pointer"
            >
              <div className="aspect-[4/3] rounded-xl bg-white overflow-hidden flex items-center justify-center p-2 mb-2.5">
                <img
                  src={cat.image}
                  alt={lang === 'ar' ? cat.labelAr : cat.labelEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                />
              </div>
              <span className="block text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
                {lang === 'ar' ? cat.labelAr : cat.labelEn}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Secondary Promo Strip (Matches Screenshots 8 & 9: 20+ Anniversary & Tiny M60e) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className="rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 text-white p-5 flex items-center justify-between gap-4 shadow-sm hover:opacity-95 transition-opacity text-start cursor-pointer"
        >
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-extrabold tabular-nums">20+</span>
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider opacity-95">
                ANNIVERSARY PC ZONE EGYPT
              </span>
            </div>
            <p className="text-sm sm:text-base font-bold">
              {lang === 'ar' ? 'ثقة وضمان — خبرة أكثر من 20 عاماً في مصر' : '20+ Years of Trusted PC Expertise & Warranty'}
            </p>
          </div>
          <span className="shrink-0 px-3 py-1.5 rounded-xl bg-white/20 text-xs font-bold whitespace-nowrap">
            {lang === 'ar' ? 'تصفح العروض' : 'Explore'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectCategory('workstations')}
          className="rounded-2xl bg-gradient-to-r from-red-700 to-rose-600 text-white p-5 flex items-center justify-between gap-4 shadow-sm hover:opacity-95 transition-opacity text-start cursor-pointer"
        >
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-100">
              {lang === 'ar' ? 'أداء فائق للشركات والهندسة' : 'PRO DESKTOPS & WORKSTATIONS'}
            </span>
            <p className="text-lg sm:text-xl font-extrabold">
              {lang === 'ar' ? 'تجميعات ThinkCentre & HP Z' : 'ThinkCentre & HP Z Series'}
            </p>
          </div>
          <div className="shrink-0 w-16 h-12 rounded-xl bg-white p-1 flex items-center justify-center">
            <img
              src="/src/assets/images/desktop_tower_studio_1796425694716.jpg"
              alt="Workstation Tower"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
        </button>
      </div>
    </section>
  );
};
