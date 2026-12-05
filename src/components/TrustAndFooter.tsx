import React, { useState } from 'react';
import { Award, CheckCircle2, Microscope, Truck, Wrench } from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';
import type { ProductCategory } from '../shared/catalogLogic.ts';

interface TrustAndFooterProps {
  lang: Lang;
  onSelectCategory: (cat: ProductCategory | 'all') => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
}

interface BrandItem {
  name: string;
  category: ProductCategory;
  logoSrc: string;
}

const BRANDS: BrandItem[] = [
  {
    name: 'Lenovo',
    category: 'laptops',
    logoSrc: '/brands/lenovo.png',
  },
  {
    name: 'Dell',
    category: 'desktops',
    logoSrc: '/brands/dell.png',
  },
  {
    name: 'HP',
    category: 'workstations',
    logoSrc: '/brands/hp.png',
  },
  {
    name: 'ASUS',
    category: 'laptops',
    logoSrc: '/brands/asus.png',
  },
  {
    name: 'MSI',
    category: 'hardware',
    logoSrc: '/brands/msi.png',
  },
  {
    name: 'Western Digital',
    category: 'hardware',
    logoSrc: '/brands/wd.png',
  },
  {
    name: 'Lexar',
    category: 'hardware',
    logoSrc: '/brands/lexar.png',
  },
  {
    name: 'Logitech',
    category: 'accessories',
    logoSrc: '/brands/logitech.jpeg',
  },
];

