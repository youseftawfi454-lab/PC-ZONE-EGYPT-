import React from 'react';
import { Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface AddToHomeScreenNoteProps {
  lang: 'ar' | 'en';
}

export const AddToHomeScreenNote: React.FC<AddToHomeScreenNoteProps> = ({ lang }) => {
  const { isInstalled, isIOS } = usePWAInstall();

  if (isInstalled) return null;

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <Smartphone className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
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
