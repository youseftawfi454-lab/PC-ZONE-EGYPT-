import { stripHtmlTags } from './richText.ts';

export interface ProductSpecRow {
  id: string;
  label_ar: string;
  label_en: string;
  value_ar: string;
  value_en: string;
}

export interface ProductReviewRecord {
  id: number;
  product_id: number;
  user_id?: number | null;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

function cleanSpecField(value: unknown, maxLength = 400): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function createSpecRowId(seed = ''): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `spec-${Date.now().toString(36)}-${rand}${seed ? `-${seed}` : ''}`;
}

export function sanitizeSpecRows(input: unknown, maxRows = 120): ProductSpecRow[] {
  let rawArray: unknown[] = [];
  if (Array.isArray(input)) {
    rawArray = input;
  } else if (typeof input === 'string' && input.trim()) {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) rawArray = parsed;
    } catch {
      return [];
    }
  } else {
    return [];
  }

  const out: ProductSpecRow[] = [];
  for (let i = 0; i < rawArray.length && out.length < maxRows; i++) {
    const item = rawArray[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;

    const rawLabelAr = cleanSpecField(item.label_ar, 180);
    const rawLabelEn = cleanSpecField(item.label_en, 180);
    const rawValueAr = cleanSpecField(item.value_ar, 500);
    const rawValueEn = cleanSpecField(item.value_en, 500);

    const label_en = rawLabelEn || rawLabelAr;
    const label_ar = rawLabelAr || rawLabelEn;
    const value_en = rawValueEn || rawValueAr;
    const value_ar = rawValueAr || rawValueEn;

    if (!label_en && !label_ar && !value_en && !value_ar) continue;

    const id = cleanSpecField(item.id, 64) || `spec-row-${i + 1}`;
    out.push({
      id,
      label_ar,
      label_en,
      value_ar,
      value_en,
    });
  }
  return out;
}

export function parseBulkSpecsText(
  rawText: string,
  targetLang: 'both' | 'en' | 'ar' = 'both'
): ProductSpecRow[] {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];

  const normalizedLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^[•●▪▫–—\-*]+\s+/, '').trim())
    .filter((line) => line.length > 0 && !/^[-_=]{3,}$/.test(line));

  const pairs: Array<{ label: string; value: string }> = [];
  let pendingLabel: string | null = null;

  for (const line of normalizedLines) {
    if (line.includes('\t')) {
      if (pendingLabel) {
        pairs.push({ label: pendingLabel, value: '' });
        pendingLabel = null;
      }
      const tabParts = line.split(/\t+/).map((p) => p.trim()).filter(Boolean);
      if (tabParts.length >= 2) {
        pairs.push({
          label: tabParts[0],
          value: tabParts.slice(1).join(' '),
        });
        continue;
      }
    }

    const colonMatch = line.match(/^([^:：]{1,90}?)[:：]\s*(.+)$/);
    if (colonMatch) {
      if (pendingLabel) {
        pairs.push({ label: pendingLabel, value: '' });
        pendingLabel = null;
      }
      const lbl = colonMatch[1].trim();
      const val = colonMatch[2].trim();
      if (lbl && val) {
        pairs.push({ label: lbl, value: val });
        continue;
      }
    }

    if (pendingLabel === null) {
      pendingLabel = line;
    } else {
      pairs.push({ label: pendingLabel, value: line });
      pendingLabel = null;
    }
  }

  if (pendingLabel) {
    if (pairs.length === 0) {
      pairs.push({ label: 'Specification', value: pendingLabel });
    }
  }

  return pairs
    .map((p, idx) => {
      const cleanLabel = cleanSpecField(p.label, 180);
      const cleanValue = cleanSpecField(p.value, 500);
      if (!cleanLabel || !cleanValue) return null;
      return {
        id: createSpecRowId(String(idx + 1)),
        label_ar: targetLang === 'en' ? cleanLabel : cleanLabel,
        label_en: targetLang === 'ar' ? cleanLabel : cleanLabel,
        value_ar: targetLang === 'en' ? cleanValue : cleanValue,
        value_en: targetLang === 'ar' ? cleanValue : cleanValue,
      } satisfies ProductSpecRow;
    })
    .filter((row): row is ProductSpecRow => row !== null);
}

export interface ProductSpecSource {
  spec_rows?: ProductSpecRow[] | string | null;
  specs_ar?: string;
  specs_en?: string;
  brand?: string;
  condition?: string;
  sku?: string;
  cpu?: string;
  gpu?: string;
  ram_gb?: number;
  storage_gb?: number;
  refresh_hz?: number;
}

