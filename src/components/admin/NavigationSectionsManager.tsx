import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  ImagePlus,
  LayoutList,
  Menu,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../../i18n/translations.ts';
import {
  apiFetch,
  type CategoryRecord,
  type HomeSectionConfig,
  type NavMenuItem,
  type SiteSettings,
  type StoreActivityPreset,
  type StorePageRecord,
} from '../../lib/api.ts';
import { applyActivityPreset, DEFAULT_SITE_SETTINGS } from '../../shared/siteConfig.ts';

interface NavigationSectionsManagerProps {
  lang: Lang;
  onConfigChanged?: () => Promise<void> | void;
}

const ACTIVITY_PRESET_CARDS: Array<{
  id: StoreActivityPreset;
  titleAr: string;
  descAr: string;
}> = [
  {
    id: 'full_pc_store',
    titleAr: 'متجر PC شامل (كامل الأقسام + التجميعات)',
    descAr: 'يفعّل اللابتوب والديسكتوب وكروت الشاشة والشاشات والوركستيشن وصانع التجميعات.',
  },
  {
    id: 'laptops_only',
    titleAr: 'متخصص لابتوب وإكسسوارات فقط',
    descAr: 'يُخفي أقسام التجميعات وصانع الـ PC ويركّز على اللابتوب والإكسسوارات.',
  },
  {
    id: 'pc_builds_only',
    titleAr: 'تجميعات وكروت شاشة وقطع هاردوير',
    descAr: 'يفعّل صانع التجميعات الاحترافي وأقسام الهاردوير ويكتم قسم اللابتوب.',
  },
  {
    id: 'import_monitors',
    titleAr: 'متخصص شاشات استيراد وملحقات',
    descAr: 'يعرض أقسام الشاشات والإكسسوارات فقط مع الحفاظ على باقي الأقسام قابلة للتشغيل لاحقاً.',
  },
  {
    id: 'import_desktops',
    titleAr: 'أجهزة ديسكتوب استيراد وشاشات',
    descAr: 'مناسب لمتاجر الأجهزة المكتبية والشاشات والهاردوير المكتبي بدون لابتوب.',
  },
];

const LAYOUT_STYLE_LABELS: Record<NonNullable<HomeSectionConfig['layout_style']>, string> = {
  carousel: 'الشكل 1: شريط عرض أفقي قياسي',
  curved_slider: 'الشكل 2: سلايدر بزاوية منحنية وإطار أزرق',
  style_3_banner: 'الشكل 3: بانر مميز بصورة + عرض منتجات (موصى به لكروت الشاشة)',
  grid: 'الشكل 4: شبكة 4 أعمدة منظمة',
};