export const TrustAndFooter: React.FC<TrustAndFooterProps> = ({
  lang,
  onSelectCategory,
  onOpenAuth,
  onOpenCart,
  onOpenWishlist,
}) => {
  const t = TEXT[lang];
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [subNotice, setSubNotice] = useState('');
  const [subError, setSubError] = useState('');

  const handleSubscribe = async (contactType: 'whatsapp' | 'email', contactValue: string) => {
    setSubNotice('');
    setSubError('');
    try {
      await apiFetch('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ contactType, contactValue }),
      });
      setSubNotice(t.subscribedSuccess);
      if (contactType === 'whatsapp') setWhatsapp('');
      else setEmail('');
    } catch (err: any) {
      setSubError(err.message || 'Subscription failed');
    }
  };

  return (
    <div className="mt-14 space-y-14">
      {/* Why Choose Us (Matches Screenshot 17) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t.whyChooseTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.whyChooseSub}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Wrench,
              color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40',
              titleAr: 'تجميع احترافي',
              titleEn: 'Pro Assembly',
              descAr: 'فريق متخصص يضمن تجميع الأجهزة بأعلى معايير الجودة',
              descEn: 'Specialized hardware engineers assembling every rig with care',
            },
            {
              icon: Microscope,
              color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/40',
              titleAr: 'اختبار شامل',
              titleEn: 'Full Diagnostics',
              descAr: 'كل جهاز يخضع لاختبار دقيق قبل التسليم',
              descEn: 'Every PC and laptop undergoes thorough stress testing before shipping',
            },
            {
              icon: Truck,
              color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40',
              titleAr: 'توصيل سريع',
              titleEn: 'Fast Egypt Delivery',
              descAr: 'نوصل لجميع أنحاء مصر في أسرع وقت',
              descEn: 'Reliable courier delivery to Cairo, Giza, Alexandria & all governorates',
            },
            {
              icon: Award,
              color: 'text-purple-700 bg-purple-50 dark:bg-purple-950/40',
              titleAr: 'أسعار تنافسية',
              titleEn: 'Competitive Pricing',
              descAr: 'أفضل الأسعار مع ضمان الجودة والموثوقية',
              descEn: 'Transparent EGP pricing backed by real warranty coverage',
            },
          ].map((item) => (
            <div
              key={item.titleEn}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-xs p-6 text-center space-y-3"
            >
              <div
                className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${item.color}`}
              >
                <item.icon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {lang === 'ar' ? item.titleAr : item.titleEn}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'ar' ? item.descAr : item.descEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Shop by Brand Strip (Matches Screenshot 12 with Inline SVG Brand Logos) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white text-center mb-5">
          {t.shopByBrand}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {BRANDS.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => {
                onSelectCategory(item.category);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500 dark:hover:border-purple-600 p-3 text-center flex flex-col items-center justify-between gap-2 group transition-all duration-200 cursor-pointer shadow-2xs hover:shadow-md h-24"
            >
              <div className="w-12 h-12 flex items-center justify-center shrink-0">
                <img
                  src={item.logoSrc}
                  alt={item.name}
                  className="max-h-full max-w-full object-contain transition-transform group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate w-full">
                {item.name}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Newsletter + Footer (Matches Screenshots 12 & 3) */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pt-10 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          {/* Newsletter Box */}
          <div className="max-w-xl mx-auto text-center space-y-4">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {t.newsletterTitle}
            </h3>

            {subNotice && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
                <span>{subNotice}</span>
              </div>
            )}
            {subError && <div className="text-xs font-bold text-rose-600">{subError}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubscribe('whatsapp', whatsapp);
                }}
                className="space-y-2"
              >
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder={t.whatsappPlaceholder}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold cursor-pointer"
                >
                  {t.subscribe}
                </button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubscribe('email', email);
                }}
                className="space-y-2"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold cursor-pointer"
                >
                  {t.subscribe}
                </button>
              </form>
            </div>
          </div>

          {/* Footer Columns */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-slate-100 dark:border-slate-800 text-sm">
            <div className="space-y-2.5">
              <h4 className="font-extrabold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'روابط سريعة' : 'Quick Links'}
              </h4>
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 text-xs sm:text-sm">
                <li>
                  <button type="button" onClick={() => onSelectCategory('all')} className="hover:text-purple-700 cursor-pointer">
                    {t.home}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenWishlist} className="hover:text-purple-700 cursor-pointer">
                    {t.wishlist}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenCart} className="hover:text-purple-700 cursor-pointer">
                    {t.cart}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenAuth} className="hover:text-purple-700 cursor-pointer">
                    {t.myAccount}
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-extrabold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'المنتجات' : 'Categories'}
              </h4>
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 text-xs sm:text-sm">
                {CATEGORIES.slice(0, 5).map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.id)}
                      className="hover:text-purple-700 cursor-pointer"
                    >
                      {lang === 'ar' ? cat.labelAr : cat.labelEn}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-extrabold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'السياسات والضمان' : 'Store Policies'}
              </h4>
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 text-xs sm:text-sm">
                <li>{lang === 'ar' ? 'سياسة الضمان والاستبدال' : 'Warranty & Replacement'}</li>
                <li>{lang === 'ar' ? 'سياسة الشحن لجميع المحافظات' : 'Egypt Shipping Policy'}</li>
                <li>{lang === 'ar' ? 'فحص الأجهزة قبل الاستلام' : 'On-Delivery Inspection'}</li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-extrabold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'الدعم والفرع' : 'Support & Location'}
              </h4>
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 text-xs sm:text-sm">
                <li>{lang === 'ar' ? 'القاهرة — مصر' : 'Cairo, Egypt'}</li>
                <li>{lang === 'ar' ? 'دعم فني مباشر عبر الموقع' : 'Live Support Chat Available'}</li>
                <li>{lang === 'ar' ? 'شحن لجميع المحافظات' : 'Nationwide Egypt Delivery'}</li>
              </ul>
            </div>
          </div>

          {/* Egyptian Payment Badges & Copyright */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center flex-wrap justify-center gap-2 font-bold">
              <span className="text-slate-700 dark:text-slate-300">
                {lang === 'ar' ? 'نقبل الدفع بـ:' : 'Accepted Payments:'}
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300">
                InstaPay
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                Vodafone Cash
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                Etisalat Cash
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300">
                Orange Cash
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                {lang === 'ar' ? 'الدفع عند الاستلام' : 'Cash on Delivery'}
              </span>
            </div>

            <div>© {new Date().getFullYear()} PC Zone Egypt. All rights reserved.</div>
          </div>
        </div>
      </footer>
    </div>
  );
};
