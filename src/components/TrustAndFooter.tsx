import React, { useState } from 'react';
import {
  ArrowUp,
  Award,
  CheckCircle2,
  Cpu,
  Mail,
  MapPin,
  Microscope,
  Phone,
  Truck,
  Wrench,
} from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';
import type { ProductCategory } from '../shared/catalogLogic.ts';

interface TrustAndFooterProps {
  lang: Lang;
  onSelectCategory: (cat: ProductCategory | 'all') => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenPCBuilder?: () => void;
}

interface BrandItem {
  name: string;
  category: ProductCategory;
  logoSrc: string;
}

const BRANDS: BrandItem[] = [
  { name: 'Lenovo', category: 'laptops', logoSrc: '/brands/lenovo.png' },
  { name: 'Dell', category: 'desktops', logoSrc: '/brands/dell.png' },
  { name: 'HP', category: 'workstations', logoSrc: '/brands/hp.png' },
  { name: 'ASUS', category: 'laptops', logoSrc: '/brands/asus.png' },
  { name: 'MSI', category: 'hardware', logoSrc: '/brands/msi.png' },
  { name: 'Western Digital', category: 'hardware', logoSrc: '/brands/wd.png' },
  { name: 'Lexar', category: 'hardware', logoSrc: '/brands/lexar.png' },
  { name: 'Logitech', category: 'accessories', logoSrc: '/brands/logitech.jpeg' },
];

