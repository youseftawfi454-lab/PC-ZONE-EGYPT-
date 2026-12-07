import React, { useState } from 'react';
import { Download, Share2, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  lang: 'ar' | 'en';
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-bold text-white transition-colors shrink-0'
            : 'inline-flex items-center gap-2 rounded-xl border border-[#1CA3EC]/40 bg-[#1CA3EC]/15 hover:bg-[#1CA3EC]/25 px-3 py-2 text-xs font-bold text-[#1CA3EC] dark:text-[#38bdf8] transition-colors shrink-0'
        }
        title={lang === 'ar' ? 'تثبيت تطبيق المتجر على جهازك' : 'Install Store App'}
      >
        <Download className="w-3.5 h-3.5" />
        <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#1CA3EC]/15 text-[#1CA3EC] flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'تثبيت تطبيق المتجر (PWA)' : 'Install Store App (PWA)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {isIOS
                ? lang === 'ar'
                  ? 'في متصفح Safari على الآيفون: اضغط على زر المشاركة (Share) بالأسفل ثم اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                  : 'In Safari on iOS: tap the Share button at the bottom, then choose "Add to Home Screen".'
                : lang === 'ar'
                  ? 'لتثبيت التطبيق على جهازك أو هاتفك: افتح قائمة المتصفح (⋮ أو أيقونة التثبيت في شريط العنوان) ثم اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".'
                  : 'To install this store as an app: open your browser menu (⋮ or address bar install icon) and choose "Install App" or "Add to Home Screen".'}
            </p>
            <div className="flex items-center justify-between pt-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1CA3EC]">
                <Share2 className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'يعمل كتطبيق مستقل مع دعم الإشعارات' : 'Standalone app with push support'}
              </span>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg bg-[#162A45] hover:bg-[#1CA3EC] text-white px-4 py-1.5 text-xs font-bold transition-colors"
              >
                {lang === 'ar' ? 'فهمت' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface AddToHomeScreenNoteProps {
  lang: 'ar' | 'en';
  variant?: 'light' | 'darkDrawer';
}

export const AddToHomeScreenNote: React.FC<AddToHomeScreenNoteProps> = ({ lang, variant = 'light' }) => {
  const { isInstalled, isIOS } = usePWAInstall();

  if (isInstalled) return null;

  const containerClass =
    variant === 'darkDrawer'
      ? 'rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed'
      : 'rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed';

  return (
    <div className={containerClass}>
      <Smartphone className="w-4 h-4 text-[#1CA3EC] dark:text-[#38bdf8] shrink-0 mt-0.5" />
      <span>
        {isIOS
          ? lang === 'ar'
            ? 'لإضافة الموقع للشاشة الرئيسية: اضغط مشاركة ثم "إضافة إلى الشاشة الرئيسية".'
            : 'Tip: Tap Share in Safari and choose "Add to Home Screen".'
          : lang === 'ar'
            ? 'لإضافة الموقع للشاشة الرئيسية: افتح قائمة المتصفح (⋮) واختر "الإضافة إلى الشاشة الرئيسية".'
            : 'Tip: Open your browser menu (⋮) and choose "Add to Home Screen".'}
      </span>
    </div>
  );
};

export const OfflineIndicator: React.FC<{ lang: 'ar' | 'en' }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-4 h-4" />
      <span>
        {lang === 'ar'
          ? 'وضع عدم الاتصال — يتم عرض البيانات المحفوظة'
          : 'Offline Mode — Showing cached store data'}
      </span>
    </div>
  );
};
