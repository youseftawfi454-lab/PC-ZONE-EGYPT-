import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FolderTree,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../../i18n/translations.ts';
import { apiFetch, type CategoryRecord } from '../../lib/api.ts';
import { normalizeCategorySlug } from '../../shared/siteConfig.ts';

interface CategoriesManagerProps {
  lang: Lang;
  onConfigChanged?: () => Promise<void> | void;
}

export const CategoriesManager: React.FC<CategoriesManagerProps> = ({
  lang,
  onConfigChanged,
}) => {
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [catNameAr, setCatNameAr] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catFilterCategory, setCatFilterCategory] = useState('');
  const [catFilterKeywords, setCatFilterKeywords] = useState('');
  const [catShowInNav, setCatShowInNav] = useState(true);
  const [catIsActive, setCatIsActive] = useState(true);
  const [catSortOrder, setCatSortOrder] = useState('10');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories');
      setCategories(Array.isArray(res?.categories) ? res.categories : []);
    } catch (err: any) {
      setErrorMsg(
        err?.message || (lang === 'ar' ? 'تعذر تحميل التصنيفات.' : 'Failed to load categories.')
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatNameAr('');
    setCatNameEn('');
    setCatSlug('');
    setCatImageUrl('');
    setCatFilterCategory('');
    setCatFilterKeywords('');
    setCatShowInNav(true);
    setCatIsActive(true);
    setCatSortOrder('10');
  };

  const startEditCategory = (cat: CategoryRecord) => {
    setEditingCatId(cat.id);
    setCatNameAr(cat.name_ar);
    setCatNameEn(cat.name_en);
    setCatSlug(cat.slug);
    setCatImageUrl(cat.image_url || '');
    setCatFilterCategory(cat.filter_category || cat.slug);
    setCatFilterKeywords(cat.filter_keywords || '');
    setCatShowInNav(Boolean(cat.show_in_nav));
    setCatIsActive(Boolean(cat.is_active));
    setCatSortOrder(String(cat.sort_order ?? 10));
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiFetch<{ imageUrl: string }>('/api/admin/upload-image', {
        method: 'POST',
        body: formData,
      });
      if (res?.imageUrl) {
        setCatImageUrl(res.imageUrl);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل رفع صورة التصنيف.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const payload = {
        name_ar: catNameAr.trim(),
        name_en: catNameEn.trim() || catNameAr.trim(),
        slug: catSlug.trim() || catNameEn.trim() || catNameAr.trim(),
        image_url: catImageUrl.trim(),
        filter_category: catFilterCategory.trim(),
        filter_keywords: catFilterKeywords.trim(),
        show_in_nav: catShowInNav,
        is_active: catIsActive,
        sort_order: Number(catSortOrder) || 10,
      };
      if (editingCatId) {
        await apiFetch(`/api/admin/categories/${editingCatId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تم تحديث التصنيف ومزامنة ربط المنتجات المرتبطة به بنجاح.');
      } else {
        await apiFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تمت إضافة التصنيف الجديد بنجاح وأصبح متاحاً للربط في قائمة المنتجات.');
      }
      resetCategoryForm();
      await loadCategories();
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ التصنيف.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryRecord) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiFetch<{ affectedProductsCount?: number }>(
        `/api/admin/categories/${cat.id}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteId(null);
      if (editingCatId === cat.id) resetCategoryForm();
      const detached = Number(res?.affectedProductsCount ?? 0);
      setStatusMsg(
        detached > 0
          ? `تم حذف التصنيف وتحويل ${detached} منتج مرتبط إلى "بدون تصنيف" بأمان.`
          : 'تم حذف التصنيف بنجاح.'
      );
      await loadCategories();
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حذف التصنيف.');
    }
  };

  const previewCategoryRoute = normalizeCategorySlug(
    catSlug || catNameEn || catNameAr || 'category'
  ).routePath;

  return (
    <div className="space-y-6">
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
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSaveCategory}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-[#0099E5]" />
              <span>{editingCatId ? 'تعديل التصنيف' : 'إضافة تصنيف جديد'}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              إدارة هيكل تصنيفات المتجر ومساراتها بشكل مستقل — تُحدّث قائمة التصنيفات في شاشة المنتجات تلقائياً.
            </p>
          </div>
          {editingCatId && (
            <button
              type="button"
              onClick={resetCategoryForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">اسم التصنيف (عربي) *</label>
            <input
              type="text"
              required
              value={catNameAr}
              onChange={(e) => setCatNameAr(e.target.value)}
              placeholder="كروت الشاشة"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">اسم التصنيف (إنجليزي)</label>
            <input
              type="text"
              dir="ltr"
              value={catNameEn}
              onChange={(e) => setCatNameEn(e.target.value)}
              placeholder="Graphics Cards (VGA)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              الرابط المختصر (Slug) —{' '}
              <span className="font-mono text-[#0099E5]">{previewCategoryRoute}</span>
            </label>
            <input
              type="text"
              dir="ltr"
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="vga"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">فئة الربط مع المنتجات (Filter Category)</label>
            <input
              type="text"
              dir="ltr"
              value={catFilterCategory}
              onChange={(e) => setCatFilterCategory(e.target.value)}
              placeholder="hardware أو laptops أو اسم التصنيف"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">كلمات مفتاحية للتصفية (مفصولة بفاصلة)</label>
            <input
              type="text"
              dir="ltr"
              value={catFilterKeywords}
              onChange={(e) => setCatFilterKeywords(e.target.value)}
              placeholder="rtx,gtx,radeon,gpu"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">ترتيب العرض</label>
            <input
              type="number"
              min={0}
              value={catSortOrder}
              onChange={(e) => setCatSortOrder(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-bold mb-1">صورة التصنيف (رفع مباشر أو رابط URL)</label>
            <div className="flex flex-wrap items-center gap-3">
              {catImageUrl && (
                <img
                  src={catImageUrl}
                  alt={catNameAr || 'preview'}
                  className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 dark:border-slate-700 p-1 shrink-0"
                />
              )}
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer shrink-0">
                <ImagePlus className="w-4 h-4" />
                <span>{uploading ? 'جاري الرفع...' : 'رفع صورة'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>
              <input
                type="text"
                dir="ltr"
                value={catImageUrl}
                onChange={(e) => setCatImageUrl(e.target.value)}
                placeholder="/uploads/products/... أو https://..."
                className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-5 text-xs font-bold">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={catIsActive}
                onChange={(e) => setCatIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>التصنيف نشط ويظهر بالمتجر</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={catShowInNav}
                onChange={(e) => setCatShowInNav(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>عرض في قائمة المتجر والهيدر</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : editingCatId ? 'حفظ التعديلات' : 'إضافة التصنيف'}</span>
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            التصنيفات الحالية ({categories.length})
          </h3>
          <button
            type="button"
            onClick={loadCategories}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>

        {categories.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {loading ? 'جاري تحميل التصنيفات...' : 'لا توجد تصنيفات مسجلة بعد.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {cat.image_url ? (
                    <img
                      src={cat.image_url}
                      alt={cat.name_ar}
                      className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 dark:border-slate-700 p-1 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                      <FolderTree className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {cat.name_ar}
                      </span>
                      <span className="text-xs text-slate-500">({cat.name_en})</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          cat.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        }`}
                      >
                        {cat.is_active ? 'نشط' : 'مخفي'}
                      </span>
                      <span className="text-[11px] font-bold font-mono-num px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {Number(cat.product_count ?? 0)} منتج
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                      <a
                        href={cat.route_path}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[#0099E5] hover:underline inline-flex items-center gap-1"
                      >
                        <span>{cat.route_path}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      {cat.filter_keywords && (
                        <span className="text-[11px] text-slate-400 truncate max-w-xs">
                          · كلمات التصفية: {cat.filter_keywords}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditCategory(cat)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#0099E5] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#0099E5]" />
                    <span>تعديل</span>
                  </button>

                  {confirmDeleteId === cat.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cat.id)}
                      aria-label={`حذف ${cat.name_ar}`}
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