export const NavigationSectionsManager: React.FC<NavigationSectionsManagerProps> = ({
  lang,
  onConfigChanged,
}) => {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [pages, setPages] = useState<Array<Pick<StorePageRecord, 'id' | 'slug' | 'title_ar' | 'title_en'>>>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingSecId, setUploadingSecId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [cfgRes, catRes, pageRes] = await Promise.all([
        apiFetch<{ settings: SiteSettings }>('/api/admin/site-settings'),
        apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories'),
        apiFetch<{ pages: StorePageRecord[] }>('/api/admin/pages'),
      ]);
      if (cfgRes?.settings) {
        setSettings({ ...DEFAULT_SITE_SETTINGS, ...cfgRes.settings });
      }
      setCategories(catRes?.categories || []);
      setPages(pageRes?.pages || []);
    } catch (err: any) {
      setErrorMsg(err?.message || (lang === 'ar' ? 'تعذر تحميل إعدادات القوائم.' : 'Failed to load navigation config.'));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApplyPreset = (presetId: StoreActivityPreset) => {
    setSettings((prev) => applyActivityPreset(prev, presetId));
    setStatusMsg('تم تطبيق قالب النشاط في المسودة — اضغط "حفظ الإعدادات" لاعتماده في المتجر.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const normalizedNav = settings.nav_items.map((item, i) => ({ ...item, sort_order: i + 1 }));
      const normalizedSections = settings.home_sections.map((sec, i) => ({ ...sec, sort_order: i + 1 }));
      const payload: SiteSettings = {
        ...settings,
        nav_items: normalizedNav,
        home_sections: normalizedSections,
      };
      const res = await apiFetch<{ settings: SiteSettings }>('/api/admin/site-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (res?.settings) setSettings({ ...DEFAULT_SITE_SETTINGS, ...res.settings });
      setStatusMsg('تم حفظ القوائم وترتيب أقسام الرئيسية وتفعيل/إيقاف صانع التجميعات بنجاح.');
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const moveNavItem = (idx: number, dir: -1 | 1) => {
    setSettings((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.nav_items.length) return prev;
      const list = [...prev.nav_items];
      const [item] = list.splice(idx, 1);
      list.splice(nextIdx, 0, item);
      return { ...prev, nav_items: list };
    });
  };

  const updateNavItem = (idx: number, patch: Partial<NavMenuItem>) => {
    setSettings((prev) => ({
      ...prev,
      nav_items: prev.nav_items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const addNavItem = () => {
    const newItem: NavMenuItem = {
      id: `nav-${Date.now()}`,
      type: 'category',
      target: categories[0]?.slug || 'laptops',
      label_ar: categories[0]?.name_ar || 'عنصر قائمة جديد',
      label_en: categories[0]?.name_en || 'New Menu Item',
      visible: true,
      sort_order: settings.nav_items.length + 1,
    };
    setSettings((prev) => ({ ...prev, nav_items: [...prev.nav_items, newItem] }));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    setSettings((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.home_sections.length) return prev;
      const list = [...prev.home_sections];
      const [item] = list.splice(idx, 1);
      list.splice(nextIdx, 0, item);
      return { ...prev, home_sections: list };
    });
  };

  const updateSection = (idx: number, patch: Partial<HomeSectionConfig>) => {
    setSettings((prev) => ({
      ...prev,
      home_sections: prev.home_sections.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec)),
    }));
  };

  const addCategoryShowcaseSection = () => {
    const firstCat = categories[0];
    const newSec: HomeSectionConfig = {
      id: `sec-cat-${Date.now()}`,
      kind: 'category_showcase',
      title_ar: firstCat ? firstCat.name_ar : 'قسم تصنيف جديد',
      title_en: firstCat ? firstCat.name_en : 'New Category Showcase',
      subtitle_ar: 'اكتشف أحدث المنتجات المختارة في هذا القسم',
      subtitle_en: 'Explore featured products in this category',
      category_slug: firstCat?.slug || 'vga',
      layout_style: 'style_3_banner',
      banner_image_url: firstCat?.image_url || '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
      visible: true,
      sort_order: settings.home_sections.length + 1,
    };
    setSettings((prev) => ({ ...prev, home_sections: [...prev.home_sections, newSec] }));
  };

  const handleUploadSectionBanner = async (
    e: React.ChangeEvent<HTMLInputElement>,
    idx: number,
    secId: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSecId(secId);
    setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiFetch<{ imageUrl: string }>('/api/admin/upload-image', {
        method: 'POST',
        body: formData,
      });
      if (res?.imageUrl) {
        updateSection(idx, { banner_image_url: res.imageUrl });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل رفع الصورة.');
    } finally {
      setUploadingSecId(null);
      e.target.value = '';
    }
  };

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

      {/* Activity Presets & PC Builder Toggle */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0099E5]" />
              <span>نشاط المتجر الجاهز وصانع التجميعات (PC Builder)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              اختر نشاط المتجر لضبط القوائم والأقسام تلقائياً بضغطة واحدة، أو تحكم في كل قسم يدوياً بالأسفل.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ACTIVITY_PRESET_CARDS.map((preset) => {
            const active = settings.store_activity === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                className={`text-start rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? 'border-[#0099E5] bg-sky-50/70 dark:bg-sky-950/30 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-[#0099E5]/60'
                }`}
              >
                <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                  <span>{preset.titleAr}</span>
                  {active && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#0099E5] text-white">نشط</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{preset.descAr}</p>
              </button>
            );
          })}
        </div>

        {/* PC Builder Toggle Card */}
        <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#162A45] text-[#1CA3EC] flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                تفعيل ميزة &quot;صانع التجميعات (PC Builder)&quot;
              </div>
              <div className="text-xs text-slate-500">
                عند الإيقاف، يختفي زر وبانر صانع التجميعات من الهيدر والصفحة الرئيسية والفوتر (مثالي لمتاجر اللابتوب أو الاستيراد فقط).
              </div>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.pc_builder_enabled !== false}
              onChange={(e) => setSettings((p) => ({ ...p, pc_builder_enabled: e.target.checked }))}
              className="w-4 h-4 accent-[#0099E5]"
            />
            <span>{settings.pc_builder_enabled !== false ? 'مفعّل بالمتجر' : 'معطّل حالياً'}</span>
          </label>
        </div>
      </div>

      {/* Header Navigation Items */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Menu className="w-4 h-4 text-[#0099E5]" />
            <span>روابط القائمة العلوية في الهيدر ({settings.nav_items.length})</span>
          </h3>
          <button
            type="button"
            onClick={addNavItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة رابط قائمة</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {settings.nav_items.map((item, idx) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
            >
              <div className="md:col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.visible}
                  onChange={(e) => updateNavItem(idx, { visible: e.target.checked })}
                  className="w-4 h-4 accent-[#0099E5]"
                />
                <select
                  value={item.type}
                  onChange={(e) => updateNavItem(idx, { type: e.target.value as NavMenuItem['type'] })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-bold"
                >
                  <option value="category">تصنيف</option>
                  <option value="page">صفحة مخصصة</option>
                  <option value="pc_builder">صانع التجميعات</option>
                  <option value="all_products">كل المنتجات</option>
                </select>
              </div>

              <div className="md:col-span-3">
                {item.type === 'category' ? (
                  <select
                    value={item.target}
                    onChange={(e) => updateNavItem(idx, { target: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name_ar} (/category/{c.slug})
                      </option>
                    ))}
                  </select>
                ) : item.type === 'page' ? (
                  <select
                    value={item.target}
                    onChange={(e) => updateNavItem(idx, { target: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    {pages.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.title_ar} (/page/{p.slug})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    dir="ltr"
                    value={item.target}
                    onChange={(e) => updateNavItem(idx, { target: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-start"
                  />
                )}
              </div>

              <div className="md:col-span-3">
                <input
                  type="text"
                  value={item.label_ar}
                  onChange={(e) => updateNavItem(idx, { label_ar: e.target.value })}
                  placeholder="الاسم بالعربي"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold"
                />
              </div>

              <div className="md:col-span-2">
                <input
                  type="text"
                  dir="ltr"
                  value={item.label_en}
                  onChange={(e) => updateNavItem(idx, { label_en: e.target.value })}
                  placeholder="English Label"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-start"
                />
              </div>

              <div className="md:col-span-2 flex items-center justify-end gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveNavItem(idx, -1)}
                  aria-label="لأعلى"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === settings.nav_items.length - 1}
                  onClick={() => moveNavItem(idx, 1)}
                  aria-label="لأسفل"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((p) => ({
                      ...p,
                      nav_items: p.nav_items.filter((_, j) => j !== idx),
                    }))
                  }
                  aria-label="حذف"
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Homepage Sections Builder */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <LayoutList className="w-4 h-4 text-[#0099E5]" />
              <span>أقسام الصفحة الرئيسية وأشكال عرض التصنيفات ({settings.home_sections.length})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يمكنك إظهار/إخفاء أي قسم، إعادة ترتيبه، أو اختيار &quot;الشكل رقم 3&quot; لعرض كروت الشاشة أو أي تصنيف ببنر احترافي.
            </p>
          </div>
          <button
            type="button"
            onClick={addCategoryShowcaseSection}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة قسم تصنيف للرئيسية</span>
          </button>
        </div>

        <div className="space-y-3">
          {settings.home_sections.map((sec, idx) => (
            <div
              key={sec.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sec.visible}
                    onChange={(e) => updateSection(idx, { visible: e.target.checked })}
                    className="w-4 h-4 accent-[#0099E5]"
                  />
                  <span>{sec.title_ar}</span>
                  <span className="text-[11px] font-mono text-slate-400">({sec.kind})</span>
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    aria-label="تحريك القسم لأعلى"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === settings.home_sections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    aria-label="تحريك القسم لأسفل"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {sec.kind === 'category_showcase' && (
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((p) => ({
                          ...p,
                          home_sections: p.home_sections.filter((_, j) => j !== idx),
                        }))
                      }
                      aria-label="حذف القسم"
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {sec.kind === 'category_showcase' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">عنوان القسم (عربي)</label>
                    <input
                      type="text"
                      value={sec.title_ar}
                      onChange={(e) => updateSection(idx, { title_ar: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">التصنيف المرتبط</label>
                    <select
                      value={sec.category_slug || ''}
                      onChange={(e) => updateSection(idx, { category_slug: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    >
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name_ar} ({c.slug})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">شكل العرض (Layout Style)</label>
                    <select
                      value={sec.layout_style || 'carousel'}
                      onChange={(e) =>
                        updateSection(idx, { layout_style: e.target.value as HomeSectionConfig['layout_style'] })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    >
                      {(Object.keys(LAYOUT_STYLE_LABELS) as NonNullable<HomeSectionConfig['layout_style']>[]).map(
                        (styleKey) => (
                          <option key={styleKey} value={styleKey}>
                            {LAYOUT_STYLE_LABELS[styleKey]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">صورة البانر (للشكل رقم 3)</label>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162A45] text-white text-[11px] font-bold cursor-pointer shrink-0">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{uploadingSecId === sec.id ? '...' : 'رفع'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadSectionBanner(e, idx, sec.id)}
                        />
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={sec.banner_image_url || ''}
                        onChange={(e) => updateSection(idx, { banner_image_url: e.target.value })}
                        placeholder="/uploads/..."
                        className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-start"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ القوائم وأقسام الرئيسية'}</span>
        </button>
      </div>
    </form>
  );
};
