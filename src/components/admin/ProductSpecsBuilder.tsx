import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Plus,
  TableProperties,
  Trash2,
  X,
} from 'lucide-react';
import {
  createSpecRowId,
  parseBulkSpecsText,
  type ProductSpecRow,
} from '../../shared/specSheet.ts';

interface ProductSpecsBuilderProps {
  rows: ProductSpecRow[];
  onChange: (rows: ProductSpecRow[]) => void;
  idPrefix?: string;
}

export const ProductSpecsBuilder: React.FC<ProductSpecsBuilderProps> = ({
  rows,
  onChange,
  idPrefix = 'specs',
}) => {
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkLang, setBulkLang] = useState<'both' | 'en' | 'ar'>('both');
  const [bulkFeedback, setBulkFeedback] = useState('');

  const handleAddRow = () => {
    onChange([
      ...rows,
      {
        id: createSpecRowId(String(rows.length + 1)),
        label_ar: '',
        label_en: '',
        value_ar: '',
        value_en: '',
      },
    ]);
  };

  const handleUpdateField = (
    idx: number,
    field: keyof Omit<ProductSpecRow, 'id'>,
    value: string
  ) => {
    const next = rows.map((row, i) => (i === idx ? { ...row, [field]: value } : row));
    onChange(next);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  const handleRemove = (idx: number) => {
    onChange(rows.filter((_, i) => i !== idx));
  };

  const handleParseBulk = (mode: 'append' | 'replace') => {
    const parsed = parseBulkSpecsText(bulkText, bulkLang);
    if (parsed.length === 0) {
      setBulkFeedback('لم يتم التعرف على أزواج مواصفات صالحة — استخدم صيغة Key: Value أو سطرين متتاليين.');
      return;
    }
    if (mode === 'replace') {
      onChange(parsed);
    } else {
      onChange([...rows, ...parsed]);
    }
    setBulkFeedback(`تم استخراج وإضافة ${parsed.length} خاصية بنجاح.`);
    setBulkText('');
    setBulkOpen(false);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/60 p-4 space-y-3">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <TableProperties className="w-4 h-4 text-[#0099E5] shrink-0" />
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
              جدول المواصفات الفنية (Specifications)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              يظهر كجدول من عمودين في صفحة تفاصيل المنتج والمقارنة ({rows.length} صف)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBulkOpen((v) => !v);
              setBulkFeedback('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              bulkOpen
                ? 'border-[#0099E5] bg-sky-50 dark:bg-sky-950/50 text-[#1565a8] dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#0099E5]'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>لصق سريع للمواصفات (Bulk Paste)</span>
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ إضافة خاصية</span>
          </button>

          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح الجدول</span>
            </button>
          )}
        </div>
      </div>

      {bulkFeedback && !bulkOpen && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{bulkFeedback}</span>
          <button
            type="button"
            onClick={() => setBulkFeedback('')}
            aria-label="إغلاق الرسالة"
            className="p-0.5 hover:opacity-75 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bulk Paste Panel */}
      {bulkOpen && (
        <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-bulk-paste`}
              className="text-xs font-extrabold text-slate-800 dark:text-slate-100"
            >
              الصق المواصفات متعددة الأسطر (يدعم Key: Value أو التبويب Tab أو كل سطرين متتاليين مثل Intel ARK)
            </label>
            <select
              value={bulkLang}
              onChange={(e) => setBulkLang(e.target.value as 'both' | 'en' | 'ar')}
              aria-label="لغة المواصفات المستخرجة"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold"
            >
              <option value="both">تعبئة العربي والإنجليزي معاً</option>
              <option value="en">تعبئة الإنجليزي أولاً (EN)</option>
              <option value="ar">تعبئة العربي أولاً (AR)</option>
            </select>
          </div>

          <textarea
            id={`${idPrefix}-bulk-paste`}
            rows={6}
            dir="ltr"
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`Series\nIntel® Core™ i7 Processors (14th Gen)\nProcessor Number\ni7-14700\nCPU Socket: FCLGA1700\nTotal Cores\t20`}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono leading-relaxed text-start"
          />

          {bulkFeedback && (
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
              {bulkFeedback}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleParseBulk('append')}
              className="px-3.5 py-1.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer"
            >
              تحويل وإضافة للصفوف الحالية
            </button>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={() => handleParseBulk('replace')}
                className="px-3.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-bold cursor-pointer"
              >
                استبدال الجدول بالكامل
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setBulkOpen(false);
                setBulkFeedback('');
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* Spec Rows List */}
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40 px-4 py-5 text-center space-y-1.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            لا توجد صفوف مواصفات مخصصة بعد
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            اضغط «+ إضافة خاصية» أو «لصق سريع للمواصفات» لبناء جدول مواصفات احترافي، أو اتركه فارغاً ليتم توليده تلقائياً من المعالج والرامات والتخزين.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {rows.map((row, idx) => (
            <div
              key={row.id || idx}
              className="p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
            >
              {/* Controls + Row Index */}
              <div className="md:col-span-2 flex items-center justify-between md:justify-start gap-1">
                <span className="w-6 h-6 rounded-lg bg-[#F4F7FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[11px] font-mono-num font-bold text-slate-600 dark:text-slate-300">
                  {idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label={`تحريك الصف ${idx + 1} للأعلى`}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === rows.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label={`تحريك الصف ${idx + 1} للأسفل`}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={`حذف الصف ${idx + 1}`}
                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Label AR + Label EN */}
              <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={row.label_ar}
                  onChange={(e) => handleUpdateField(idx, 'label_ar', e.target.value)}
                  placeholder="الخاصية (عربي) مثل: المقبس"
                  aria-label={`اسم الخاصية بالعربي صف ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={row.label_en}
                  onChange={(e) => handleUpdateField(idx, 'label_en', e.target.value)}
                  placeholder="Label (EN) e.g. CPU Socket"
                  aria-label={`Label English row ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 text-start"
                />
              </div>

              {/* Value AR + Value EN */}
              <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={row.value_ar}
                  onChange={(e) => handleUpdateField(idx, 'value_ar', e.target.value)}
                  placeholder="القيمة (عربي) مثل: FCLGA1700"
                  aria-label={`القيمة بالعربي صف ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={row.value_en}
                  onChange={(e) => handleUpdateField(idx, 'value_en', e.target.value)}
                  placeholder="Value (EN) e.g. FCLGA1700"
                  aria-label={`Value English row ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 text-start"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