export function deriveProductSpecRows(product: ProductSpecSource): ProductSpecRow[] {
  const explicit = sanitizeSpecRows(product.spec_rows);
  if (explicit.length > 0) return explicit;

  const derived: ProductSpecRow[] = [];
  const pushRow = (
    id: string,
    label_ar: string,
    label_en: string,
    value_ar: string,
    value_en: string
  ) => {
    derived.push({ id, label_ar, label_en, value_ar, value_en });
  };

  if (product.brand) {
    pushRow('auto-brand', 'العلامة التجارية', 'Brand', product.brand, product.brand);
  }
  if (product.sku) {
    pushRow('auto-sku', 'رمز المنتج (SKU)', 'SKU', product.sku, product.sku);
  }
  if (product.condition) {
    pushRow(
      'auto-condition',
      'الحالة',
      'Condition',
      product.condition === 'Used' ? 'استيراد / استعمال خارج' : 'جديد',
      product.condition
    );
  }
  if (product.cpu) {
    pushRow('auto-cpu', 'المعالج (CPU)', 'Processor (CPU)', product.cpu, product.cpu);
  }
  if (product.gpu) {
    pushRow('auto-gpu', 'كارت الشاشة (GPU)', 'Graphics (GPU)', product.gpu, product.gpu);
  }
  if (product.ram_gb && product.ram_gb > 0) {
    pushRow('auto-ram', 'الذاكرة العشوائية (RAM)', 'Memory (RAM)', `${product.ram_gb} GB`, `${product.ram_gb} GB`);
  }
  if (product.storage_gb && product.storage_gb > 0) {
    const formatted =
      product.storage_gb >= 1024
        ? `${(product.storage_gb / 1024).toFixed(product.storage_gb % 1024 === 0 ? 0 : 1)} TB`
        : `${product.storage_gb} GB`;
    pushRow('auto-storage', 'التخزين (Storage)', 'Storage', formatted, formatted);
  }
  if (product.refresh_hz && product.refresh_hz > 0) {
    pushRow('auto-hz', 'معدل التحديث', 'Refresh Rate', `${product.refresh_hz} Hz`, `${product.refresh_hz} Hz`);
  }

  const plainEn = stripHtmlTags(product.specs_en || '');
  const plainAr = stripHtmlTags(product.specs_ar || '');
  if (derived.length === 0 && (plainEn || plainAr)) {
    const fallbackValAr = plainAr || plainEn;
    const fallbackValEn = plainEn || plainAr;
    pushRow('auto-summary', 'المواصفات', 'Specifications', fallbackValAr, fallbackValEn);
  }

  return derived;
}

export interface CpuSpecProfile {
  generation_ar: string;
  generation_en: string;
  processor_number: string;
  pcie_ar: string;
  pcie_en: string;
  socket: string;
  cores_threads_ar: string;
  cores_threads_en: string;
  cache: string;
  clocks: string;
  memory_types_ar: string;
  memory_types_en: string;
  tdp: string;
}

export const EMPTY_CPU_SPEC_PROFILE: CpuSpecProfile = {
  generation_ar: '',
  generation_en: '',
  processor_number: '',
  pcie_ar: '',
  pcie_en: '',
  socket: '',
  cores_threads_ar: '',
  cores_threads_en: '',
  cache: '',
  clocks: '',
  memory_types_ar: '',
  memory_types_en: '',
  tdp: '',
};

export function classifyCpuSpecRow(label: string): keyof CpuSpecProfile | null {
  const l = label.toLowerCase();
  if (l.includes('series') || l.includes('الجيل') || l.includes('السلسلة')) return 'generation_en';
  if (l.includes('processor number') || l.includes('رقم المعالج')) return 'processor_number';
  if (l.includes('pci') || l.includes('pcie')) return 'pcie_en';
  if (l.includes('socket') || l.includes('المقبس')) return 'socket';
  if (l.includes('core') || l.includes('thread') || l.includes('الأنوية') || l.includes('المسارات')) return 'cores_threads_en';
  if (l.includes('cache') || l.includes('الذاكرة المؤقتة')) return 'cache';
  if (l.includes('clock') || l.includes('التردد')) return 'clocks';
  if (l.includes('memory types') || l.includes('أنواع الذاكرة')) return 'memory_types_en';
  if (l.includes('tdp') || l.includes('استهلاك الطاقة')) return 'tdp';
  return null;
}

