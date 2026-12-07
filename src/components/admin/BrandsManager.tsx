import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../../i18n/translations.ts';
import { apiFetch, type BrandRecord } from '../../lib/api.ts';
import { normalizeBrandSlug } from '../../shared/siteConfig.ts';

interface BrandsManagerProps {
  lang: Lang;
  onConfigChanged?: () => Promise<void> | void;
}

export const BrandsManager: React.FC<BrandsManagerProps> = ({ lang, onConfigChanged }) => {
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [editingBrandId, setEditingBrandId] = useState<number | null>(null);
  const [brandNameAr, setBrandNameAr] = useState('');
  const [brandNameEn, setBrandNameEn] = useState('');
  const [brandSlug, setBrandSlug] = useState('');
  const [brandDescAr, setBrandDescAr] = useState('');
  const [brandDescEn, setBrandDescEn] = useState('');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandFeaturedCategory, setBrandFeaturedCategory] = useState('');
  const [brandIsActive, setBrandIsActive] = useState(true);
  const [brandSortOrder, setBrandSortOrder] = useState('10');

  const loadBrands = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ brands: BrandRecord[] }>('/api/admin/brands');
      setBrands(Array.isArray(res?.brands) ? res.brands : []);
    } catch (err: any) {
      setErrorMsg(
        err?.message || (lang === 'ar' ? 'تعذر تحميل العلامات التجارية.' : 'Failed to load brands.')
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  const resetBrandForm = () => {
    setEditingBrandId(null);
    setBrandNameAr('');
    setBrandNameEn('');
    setBrandSlug('');
    setBrandDescAr('');
    setBrandDescEn('');
    setBrandLogoUrl('');
    setBrandFeaturedCategory('');
    setBrandIsActive(true);
    setBrandSortOrder('10');
  };

  const startEditBrand = (b: BrandRecord) => {
    setEditingBrandId(b.id);
    setBrandNameAr(b.name_ar);
    setBrandNameEn(b.name_en);
    setBrandSlug(b.slug);
    setBrandDescAr(b.description_ar || '');
    setBrandDescEn(b.description_en || '');
    setBrandLogoUrl(b.logo_url || '');
    setBrandFeaturedCategory(b.featured_category || '');
    setBrandIsActive(Boolean(b.is_active));
    setBrandSortOrder(String(b.sort_order ?? 10));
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
        setBrandLogoUrl(res.imageUrl);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل رفع الشعار.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const payload = {
        name_ar: brandNameAr.trim(),
        name_en: brandNameEn.trim() || brandNameAr.trim(),
        slug: brandSlug.trim() || brandNameEn.trim() || brandNameAr.trim(),
        description_ar: brandDescAr.trim(),
        description_en: brandDescEn.trim() || brandDescAr.trim(),
        logo_url: brandLogoUrl.trim(),
        featured_category: brandFeaturedCategory.trim(),
        is_active: brandIsActive,
        sort_order: Number(brandSortOrder) || 10,
      };
      if (editingBrandId) {
        await apiFetch(`/api/admin/brands/${editingBrandId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تم تحديث العلامة التجارية بنجاح.');
      } else {
        await apiFetch('/api/admin/brands', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تمت إضافة العلامة التجارية بنجاح.');
      }
      resetBrandForm();
      await loadBrands();
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ العلامة التجارية.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBrand = async (id: number) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiFetch(`/api/admin/brands/${id}`, { method: 'DELETE' });
      if (editingBrandId === id) resetBrandForm();
      setStatusMsg('تم حذف العلامة التجارية.');
      await loadBrands();
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حذف العلامة التجارية.');
    }
  };

  const previewBrandRoute = normalizeBrandSlug(
    brandSlug || brandNameEn || brandNameAr || 'brand'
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
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSaveBrand}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#0099E5]" />
            <span>{editingBrandId ? 'تعديل العلامة التجارية' : 'إضافة علامة تجارية جديدة'}</span>
          </h2>
          {editingBrandId && (
            <button
              type="button"
              onClick={resetBrandForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">اسم العلامة (عربي) *</label>
            <input
              type="text"
              required
              value={brandNameAr}
              onChange={(e) => setBrandNameAr(e.target.value)}
              placeholder="NVIDIA"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">اسم العلامة (إنجليزي)</label>
            <input
              type="text"
              dir="ltr"
              value={brandNameEn}
              onChange={(e) => setBrandNameEn(e.target.value)}
              placeholder="NVIDIA"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              رابط العلامة (Slug) —{' '}
              <span className="font-mono text-[#0099E5]">{previewBrandRoute}</span>
            </label>
            <input
              type="text"
              dir="ltr"
              value={brandSlug}
              onChange={(e) => setBrandSlug(e.target.value)}
              placeholder="nvidia"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">الوصف (عربي)</label>
            <input
              type="text"
              value={brandDescAr}
              onChange={(e) => setBrandDescAr(e.target.value)}
              placeholder="أقوى معالجات وكروت شاشة RTX للألعاب والذكاء الاصطناعي"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">الوصف (إنجليزي)</label>
            <input
              type="text"
              dir="ltr"
              value={brandDescEn}
              onChange={(e) => setBrandDescEn(e.target.value)}
              placeholder="RTX Graphics Cards & AI Computing"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">ترتيب العرض</label>
            <input
              type="number"
              min={0}
              value={brandSortOrder}
              onChange={(e) => setBrandSortOrder(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-bold mb-1">شعار العلامة التجارية (Logo URL أو رفع صورة)</label>
            <div className="flex flex-wrap items-center gap-3">
              {brandLogoUrl && (
                <img
                  src={brandLogoUrl}
                  alt={brandNameAr || 'logo'}
                  className="w-16 h-12 rounded-xl object-contain bg-white border border-slate-200 dark:border-slate-700 p-1 shrink-0"
                />
              )}
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer shrink-0">
                <ImagePlus className="w-4 h-4" />
                <span>{uploading ? 'جاري الرفع...' : 'رفع شعار'}</span>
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
                value={brandLogoUrl}
                onChange={(e) => setBrandLogoUrl(e.target.value)}
                placeholder="/brands/nvidia.png أو https://..."
                className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={brandIsActive}
              onChange={(e) => setBrandIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#0099E5]"
            />
            <span>العلامة التجارية نشطة وتظهر في قسم الماركات</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : editingBrandId ? 'حفظ التعديلات' : 'إضافة العلامة التجارية'}</span>
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            العلامات التجارية الحالية ({brands.length})
          </h3>
          <button
            type="button"
            onClick={loadBrands}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {brands.map((brand) => (
            <div
              key={brand.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
            >
              <div className="flex items-center gap-3 min-w-0">
                {brand.logo_url ? (
                  <img
                    src={brand.logo_url}
                    alt={brand.name_en}
                    className="w-16 h-11 rounded-xl object-contain bg-white border border-slate-200 dark:border-slate-700 p-1 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 font-bold text-xs shrink-0">
                    {brand.name_en.slice(0, 4)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {brand.name_ar}
                    </span>
                    <span className="text-xs text-slate-500">({brand.name_en})</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                    <a
                      href={brand.route_path}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[#0099E5] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{brand.route_path}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    {brand.description_ar && (
                      <span className="text-[11px] text-slate-400 truncate max-w-xs">
                        · {brand.description_ar}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEditBrand(brand)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#0099E5] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#0099E5]" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteBrand(brand.id)}
                  aria-label={`حذف ${brand.name_en}`}
                  className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