export const TrustAndFooter: React.FC<TrustAndFooterProps> = ({
  lang,
  onSelectCategory,
  onOpenAuth,
  onOpenCart,
  onOpenWishlist,
  onOpenPCBuilder,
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
    <div className="mt-16 space-y-16">
      {/* Why Choose PC Zone Store */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#162A45] dark:text-white">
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
              color: 'text-[#0099E5] bg-[#EEF6FC] dark:bg-sky-950/40',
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
              color: 'text-[#162A45] dark:text-[#38bdf8] bg-slate-100 dark:bg-slate-800',
              titleAr: 'أسعار تنافسية',
              titleEn: 'Competitive Pricing',
              descAr: 'أفضل الأسعار مع ضمان الجودة والموثوقية',
              descEn: 'Transparent EGP pricing backed by real warranty coverage',
            },
          ].map((item) => (
            <div
              key={item.titleEn}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs p-6 text-center space-y-3"
            >
              <div className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${item.color}`}>
                <item.icon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-[#162A45] dark:text-white">
                {lang === 'ar' ? item.titleAr : item.titleEn}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'ar' ? item.descAr : item.descEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Official Shop by Brand Strip */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#162A45] dark:text-white text-center mb-5">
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
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1CA3EC] p-3 text-center flex flex-col items-center justify-between gap-2 group transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md h-24"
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

      {/* Newsletter Box */}
      <section className="max-w-3xl mx-auto px-3 sm:px-6">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-4 shadow-xs">
          <h3 className="text-base sm:text-lg font-extrabold text-[#162A45] dark:text-white">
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
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#1CA3EC]"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-bold transition-colors cursor-pointer"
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
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#1CA3EC]"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {t.subscribe}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Separated Dark Slate/Navy Footer Container (Exact Sigma Screenshot 4 Structure) */}
      <footer id="store-footer" className="mt-16 max-w-7xl mx-auto px-3 sm:px-6 pb-8">
        <div className="rounded-3xl bg-[#2C3545] dark:bg-[#111A2B] text-white overflow-hidden shadow-xl">
          {/* Top Subtle Arched Header Band with Centered White PC Zone Store Logo */}
          <div className="bg-[#343F52] dark:bg-[#162338] px-6 pt-9 pb-7 flex flex-col items-center text-center rounded-b-[45%] border-b border-white/10">
            <div className="inline-flex items-center gap-3">
              <span className="w-11 h-11 rounded-full bg-gradient-to-br from-[#1CA3EC] to-[#162A45] flex items-center justify-center shadow-md ring-2 ring-white/20">
                <Cpu className="w-6 h-6 text-white" />
              </span>
              <span className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                PC <span className="text-[#1CA3EC]">Zone</span> Store
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-md">
              {lang === 'ar'
                ? 'متخصصون في أجهزة الكمبيوتر واللابتوب والتجميعات الاحترافية في مصر'
                : 'Your Trusted Destination for Custom PCs, Laptops & Pro Hardware in Egypt'}
            </p>
          </div>

          {/* Footer Columns / Stacked Sections */}
          <div className="px-6 py-9 sm:px-10 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
              <div className="space-y-3 text-center sm:text-start">
                <h4 className="font-extrabold text-white text-base">
                  {lang === 'ar' ? 'تواصل معنا' : 'Contact'}
                </h4>
                <ul className="space-y-2.5 text-slate-200 text-xs sm:text-sm">
                  <li className="flex items-center justify-center sm:justify-start gap-2">
                    <MapPin className="w-4 h-4 text-[#1CA3EC] shrink-0" />
                    <span>{lang === 'ar' ? 'القاهرة — جمهورية مصر العربية' : 'Cairo, Egypt — Nationwide Delivery'}</span>
                  </li>
                  <li className="flex items-center justify-center sm:justify-start gap-2">
                    <Phone className="w-4 h-4 text-[#1CA3EC] shrink-0" />
                    <span dir="ltr">+20 100 000 0000</span>
                  </li>
                  <li className="flex items-center justify-center sm:justify-start gap-2">
                    <Mail className="w-4 h-4 text-[#1CA3EC] shrink-0" />
                    <span>support@pczonestore.com</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 text-center sm:text-start">
                <h4 className="font-extrabold text-white text-base">
                  {lang === 'ar' ? 'المساعدة والدعم' : 'Help & Support'}
                </h4>
                <ul className="space-y-2 text-slate-200 text-xs sm:text-sm">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('all');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-[#1CA3EC] transition-colors cursor-pointer"
                    >
                      <span className="text-[#1CA3EC] me-1">›</span>
                      {lang === 'ar' ? 'جميع المنتجات' : 'Store Catalog'}
                    </button>
                  </li>
                  {onOpenPCBuilder && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenPCBuilder}
                        className="hover:text-[#1CA3EC] transition-colors cursor-pointer"
                      >
                        <span className="text-[#1CA3EC] me-1">›</span>
                        {lang === 'ar' ? 'صانع التجميعات' : 'Build Your PC'}
                      </button>
                    </li>
                  )}
                  <li>
                    <span>
                      <span className="text-[#1CA3EC] me-1">›</span>
                      {lang === 'ar' ? 'سياسة الضمان والاستبدال' : 'Warranty & Return Policy'}
                    </span>
                  </li>
                  <li>
                    <span>
                      <span className="text-[#1CA3EC] me-1">›</span>
                      {lang === 'ar' ? 'سياسة الشحن السريع' : 'Egypt Shipping Policy'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 text-center sm:text-start">
                <h4 className="font-extrabold text-white text-base">
                  {lang === 'ar' ? 'حسابي' : 'My Account'}
                </h4>
                <ul className="space-y-2 text-slate-200 text-xs sm:text-sm">
                  <li>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="hover:text-[#1CA3EC] transition-colors cursor-pointer"
                    >
                      <span className="text-[#1CA3EC] me-1">›</span>
                      {lang === 'ar' ? 'الملف الشخصي وطلباتي' : 'My Profile & Orders'}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenWishlist}
                      className="hover:text-[#1CA3EC] transition-colors cursor-pointer"
                    >
                      <span className="text-[#1CA3EC] me-1">›</span>
                      {lang === 'ar' ? 'المفضلة' : 'Wishlist'}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="hover:text-[#1CA3EC] transition-colors cursor-pointer"
                    >
                      <span className="text-[#1CA3EC] me-1">›</span>
                      {lang === 'ar' ? 'سلة التسوق' : 'Shopping Cart'}
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 text-center sm:text-start">
                <h4 className="font-extrabold text-white text-base">
                  {lang === 'ar' ? 'الأقسام الرئيسية' : 'Top Categories'}
                </h4>
                <ul className="space-y-2 text-slate-200 text-xs sm:text-sm">
                  {CATEGORIES.slice(0, 4).map((cat) => (
                    <li key={cat.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="hover:text-[#1CA3EC] transition-colors cursor-pointer"
                      >
                        <span className="text-[#1CA3EC] me-1">›</span>
                        {lang === 'ar' ? cat.labelAr : cat.labelEn}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* ^ Scroll to top */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex flex-col items-center gap-1 px-5 py-2 rounded-xl text-xs font-bold text-slate-200 hover:text-[#1CA3EC] hover:bg-white/5 transition-colors cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
                <span>{lang === 'ar' ? 'العودة للأعلى' : 'Scroll to top'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clean Bottom Copyright & Accepted Payments Bar */}
        <div className="pt-6 px-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center flex-wrap justify-center gap-2 font-bold">
            <span className="text-slate-700 dark:text-slate-300">
              {lang === 'ar' ? 'طرق الدفع المعتمدة:' : 'Accepted Payments:'}
            </span>
            <span className="px-3 py-1 rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-[#162A45] dark:text-sky-300">
              InstaPay
            </span>
            <span className="px-3 py-1 rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-[#0099E5] dark:text-sky-300">
              Visa &amp; Mastercard
            </span>
            <span className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
              {lang === 'ar' ? 'الدفع عند الاستلام' : 'Cash on Delivery'}
            </span>
          </div>

          <div className="font-semibold text-center text-slate-700 dark:text-slate-300">
            © {new Date().getFullYear()} PC Zone Store. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};
