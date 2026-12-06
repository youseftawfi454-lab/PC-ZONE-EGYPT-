import React from 'react';
import { Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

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
