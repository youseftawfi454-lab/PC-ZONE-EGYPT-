import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Globe,
  ImagePlus,
  Palette,
  Phone,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import type { Lang } from '../../i18n/translations.ts';
import { apiFetch, type SiteSettings } from '../../lib/api.ts';
import { DEFAULT_SITE_SETTINGS } from '../../shared/siteConfig.ts';

interface SiteSettingsManagerProps {
  lang: Lang;
  onConfigChanged?: () => Promise<void> | void;
}

type LogoSlotKey =
  | 'logo_desktop_light'
  | 'logo_desktop_dark'
  | 'logo_mobile_light'
  | 'logo_mobile_dark';

export const SiteSettingsManager: React.FC<SiteSettingsManagerProps> = ({
  lang,
  onConfigChanged,
}) => {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<LogoSlotKey | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/admin/site-settings');
      if (res?.settings) {
        setSettings({ ...DEFAULT_SITE_SETTINGS, ...res.settings });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (lang === 'ar' ? 'تعذر تحميل إعدادات الموقع.' : 'Failed to load settings.'));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>, slot: LogoSlotKey) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slot);
    setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiFetch<{ imageUrl: string }>('/api/admin/upload-image', {
        method: 'POST',
        body: formData,
      });
      if (res?.imageUrl) {
        setSettings((prev) => ({ ...prev, [slot]: res.imageUrl }));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل رفع الشعار.');
    } finally {
      setUploadingSlot(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/admin/site-settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      if (res?.settings) setSettings({ ...DEFAULT_SITE_SETTINGS, ...res.settings });
      setStatusMsg('تم حفظ هوية المتجر والألوان والشعارات وإعدادات SEO بنجاح.');
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestPush = async () => {
    setTestingPush(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiFetch('/api/admin/push/test', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: `إشعار تجريبي — ${settings.store_name_ar || 'PC Zone Store'}`,
          bodyAr: 'منظومة Web Push متصلة وتعمل بنجاح بين المتجر ولوحة الإدارة.',
        }),
      });
      setStatusMsg('تم إرسال إشعار الويب التجريبي بنجاح.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إرسال الإشعار التجريبي.');
    } finally {
      setTestingPush(false);
    }
  };

  const LOGO_SLOTS: Array<{ key: LogoSlotKey; label: string; hint: string }> = [
    { key: 'logo_desktop_light', label: 'شعار الديسكتوب (الوضع النهاري)', hint: 'يظهر في الهيدر على الشاشات الكبيرة' },
    { key: 'logo_desktop_dark', label: 'شعار الديسكتوب (الوضع الداكن)', hint: 'يظهر عند تفعيل الثيم الداكن' },
    { key: 'logo_mobile_light', label: 'شعار الموبايل (الوضع النهاري)', hint: 'شعار مختصر لشاشات الهاتف' },
    { key: 'logo_mobile_dark', label: 'شعار الموبايل (الوضع الداكن)', hint: 'شعار الهاتف في الوضع الليلي' },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </span>
          <button type="button" onClick={() => setStatusMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Store Identity & Theme Colors */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#0099E5]" />
            <span>الهوية البصرية واسم المتجر والألوان</span>
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSendTestPush}
              disabled={testingPush}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs font-bold text-[#0099E5] cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>{testingPush ? 'جاري الإرسال...' : 'إرسال إشعار ويب تجريبي'}</span>
            </button>
            <button
              type="button"
              onClick={loadSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">اسم المتجر (عربي) *</label>
            <input
              type="text"
              required
              value={settings.store_name_ar}
              onChange={(e) => setSettings((p) => ({ ...p, store_name_ar: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اسم المتجر (إنجليزي) *</label>
            <input
              type="text"
              required
              dir="ltr"
              value={settings.store_name_en}
              onChange={(e) => setSettings((p) => ({ ...p, store_name_en: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-bold text-start"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الشعار اللفظي / الوصف المختصر (عربي)</label>
            <input
              type="text"
              value={settings.tagline_ar}
              onChange={(e) => setSettings((p) => ({ ...p, tagline_ar: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الشعار اللفظي (إنجليزي)</label>
            <input
              type="text"
              dir="ltr"
              value={settings.tagline_en}
              onChange={(e) => setSettings((p) => ({ ...p, tagline_en: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          <div>
            <label className="block text-xs font-bold mb-1">اللون الأساسي (Primary)</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.primary_color}
                onChange={(e) => setSettings((p) => ({ ...p, primary_color: e.target.value }))}
                className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
              />
              <input
                type="text"
                dir="ltr"
                value={settings.primary_color}
                onChange={(e) => setSettings((p) => ({ ...p, primary_color: e.target.value }))}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-start"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">لون التمييز (Accent)</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.accent_color}
                onChange={(e) => setSettings((p) => ({ ...p, accent_color: e.target.value }))}
                className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
              />
              <input
                type="text"
                dir="ltr"
                value={settings.accent_color}
                onChange={(e) => setSettings((p) => ({ ...p, accent_color: e.target.value }))}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-start"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">اللون الثانوي (Secondary)</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.secondary_color}
                onChange={(e) => setSettings((p) => ({ ...p, secondary_color: e.target.value }))}
                className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
              />
              <input
                type="text"
                dir="ltr"
                value={settings.secondary_color}
                onChange={(e) => setSettings((p) => ({ ...p, secondary_color: e.target.value }))}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-start"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4 Logos */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          الشعارات الأربعة للمتجر (ديسكتوب وموبايل — نهاري وداكن)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LOGO_SLOTS.map((slot) => (
            <div
              key={slot.key}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5 space-y-2.5"
            >
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">{slot.label}</div>
                <div className="text-[11px] text-slate-500">{slot.hint}</div>
              </div>
              <div className="flex items-center gap-2.5">
                {settings[slot.key] ? (
                  <img
                    src={settings[slot.key]}
                    alt={slot.label}
                    className="w-16 h-10 object-contain rounded-lg bg-white border border-slate-200 p-1 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-10 rounded-lg bg-slate-200/70 dark:bg-slate-700 flex items-center justify-center text-[10px] text-slate-500 shrink-0">
                    تلقائي
                  </div>
                )}
                <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer shrink-0">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingSlot === slot.key ? 'رفع...' : 'رفع'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadLogo(e, slot.key)}
                  />
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={settings[slot.key]}
                  onChange={(e) => setSettings((p) => ({ ...p, [slot.key]: e.target.value }))}
                  placeholder="/uploads/..."
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-start"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SEO & Contact */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#0099E5]" />
            <span>إعدادات محركات البحث (SEO)</span>
          </h3>
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الصفحة الرئيسي (عربي)</label>
            <input
              type="text"
              value={settings.seo_title_ar}
              onChange={(e) => setSettings((p) => ({ ...p, seo_title_ar: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الصفحة الرئيسي (إنجليزي)</label>
            <input
              type="text"
              dir="ltr"
              value={settings.seo_title_en}
              onChange={(e) => setSettings((p) => ({ ...p, seo_title_en: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الوصف في جوجل (Meta Description AR)</label>
            <textarea
              rows={2}
              value={settings.seo_description_ar}
              onChange={(e) => setSettings((p) => ({ ...p, seo_description_ar: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الوصف بالإنجليزية (Meta Description EN)</label>
            <textarea
              rows={2}
              dir="ltr"
              value={settings.seo_description_en}
              onChange={(e) => setSettings((p) => ({ ...p, seo_description_en: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الكلمات المفتاحية (Keywords)</label>
            <input
              type="text"
              dir="ltr"
              value={settings.seo_keywords}
              onChange={(e) => setSettings((p) => ({ ...p, seo_keywords: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#0099E5]" />
            <span>بيانات التواصل وروابط السوشيال</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">رقم الهاتف</label>
              <input
                type="text"
                dir="ltr"
                value={settings.contact_phone}
                onChange={(e) => setSettings((p) => ({ ...p, contact_phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">رقم الواتساب (دولي بدون +)</label>
              <input
                type="text"
                dir="ltr"
                value={settings.whatsapp_number}
                onChange={(e) => setSettings((p) => ({ ...p, whatsapp_number: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-start"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">البريد الإلكتروني للدعم</label>
              <input
                type="email"
                dir="ltr"
                value={settings.contact_email}
                onChange={(e) => setSettings((p) => ({ ...p, contact_email: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">العنوان (عربي)</label>
              <input
                type="text"
                value={settings.contact_address_ar}
                onChange={(e) => setSettings((p) => ({ ...p, contact_address_ar: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">العنوان (إنجليزي)</label>
              <input
                type="text"
                dir="ltr"
                value={settings.contact_address_en}
                onChange={(e) => setSettings((p) => ({ ...p, contact_address_en: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">فيسبوك</label>
              <input
                type="url"
                dir="ltr"
                value={settings.facebook_url}
                onChange={(e) => setSettings((p) => ({ ...p, facebook_url: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">إنستجرام</label>
              <input
                type="url"
                dir="ltr"
                value={settings.instagram_url}
                onChange={(e) => setSettings((p) => ({ ...p, instagram_url: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">يوتيوب</label>
              <input
                type="url"
                dir="ltr"
                value={settings.youtube_url}
                onChange={(e) => setSettings((p) => ({ ...p, youtube_url: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تليجرام</label>
              <input
                type="url"
                dir="ltr"
                value={settings.telegram_url}
                onChange={(e) => setSettings((p) => ({ ...p, telegram_url: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ جميع إعدادات الهوية والموقع'}</span>
        </button>
      </div>
    </form>
  );
};
