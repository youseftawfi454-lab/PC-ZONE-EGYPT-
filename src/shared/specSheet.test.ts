import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveProductSpecRows,
  EMPTY_CPU_SPEC_PROFILE,
  extractCpuSpecProfile,
  mergeCpuSpecProfileIntoRows,
  parseBulkSpecsText,
  sanitizeSpecRows,
} from './specSheet.ts';

test('parseBulkSpecsText parses Colon-separated, Tab-separated, and Alternating 2-line Intel ARK specs', () => {
  const colonInput = `
    Series: Intel® Core™ i7 Processors (14th Gen)
    Base Clock: P-core: 2.1 GHz / E-core: 1.5 GHz
    TDP: 65 W
  `;
  const colonRows = parseBulkSpecsText(colonInput);
  assert.equal(colonRows.length, 3);
  assert.equal(colonRows[0].label_en, 'Series');
  assert.equal(colonRows[0].value_en, 'Intel® Core™ i7 Processors (14th Gen)');
  assert.equal(colonRows[1].label_en, 'Base Clock');
  assert.equal(colonRows[1].value_en, 'P-core: 2.1 GHz / E-core: 1.5 GHz');
  assert.equal(colonRows[2].value_en, '65 W');

  const tsvInput = `CPU Socket\tFCLGA1700\nTotal Cores\t20\nPerformance-cores\t8`;
  const tsvRows = parseBulkSpecsText(tsvInput);
  assert.equal(tsvRows.length, 3);
  assert.equal(tsvRows[0].label_en, 'CPU Socket');
  assert.equal(tsvRows[0].value_en, 'FCLGA1700');
  assert.equal(tsvRows[2].value_en, '8');

  const alternatingInput = `
Series
Intel® Core™ i7 Processors (14th Gen)
Processor Number
i7-14700
Total Cores
20
Total Threads
28
Max Turbo Frequency
5.4 GHz
  `;
  const altRows = parseBulkSpecsText(alternatingInput);
  assert.equal(altRows.length, 5);
  assert.equal(altRows[0].label_en, 'Series');
  assert.equal(altRows[0].value_en, 'Intel® Core™ i7 Processors (14th Gen)');
  assert.equal(altRows[1].label_en, 'Processor Number');
  assert.equal(altRows[1].value_en, 'i7-14700');
  assert.equal(altRows[4].label_en, 'Max Turbo Frequency');
  assert.equal(altRows[4].value_en, '5.4 GHz');
});

test('sanitizeSpecRows normalizes bilingual fallbacks and strips angle brackets', () => {
  const rows = sanitizeSpecRows([
    {
      label_ar: 'عدد الأنوية',
      label_en: 'Total Cores',
      value_ar: '20 نواة <script>',
      value_en: '20',
    },
    {
      label_ar: '',
      label_en: 'TDP',
      value_ar: '',
      value_en: '65 W',
    },
    {
      label_ar: '',
      label_en: '',
      value_ar: '',
      value_en: '',
    },
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].value_ar, '20 نواة script');
  assert.equal(rows[1].label_ar, 'TDP');
  assert.equal(rows[1].value_ar, '65 W');
});

test('deriveProductSpecRows uses explicit spec_rows first and falls back to hardware attributes cleanly', () => {
  const explicit = deriveProductSpecRows({
    spec_rows: [{ id: 'r1', label_ar: 'السوكيت', label_en: 'CPU Socket', value_ar: 'LGA1700', value_en: 'FCLGA1700' }],
    cpu: 'Core i7-14700',
  });
  assert.equal(explicit.length, 1);
  assert.equal(explicit[0].label_en, 'CPU Socket');

  const auto = deriveProductSpecRows({
    brand: 'Intel',
    sku: 'BX-14700',
    condition: 'New',
    cpu: 'Intel Core i7-14700',
    ram_gb: 32,
  });
  assert.ok(auto.some((r) => r.label_en === 'Processor (CPU)' && r.value_en === 'Intel Core i7-14700'));
  assert.ok(auto.some((r) => r.label_en === 'Memory (RAM)' && r.value_en === '32 GB'));
});

test('extractCpuSpecProfile and mergeCpuSpecProfileIntoRows roundtrip generation, PCIe, and custom rows cleanly', () => {
  const existing = sanitizeSpecRows([
    { id: 'custom-1', label_ar: 'كارت مدمج', label_en: 'Processor Graphics', value_ar: 'Intel UHD 770', value_en: 'Intel UHD Graphics 770' },
  ]);

  const merged = mergeCpuSpecProfileIntoRows(existing, {
    ...EMPTY_CPU_SPEC_PROFILE,
    generation_ar: 'الجيل الرابع عشر (14th Gen)',
    generation_en: 'Intel Core 14th Gen',
    pcie_ar: 'PCIe 5.0 و 4.0 (20 مسار)',
    pcie_en: 'PCIe 5.0 and 4.0 (20 Lanes)',
    processor_number: 'i7-14700',
    socket: 'FCLGA1700',
    cores_threads_ar: '20 نواة / 28 مسار',
    cores_threads_en: '20 Cores / 28 Threads',
    cache: '33 MB Intel Smart Cache',
    clocks: '2.1 GHz / 5.4 GHz',
    memory_types_ar: 'DDR5 5600 / DDR4 3200',
    memory_types_en: 'Up to DDR5 5600 MT/s, DDR4 3200 MT/s',
    tdp: '65 W / 219 W Max',
  });

  assert.equal(merged.length, 10);
  assert.equal(merged[0].id, 'cpu-generation');
  assert.equal(merged[2].id, 'cpu-pcie');
  assert.equal(merged[9].id, 'custom-1');

  const extracted = extractCpuSpecProfile(merged);
  assert.equal(extracted.generation_ar, 'الجيل الرابع عشر (14th Gen)');
  assert.equal(extracted.generation_en, 'Intel Core 14th Gen');
  assert.equal(extracted.pcie_ar, 'PCIe 5.0 و 4.0 (20 مسار)');
  assert.equal(extracted.pcie_en, 'PCIe 5.0 and 4.0 (20 Lanes)');
  assert.equal(extracted.socket, 'FCLGA1700');
  assert.equal(extracted.tdp, '65 W / 219 W Max');
});
