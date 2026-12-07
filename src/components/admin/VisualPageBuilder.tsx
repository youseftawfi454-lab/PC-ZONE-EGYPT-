import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FileText,
  ImagePlus,
  LayoutTemplate,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../../i18n/translations.ts';
import {
  apiFetch,
  type PageBlock,
  type PricingCardItem,
  type StorePageRecord,
} from '../../lib/api.ts';
import { normalizePageSlug } from '../../shared/siteConfig.ts';

interface VisualPageBuilderProps {
  lang: Lang;
  onConfigChanged?: () => Promise<void> | void;
}

const BLOCK_TYPE_LABELS: Record<PageBlock['type'], string> = {
  hero: 'بانر افتتاحي (Hero)',
  richtext: 'كتلة نصية (Rich Text)',
  image_text: 'صورة + نص متجاور',
  pricing_grid: 'جدول باقات / أسعار',
  cta_banner: 'دعوة لاتخاذ إجراء (CTA Banner)',
};

function createDefaultBlock(type: PageBlock['type']): PageBlock {
  const id = `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  if (type === 'hero') {
    return {
      id,
      type,
      heading_ar: 'عنوان البانر الرئيسي',
      heading_en: 'Hero Section Title',
      body_ar: 'وصف تعريفي يوضح مزايا الخدمة أو الصفحة للعميل.',
      body_en: 'Descriptive hero subtitle for visitors.',
      cta_label_ar: 'تصفح المتجر',
      cta_label_en: 'Browse Store',
      cta_link: '/',
      bg_color: '#162A45',
      text_color: '#FFFFFF',
      font_size: '2xl',
      font_weight: 'extrabold',
      text_align: 'start',
    };
  }
  if (type === 'pricing_grid') {
    return {
      id,
      type,
      heading_ar: 'باقات الضمان والصيانة',
      heading_en: 'Packages & Plans',
      body_ar: 'اختر الباقة المناسبة لجهازك.',
      body_en: 'Choose the best plan for your setup.',
      bg_color: '#FFFFFF',
      text_color: '#0F172A',
      font_size: 'base',
      font_weight: 'bold',
      text_align: 'center',
      pricing_items: [
        {
          id: `card-${Date.now()}`,
          title_ar: 'الباقة الأساسية',
          title_en: 'Standard Plan',
          price_text: 'EGP 0',
          features_ar: 'فحص مجاني، ضمان استبدال فوري، دعم فني واتساب',
          features_en: 'Free diagnostics, instant replacement warranty, WhatsApp support',
          cta_label_ar: 'اطلب الآن',
          cta_label_en: 'Get Started',
          cta_link: '/',
          highlight_color: '#1CA3EC',
        },
      ],
    };
  }
  if (type === 'cta_banner') {
    return {
      id,
      type,
      heading_ar: 'تواصل معنا لبناء تجميعتك المخصصة',
      heading_en: 'Build Your Custom Rig Today',
      body_ar: 'فريقنا الهندسي يساعدك في اختيار أفضل القطع بأفضل ميزانية.',
      body_en: 'Our engineers help you pick the optimal compatible hardware.',
      cta_label_ar: 'افتح صانع التجميعات',
      cta_label_en: 'Open PC Builder',
      cta_link: '/pc-builder',
      bg_color: '#1CA3EC',
      text_color: '#FFFFFF',
      font_size: 'lg',
      font_weight: 'extrabold',
      text_align: 'center',
    };
  }
  return {
    id,
    type,
    heading_ar: 'عنوان الفقرة',
    heading_en: 'Section Heading',
    body_ar: 'اكتب المحتوى الكامل هنا مع التحكم في الألوان وحجم الخط والصورة.',
    body_en: 'Write your block content here with full color, typography, and image control.',
    image_url: type === 'image_text' ? '/src/assets/images/desktop_tower_studio_1796425694716.jpg' : '',
    bg_color: '#FFFFFF',
    text_color: '#0F172A',
    font_size: 'base',
    font_weight: 'semibold',
    text_align: 'start',
  };
}

export const VisualPageBuilder: React.FC<VisualPageBuilderProps> = ({
  lang,
  onConfigChanged,
}) => {
  const [pages, setPages] = useState<StorePageRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingBlockId, setUploadingBlockId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [editingPageId, setEditingPageId] = useState<number | null>(null);
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [slug, setSlug] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [showInFooter, setShowInFooter] = useState(true);
  const [sortOrder, setSortOrder] = useState('10');
  const [blocks, setBlocks] = useState<PageBlock[]>([createDefaultBlock('hero')]);

  const loadPages = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ pages: StorePageRecord[] }>('/api/admin/pages');
      setPages(res.pages || []);
    } catch (err: any) {
      setErrorMsg(err?.message || (lang === 'ar' ? 'تعذر تحميل الصفحات.' : 'Failed to load pages.'));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadPages();
  }, [loadPages]);

  const resetForm = () => {
    setEditingPageId(null);
    setTitleAr('');
    setTitleEn('');
    setSlug('');
    setIsPublished(true);
    setShowInFooter(true);
    setSortOrder('10');
    setBlocks([createDefaultBlock('hero')]);
  };

  const selectPageForEdit = (page: StorePageRecord) => {
    setEditingPageId(page.id);
    setTitleAr(page.title_ar);
    setTitleEn(page.title_en);
    setSlug(page.slug);
    setIsPublished(Boolean(page.is_published));
    setShowInFooter(Boolean(page.show_in_footer));
    setSortOrder(String(page.sort_order ?? 10));
    setBlocks(Array.isArray(page.blocks) && page.blocks.length > 0 ? page.blocks : [createDefaultBlock('hero')]);
    setStatusMsg('');
    setErrorMsg('');
  };

  const updateBlock = (idx: number, patch: Partial<PageBlock>) => {
    setBlocks((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    setBlocks((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeBlock = (idx: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
  };

  const addBlock = (type: PageBlock['type']) => {
    setBlocks((prev) => [...prev, createDefaultBlock(type)]);
  };

  const handleUploadBlockImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    idx: number,
    blockId: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBlockId(blockId);
    setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiFetch<{ imageUrl: string }>('/api/admin/upload-image', {
        method: 'POST',
        body: formData,
      });
      if (res?.imageUrl) {
        updateBlock(idx, { image_url: res.imageUrl });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل رفع الصورة.');
    } finally {
      setUploadingBlockId(null);
      e.target.value = '';
    }
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const payload = {
        title_ar: titleAr.trim(),
        title_en: titleEn.trim() || titleAr.trim(),
        slug: normalizePageSlug(slug.trim() || titleEn.trim() || titleAr.trim()),
        blocks,
        is_published: isPublished,
        show_in_footer: showInFooter,
        sort_order: Number(sortOrder) || 10,
      };
      if (editingPageId) {
        await apiFetch(`/api/admin/pages/${editingPageId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تم حفظ تحديثات الصفحة المرئية بنجاح.');
      } else {
        const res = await apiFetch<{ page: StorePageRecord }>('/api/admin/pages', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تم إنشاء الصفحة الجديدة بنجاح ويمكن زيارتها فوراً.');
        if (res?.page) setEditingPageId(res.page.id);
      }
      await loadPages();
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ الصفحة.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePage = async (id: number) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiFetch(`/api/admin/pages/${id}`, { method: 'DELETE' });
      if (editingPageId === id) resetForm();
      setStatusMsg('تم حذف الصفحة.');
      await loadPages();
      await onConfigChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حذف الصفحة.');
    }
  };

  const cleanPreviewSlug = normalizePageSlug(slug || titleEn || titleAr || 'custom-page');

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

      {/* Pages List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0099E5]" />
            <span>الصفحات المنشورة والمسودات ({pages.length})</span>
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إنشاء صفحة جديدة</span>
            </button>
            <button
              type="button"
              onClick={loadPages}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pages.map((p) => (
            <div
              key={p.id}
              className={`rounded-xl border p-3.5 flex items-center justify-between gap-2 ${
                editingPageId === p.id
                  ? 'border-[#0099E5] bg-sky-50/50 dark:bg-sky-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
              }`}
            >
              <div className="min-w-0">
                <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                  {p.title_ar}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                  <a
                    href={`/page/${p.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[#0099E5] hover:underline inline-flex items-center gap-1"
                  >
                    <span>/page/{p.slug}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <span>· {p.is_published ? 'منشورة' : 'مسودة'}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => selectPageForEdit(p)}
                  aria-label={`تعديل ${p.title_ar}`}
                  className="p-2 rounded-lg text-[#0099E5] hover:bg-sky-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePage(p.id)}
                  aria-label={`حذف ${p.title_ar}`}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Visual Page Editor Form */}
      <form
        onSubmit={handleSavePage}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-[#0099E5]" />
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {editingPageId ? `تعديل الصفحة: ${titleAr}` : 'تصميم صفحة جديدة بالمحرر المرئي'}
            </h3>
          </div>
          <a
            href={`/page/${cleanPreviewSlug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0099E5] hover:underline"
          >
            <span>معاينة الرابط: /page/{cleanPreviewSlug}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الصفحة (عربي) *</label>
            <input
              type="text"
              required
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder="الضمان وسياسة الاستبدال"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الصفحة (إنجليزي)</label>
            <input
              type="text"
              dir="ltr"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Warranty & Returns"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الرابط المختصر (Slug)</label>
            <input
              type="text"
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="warranty-vip"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono text-start"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الترتيب</label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-bold">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 accent-[#0099E5]"
            />
            <span>صفحة منشورة للزوار</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showInFooter}
              onChange={(e) => setShowInFooter(e.target.checked)}
              className="w-4 h-4 accent-[#0099E5]"
            />
            <span>إظهار الرابط في الفوتر (تذييل الموقع)</span>
          </label>
        </div>

        {/* Add Block Toolbar */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300 me-2">
            إضافة عنصر تصميم (Block):
          </span>
          {(Object.keys(BLOCK_TYPE_LABELS) as PageBlock['type'][]).map((typeKey) => (
            <button
              key={typeKey}
              type="button"
              onClick={() => addBlock(typeKey)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#0099E5] text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#0099E5]" />
              <span>{BLOCK_TYPE_LABELS[typeKey]}</span>
            </button>
          ))}
        </div>

        {/* Blocks Editor List */}
        <div className="space-y-4">
          {blocks.map((blk, idx) => (
            <div
              key={blk.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-700 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#162A45] text-white text-[11px] font-bold">
                    #{idx + 1} · {BLOCK_TYPE_LABELS[blk.type]}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    aria-label="تحريك لأعلى"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === blocks.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    aria-label="تحريك لأسفل"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(idx)}
                    aria-label="حذف العنصر"
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1">العنوان (عربي)</label>
                  <input
                    type="text"
                    value={blk.heading_ar}
                    onChange={(e) => updateBlock(idx, { heading_ar: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">العنوان (إنجليزي)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={blk.heading_en}
                    onChange={(e) => updateBlock(idx, { heading_en: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-start"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">النص / المحتوى (عربي)</label>
                  <textarea
                    rows={2}
                    value={blk.body_ar}
                    onChange={(e) => updateBlock(idx, { body_ar: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">النص / المحتوى (إنجليزي)</label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={blk.body_en}
                    onChange={(e) => updateBlock(idx, { body_en: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
                  />
                </div>
              </div>

              {/* Colors, Typography & Alignment */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">لون الخلفية</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={blk.bg_color || '#FFFFFF'}
                      onChange={(e) => updateBlock(idx, { bg_color: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={blk.bg_color}
                      onChange={(e) => updateBlock(idx, { bg_color: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-mono text-start"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">لون النص</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={blk.text_color || '#0F172A'}
                      onChange={(e) => updateBlock(idx, { text_color: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={blk.text_color}
                      onChange={(e) => updateBlock(idx, { text_color: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-mono text-start"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">حجم الخط</label>
                  <select
                    value={blk.font_size}
                    onChange={(e) => updateBlock(idx, { font_size: e.target.value as PageBlock['font_size'] })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <option value="sm">صغير (sm)</option>
                    <option value="base">متوسط (base)</option>
                    <option value="lg">كبير (lg)</option>
                    <option value="xl">أكبر (xl)</option>
                    <option value="2xl">عنوان عريض (2xl)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">سُمك الخط</label>
                  <select
                    value={blk.font_weight}
                    onChange={(e) => updateBlock(idx, { font_weight: e.target.value as PageBlock['font_weight'] })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <option value="normal">عادي</option>
                    <option value="semibold">شبه عريض</option>
                    <option value="bold">عريض</option>
                    <option value="extrabold">سميك جداً</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">المحاذاة</label>
                  <select
                    value={blk.text_align}
                    onChange={(e) => updateBlock(idx, { text_align: e.target.value as 'start' | 'center' })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <option value="start">بداية السطر</option>
                    <option value="center">توسيط (Center)</option>
                  </select>
                </div>
              </div>

              {/* Optional Image + CTA Fields */}
              {(blk.type === 'hero' || blk.type === 'image_text' || blk.type === 'cta_banner') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">نص الزر (عربي)</label>
                    <input
                      type="text"
                      value={blk.cta_label_ar || ''}
                      onChange={(e) => updateBlock(idx, { cta_label_ar: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">نص الزر (إنجليزي)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={blk.cta_label_en || ''}
                      onChange={(e) => updateBlock(idx, { cta_label_en: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-start"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">رابط الزر (/ أو /pc-builder)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={blk.cta_link || ''}
                      onChange={(e) => updateBlock(idx, { cta_link: e.target.value })}
                      placeholder="/category/vga"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-start"
                    />
                  </div>
                </div>
              )}

              {(blk.type === 'hero' || blk.type === 'image_text') && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {blk.image_url && (
                    <img
                      src={blk.image_url}
                      alt={blk.heading_ar}
                      className="w-16 h-12 rounded-lg object-cover border border-slate-200"
                    />
                  )}
                  <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingBlockId === blk.id ? 'جاري الرفع...' : 'رفع صورة للبلوك'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadBlockImage(e, idx, blk.id)}
                    />
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={blk.image_url || ''}
                    onChange={(e) => updateBlock(idx, { image_url: e.target.value })}
                    placeholder="أو رابط صورة URL"
                    className="flex-1 min-w-[180px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-start"
                  />
                </div>
              )}

              {/* Pricing Grid Cards Sub-editor */}
              {blk.type === 'pricing_grid' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">بطاقات الباقات / الأسعار ({blk.pricing_items?.length || 0})</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextCard: PricingCardItem = {
                          id: `card-${Date.now()}`,
                          title_ar: 'باقة جديدة',
                          title_en: 'New Plan',
                          price_text: 'EGP 999',
                          features_ar: 'ميزة 1، ميزة 2',
                          features_en: 'Feature 1, Feature 2',
                          cta_label_ar: 'اختر الباقة',
                          cta_label_en: 'Select',
                          cta_link: '/',
                          highlight_color: '#1CA3EC',
                        };
                        updateBlock(idx, { pricing_items: [...(blk.pricing_items || []), nextCard] });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0099E5] text-white text-[11px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>إضافة بطاقة</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(blk.pricing_items || []).map((card, cIdx) => (
                      <div
                        key={card.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={card.title_ar}
                            onChange={(e) => {
                              const items = [...(blk.pricing_items || [])];
                              items[cIdx] = { ...card, title_ar: e.target.value };
                              updateBlock(idx, { pricing_items: items });
                            }}
                            placeholder="اسم الباقة (عربي)"
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-bold"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={card.price_text}
                            onChange={(e) => {
                              const items = [...(blk.pricing_items || [])];
                              items[cIdx] = { ...card, price_text: e.target.value };
                              updateBlock(idx, { pricing_items: items });
                            }}
                            placeholder="EGP 1,500"
                            className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-mono text-start"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const items = (blk.pricing_items || []).filter((_, j) => j !== cIdx);
                              updateBlock(idx, { pricing_items: items });
                            }}
                            className="p-1 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={card.features_ar}
                          onChange={(e) => {
                            const items = [...(blk.pricing_items || [])];
                            items[cIdx] = { ...card, features_ar: e.target.value };
                            updateBlock(idx, { pricing_items: items });
                          }}
                          placeholder="المزايا مفصولة بفاصلة"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : editingPageId ? 'حفظ تعديلات الصفحة' : 'نشر الصفحة الجديدة'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
