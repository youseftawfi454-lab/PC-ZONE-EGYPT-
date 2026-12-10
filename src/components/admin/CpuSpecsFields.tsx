import React, { useMemo } from 'react';
import { Cpu } from 'lucide-react';
import {
  extractCpuSpecProfile,
  mergeCpuSpecProfileIntoRows,
  type CpuSpecProfile,
  type ProductSpecRow,
} from '../../shared/specSheet.ts';

interface CpuSpecsFieldsProps {
  rows: ProductSpecRow[];
  onChangeRows: (rows: ProductSpecRow[]) => void;
  idPrefix: string;
}

export const CpuSpecsFields: React.FC<CpuSpecsFieldsProps> = ({
  rows,
  onChangeRows,
  idPrefix,
}) => {
  const profile = useMemo(() => extractCpuSpecProfile(rows), [rows]);

  const updateField = <K extends keyof CpuSpecProfile>(key: K, value: CpuSpecProfile[K]) => {
    const nextProfile: CpuSpecProfile = {
      ...profile,
      [key]: value,
    };
    onChangeRows(mergeCpuSpecProfileIntoRows(rows, nextProfile));
  };

  return (
    <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/45 dark:bg-indigo-950/20 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#162A45] dark:text-sky-300">
          <Cpu className="w-4 h-4 text-[#0099E5]" />
          <span>مواصفات المعالج المتخصصة (الجيل · PCIe · السوكيت · الأنوية)</span>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          تُضاف تلقائياً إلى جدول المواصفات المقسّم في صفحة المنتج
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor={`${idPrefix}-cpu-gen-ar`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            الجيل / السلسلة (عربي) *
          </label>
          <input
            id={`${idPrefix}-cpu-gen-ar`}
            type="text"
            value={profile.generation_ar}
            onChange={(e) => updateField('generation_ar', e.target.value)}
            placeholder="مثال: الجيل الرابع عشر (14th Gen)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-gen-en`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            Generation / Series (EN)
          </label>
          <input
            id={`${idPrefix}-cpu-gen-en`}
            type="text"
            dir="ltr"
            value={profile.generation_en}
            onChange={(e) => updateField('generation_en', e.target.value)}
            placeholder="e.g. Intel® Core™ i7 Processors (14th Gen)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-number`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            رقم المعالج (Processor Number)
          </label>
          <input
            id={`${idPrefix}-cpu-number`}
            type="text"
            dir="ltr"
            value={profile.processor_number}
            onChange={(e) => updateField('processor_number', e.target.value)}
            placeholder="i7-14700 / Ryzen 7 7800X3D"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start font-mono-num"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-pcie-ar`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            دعم PCI / PCI Express (عربي) *
          </label>
          <input
            id={`${idPrefix}-cpu-pcie-ar`}
            type="text"
            value={profile.pcie_ar}
            onChange={(e) => updateField('pcie_ar', e.target.value)}
            placeholder="مثال: PCIe 5.0 و 4.0 (20 مسار)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-pcie-en`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            PCI Express Version (EN)
          </label>
          <input
            id={`${idPrefix}-cpu-pcie-en`}
            type="text"
            dir="ltr"
            value={profile.pcie_en}
            onChange={(e) => updateField('pcie_en', e.target.value)}
            placeholder="e.g. PCIe 5.0 and 4.0 (20 Lanes)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-socket`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            سوكيت المعالج (CPU Socket)
          </label>
          <input
            id={`${idPrefix}-cpu-socket`}
            type="text"
            dir="ltr"
            value={profile.socket}
            onChange={(e) => updateField('socket', e.target.value)}
            placeholder="FCLGA1700 / AM5 / AM4"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-cores-ar`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            الأنوية / المسارات (عربي)
          </label>
          <input
            id={`${idPrefix}-cpu-cores-ar`}
            type="text"
            value={profile.cores_threads_ar}
            onChange={(e) => updateField('cores_threads_ar', e.target.value)}
            placeholder="20 نواة / 28 مسار"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-cores-en`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            Total Cores / Threads (EN)
          </label>
          <input
            id={`${idPrefix}-cpu-cores-en`}
            type="text"
            dir="ltr"
            value={profile.cores_threads_en}
            onChange={(e) => updateField('cores_threads_en', e.target.value)}
            placeholder="20 Cores (8P + 12E) / 28 Threads"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-cache`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            ذاكرة الكاش (Cache)
          </label>
          <input
            id={`${idPrefix}-cpu-cache`}
            type="text"
            dir="ltr"
            value={profile.cache}
            onChange={(e) => updateField('cache', e.target.value)}
            placeholder="33 MB Intel Smart Cache / 96 MB L3"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-clocks`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            التردد الأساسي / الأقصى (Base / Max Clock)
          </label>
          <input
            id={`${idPrefix}-cpu-clocks`}
            type="text"
            dir="ltr"
            value={profile.clocks}
            onChange={(e) => updateField('clocks', e.target.value)}
            placeholder="2.1 GHz / 5.4 GHz Max Turbo"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-memory-ar`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            أنواع الذاكرة المدعومة (DDR4/DDR5)
          </label>
          <input
            id={`${idPrefix}-cpu-memory-ar`}
            type="text"
            value={profile.memory_types_ar}
            onChange={(e) => {
              const nextVal = e.target.value;
              const nextProfile: CpuSpecProfile = {
                ...profile,
                memory_types_ar: nextVal,
                memory_types_en: profile.memory_types_en || nextVal,
              };
              onChangeRows(mergeCpuSpecProfileIntoRows(rows, nextProfile));
            }}
            placeholder="DDR5 5600 MT/s و DDR4 3200 MT/s"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-cpu-tdp`}
            className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            استهلاك الطاقة (TDP)
          </label>
          <input
            id={`${idPrefix}-cpu-tdp`}
            type="text"
            dir="ltr"
            value={profile.tdp}
            onChange={(e) => updateField('tdp', e.target.value)}
            placeholder="65 W (219 W Max Turbo)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
          />
        </div>
      </div>
    </div>
  );
};