export function extractCpuSpecProfile(rows: ProductSpecRow[]): CpuSpecProfile {
  const prof = { ...EMPTY_CPU_SPEC_PROFILE };
  for (const r of rows) {
    const lbl = (r.label_en || r.label_ar || '').toLowerCase();
    const valAr = r.value_ar || r.value_en || '';
    const valEn = r.value_en || r.value_ar || '';
    if (lbl.includes('series') || lbl.includes('الجيل') || lbl.includes('السلسلة')) {
      prof.generation_en = valEn;
      prof.generation_ar = valAr;
    } else if (lbl.includes('processor number') || lbl.includes('رقم المعالج')) {
      prof.processor_number = valEn;
    } else if (lbl.includes('pci') || lbl.includes('pcie')) {
      prof.pcie_en = valEn;
      prof.pcie_ar = valAr;
    } else if (lbl.includes('socket') || lbl.includes('المقبس')) {
      prof.socket = valEn;
    } else if (lbl.includes('core') || lbl.includes('thread') || lbl.includes('الأنوية') || lbl.includes('المسارات')) {
      prof.cores_threads_en = valEn;
      prof.cores_threads_ar = valAr;
    } else if (lbl.includes('cache') || lbl.includes('الكاش')) {
      prof.cache = valEn;
    } else if (lbl.includes('clock') || lbl.includes('التردد')) {
      prof.clocks = valEn;
    } else if (lbl.includes('memory') || lbl.includes('الذاكرة')) {
      prof.memory_types_en = valEn;
      prof.memory_types_ar = valAr;
    } else if (lbl.includes('tdp') || lbl.includes('الطاقة')) {
      prof.tdp = valEn;
    }
  }
  return prof;
}

export function mergeCpuSpecProfileIntoRows(
  existingRows: ProductSpecRow[],
  profile: Partial<CpuSpecProfile>
): ProductSpecRow[] {
  const customRows = existingRows.filter((r) => classifyCpuSpecRow(r.label_en || r.label_ar) === null);
  const cpuRows: ProductSpecRow[] = [];

  const addRow = (id: string, labelAr: string, labelEn: string, valAr: string, valEn: string) => {
    if (!valAr && !valEn) return;
    const existing = existingRows.find((r) => r.id === id || r.label_en.toLowerCase() === labelEn.toLowerCase() || r.label_ar === labelAr);
    cpuRows.push({
      id,
      label_ar: existing?.label_ar || labelAr,
      label_en: existing?.label_en || labelEn,
      value_ar: valAr || valEn,
      value_en: valEn || valAr,
    });
  };

  if (profile.generation_ar || profile.generation_en) {
    addRow('cpu-generation', 'السلسلة / الجيل', 'Series', profile.generation_ar || '', profile.generation_en || profile.generation_ar || '');
  }
  if (profile.processor_number) {
    addRow('cpu-processor-number', 'رقم المعالج', 'Processor Number', profile.processor_number, profile.processor_number);
  }
  if (profile.pcie_ar || profile.pcie_en) {
    addRow('cpu-pcie', 'دعم PCI Express', 'PCI Express Version', profile.pcie_ar || '', profile.pcie_en || profile.pcie_ar || '');
  }
  if (profile.socket) {
    addRow('cpu-socket', 'مقبس المعالج (CPU Socket)', 'CPU Socket', profile.socket, profile.socket);
  }
  if (profile.cores_threads_ar || profile.cores_threads_en) {
    addRow('cpu-cores', 'الأنوية والمسارات', 'Total Cores / Threads', profile.cores_threads_ar || '', profile.cores_threads_en || profile.cores_threads_ar || '');
  }
  if (profile.cache) {
    addRow('cpu-cache', 'ذاكرة الكاش (Cache)', 'Cache', profile.cache, profile.cache);
  }
  if (profile.clocks) {
    addRow('cpu-clocks', 'التردد (Base / Max Clock)', 'Base / Max Clock', profile.clocks, profile.clocks);
  }
  if (profile.memory_types_ar || profile.memory_types_en) {
    addRow('cpu-memory', 'أنواع الذاكرة المدعومة', 'Memory Types', profile.memory_types_ar || '', profile.memory_types_en || profile.memory_types_ar || '');
  }
  if (profile.tdp) {
    addRow('cpu-tdp', 'استهلاك الطاقة (TDP)', 'TDP', profile.tdp, profile.tdp);
  }

  return [...cpuRows, ...customRows];
}
