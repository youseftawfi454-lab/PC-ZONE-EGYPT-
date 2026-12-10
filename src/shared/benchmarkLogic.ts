import type { ProductCategory } from './catalogLogic.ts';

export type PerformanceTier = 'Entry' | 'Mid-Range' | 'High-End' | 'Flagship';

export interface HardwareSpecInput {
  category?: ProductCategory | string;
  cpu?: string;
  gpu?: string;
  ram_gb?: number;
  storage_gb?: number;
  refresh_hz?: number;
  name_en?: string;
  specs_en?: string;
}

export interface BenchmarkEstimate {
  cpu: string;
  gpu: string;
  ram_gb: number;
  storage_gb: number;
  refresh_hz: number;
  benchmark_score: number;
  gaming_score: number;
  productivity_score: number;
  performance_tier: PerformanceTier;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 40;
  return Math.max(10, Math.min(99, Math.round(value)));
}

export function getTierFromScore(score: number): PerformanceTier {
  if (score >= 85) return 'Flagship';
  if (score >= 70) return 'High-End';
  if (score >= 52) return 'Mid-Range';
  return 'Entry';
}

export function getTierLabel(tier: PerformanceTier | string, lang: 'ar' | 'en'): string {
  const map: Record<string, { ar: string; en: string }> = {
    Flagship: { ar: 'فئة عليا', en: 'Flagship' },
    'High-End': { ar: 'أداء عالي', en: 'High-End' },
    'Mid-Range': { ar: 'أداء متوسط', en: 'Mid-Range' },
    Entry: { ar: 'اقتصادي', en: 'Entry' },
  };
  const found = map[tier] || map['Mid-Range'];
  return lang === 'ar' ? found.ar : found.en;
}

export function scoreCpuText(cpuText: string): number {
  const s = (cpuText || '').toLowerCase();
  if (!s) return 0;

  if (/ryzen\s*9|core\s*i9|ultra\s*9|xeon\s*(w-?3|gold|platinum)|threadripper/.test(s)) return 95;
  if (/ryzen\s*7\s*(8|7)|i7-14\d{3}|i7-13\d{3}|ultra\s*7|m3\s*(pro|max)|m4/.test(s)) return 87;
  if (/xeon\s*w-?2|ryzen\s*7|i7-12\d{3}|i7-11\d{3}|i5-14\d{3}|i5-13\d{3}/.test(s)) return 79;
  if (/i7-(9|10)\d{3}|ryzen\s*5\s*(7|8)|i5-12\d{3}|i5-11\d{3}|ultra\s*5/.test(s)) return 70;
  if (/i7|ryzen\s*5|i5-(8|9|10)\d{3}/.test(s)) return 62;
  if (/i5-(6|7)\d{3}|i3-1[234]\d{2}|ryzen\s*3/.test(s)) return 52;
  if (/i5|i3|xeon/.test(s)) return 48;
  return 38;
}

export function scoreGpuText(gpuText: string): number {
  const s = (gpuText || '').toLowerCase();
  if (!s) return 0;

  if (/rtx\s*(5090|5080|4090|4080)/.test(s)) return 98;
  if (/rtx\s*(5070\s*ti|5070|4070\s*ti|4070)|rx\s*7900|rx\s*7800/.test(s)) return 90;
  if (/rtx\s*(5060|4060\s*ti|4060|3070)|rx\s*7700|rx\s*6700/.test(s)) return 81;
  if (/rtx\s*(5050|4050|3060|3050|a\d{4})|quadro\s*(rtx|p4000|p5000)|rx\s*6600/.test(s)) return 70;
  if (/gtx\s*16\d{2}|rtx\s*20\d{2}|quadro\s*p[12]000|t1000|t600/.test(s)) return 56;
  if (/iris\s*xe|radeon\s*(780m|680m|vega)|arc/.test(s)) return 38;
  if (/uhd|hd\s*graphics|integrated|مدمج/.test(s)) return 26;
  return 32;
}

function scoreRam(ramGb: number): number {
  if (ramGb >= 64) return 97;
  if (ramGb >= 32) return 89;
  if (ramGb >= 24) return 83;
  if (ramGb >= 16) return 75;
  if (ramGb >= 12) return 64;
  if (ramGb >= 8) return 54;
  if (ramGb > 0) return 38;
  return 0;
}

function scoreStorage(storageGb: number, textHint = ''): number {
  const isNvme = /nvme|pcie|gen4/i.test(textHint);
  const bonus = isNvme ? 6 : 0;
  if (storageGb >= 2000) return clampScore(90 + bonus);
  if (storageGb >= 1000) return clampScore(82 + bonus);
  if (storageGb >= 500) return clampScore(70 + bonus);
  if (storageGb >= 240) return clampScore(54 + bonus);
  if (storageGb > 0) return clampScore(40 + bonus);
  return 0;
}

function scoreRefreshHz(hz: number): number {
  if (hz >= 240) return 96;
  if (hz >= 165) return 88;
  if (hz >= 144) return 82;
  if (hz >= 100) return 69;
  if (hz >= 75) return 58;
  if (hz >= 60) return 50;
  return 0;
}

export function extractSpecsFromText(text: string): {
  cpu: string;
  gpu: string;
  ram_gb: number;
  storage_gb: number;
  refresh_hz: number;
} {
  const src = text || '';
  const cpuMatch = src.match(
    /(Intel\s+Core\s+(?:Ultra\s+)?i[3579]-?\d{4,5}[A-Z]*|Intel\s+Xeon\s+[A-Z0-9-]+|AMD\s+Ryzen\s+[3579]\s+\d{4}[A-Z]*|Core\s+i[3579]-?\d{4,5}[A-Z]*|Ryzen\s+[3579]\s+\d{4}[A-Z]*)/i
  );
  const gpuMatch = src.match(
    /(NVIDIA\s+(?:GeForce\s+)?RTX\s+\d{4}(?:\s*Ti)?(?:\s+\d+GB)?|RTX\s+\d{4}(?:\s*Ti)?(?:\s+\d+GB)?|NVIDIA\s+Quadro\s+[A-Z0-9]+(?:\s+\d+GB)?|Quadro\s+[A-Z0-9]+(?:\s+\d+GB)?|GTX\s+\d{4}(?:\s*Ti)?|Intel\s+(?:UHD|HD|Iris\s*Xe)\s*Graphics)/i
  );
  const ramMatch = src.match(/(\d+)\s*GB\s*(?:DDR[345]|ECC|RAM)/i);
  const tbMatch = src.match(/(\d+)\s*TB\s*(?:NVMe|SSD|HDD)?/i);
  const gbStorageMatch = src.match(/(\d{3,4})\s*GB\s*(?:NVMe|SATA|SSD)/i);
  const hzMatch = src.match(/(\d{2,3})\s*Hz/i);

  let storageGb = 0;
  if (tbMatch) storageGb = Number(tbMatch[1]) * 1024;
  else if (gbStorageMatch) storageGb = Number(gbStorageMatch[1]);

  return {
    cpu: cpuMatch ? cpuMatch[1].trim() : '',
    gpu: gpuMatch ? gpuMatch[1].trim() : '',
    ram_gb: ramMatch ? Number(ramMatch[1]) : 0,
    storage_gb: storageGb,
    refresh_hz: hzMatch ? Number(hzMatch[1]) : 0,
  };
}

export function estimateHardwareBenchmark(input: HardwareSpecInput): BenchmarkEstimate {
  const plainSpecsEn = String(input.specs_en || '').replace(/<[^>]+>/g, ' ');
  const combinedText = `${input.name_en || ''} ${plainSpecsEn}`.trim();
  const parsed = extractSpecsFromText(combinedText);

  const cpu = (input.cpu || parsed.cpu || '').trim();
  const gpu = (input.gpu || parsed.gpu || '').trim();
  const ram_gb = Math.max(0, Math.round(Number(input.ram_gb ?? parsed.ram_gb) || 0));
  const storage_gb = Math.max(0, Math.round(Number(input.storage_gb ?? parsed.storage_gb) || 0));
  const refresh_hz = Math.max(0, Math.round(Number(input.refresh_hz ?? parsed.refresh_hz) || 0));

  const category = (input.category || 'laptops') as ProductCategory;

  if (category === 'monitors') {
    const hz = refresh_hz || 60;
    const isIpsOrOled = /ips|oled|srgb|qhd|4k|2k/i.test(combinedText);
    const gaming_score = clampScore(scoreRefreshHz(hz) + (isIpsOrOled ? 6 : 0));
    const productivity_score = clampScore((isIpsOrOled ? 78 : 62) + (hz >= 75 ? 6 : 0));
    const benchmark_score = clampScore(gaming_score * 0.45 + productivity_score * 0.55);
    return {
      cpu: cpu || 'Display Panel',
      gpu: gpu || (isIpsOrOled ? 'IPS Color Calibrated' : 'FHD Panel'),
      ram_gb,
      storage_gb,
      refresh_hz: hz,
      benchmark_score,
      gaming_score,
      productivity_score,
      performance_tier: getTierFromScore(benchmark_score),
    };
  }

  if (category === 'accessories') {
    const isPro = /mx|master|mechanical|wireless|8000\s*dpi|backlight|bluetooth/i.test(combinedText);
    const productivity_score = isPro ? 84 : 66;
    const gaming_score = isPro ? 68 : 54;
    const benchmark_score = clampScore(productivity_score * 0.7 + gaming_score * 0.3);
    return {
      cpu,
      gpu,
      ram_gb,
      storage_gb,
      refresh_hz,
      benchmark_score,
      gaming_score,
      productivity_score,
      performance_tier: getTierFromScore(benchmark_score),
    };
  }

  if (category === 'hardware') {
    const gpuScore = scoreGpuText(gpu || combinedText);
    if (gpuScore >= 45) {
      const gaming_score = clampScore(gpuScore);
      const productivity_score = clampScore(gpuScore * 0.88);
      const benchmark_score = clampScore(gaming_score * 0.6 + productivity_score * 0.4);
      return {
        cpu,
        gpu: gpu || 'Dedicated GPU',
        ram_gb,
        storage_gb,
        refresh_hz,
        benchmark_score,
        gaming_score,
        productivity_score,
        performance_tier: getTierFromScore(benchmark_score),
      };
    }

    const storScore = scoreStorage(storage_gb || 256, combinedText);
    const productivity_score = clampScore(storScore);
    const gaming_score = clampScore(storScore * 0.86);
    const benchmark_score = clampScore((productivity_score + gaming_score) / 2);
    return {
      cpu,
      gpu,
      ram_gb,
      storage_gb: storage_gb || 256,
      refresh_hz,
      benchmark_score,
      gaming_score,
      productivity_score,
      performance_tier: getTierFromScore(benchmark_score),
    };
  }

  // Computers: laptops, desktops, workstations, all_in_one
  const cpuScore = scoreCpuText(cpu || combinedText) || 55;
  const rawGpuScore = scoreGpuText(gpu || combinedText);
  const effectiveGpu = gpu || (rawGpuScore > 0 ? '' : 'Integrated Graphics');
  const gpuScore = rawGpuScore || 26;
  const effectiveRam = ram_gb || 8;
  const ramScore = scoreRam(effectiveRam);
  const effectiveStorage = storage_gb || 256;
  const storageScore = scoreStorage(effectiveStorage, combinedText);
  const effectiveHz = refresh_hz || (category === 'laptops' || category === 'all_in_one' ? 60 : 0);
  const hzScore = effectiveHz ? scoreRefreshHz(effectiveHz) : 55;

  const gaming_score = clampScore(
    gpuScore * 0.56 + cpuScore * 0.24 + ramScore * 0.12 + hzScore * 0.08
  );
  const productivity_score = clampScore(
    cpuScore * 0.46 + ramScore * 0.28 + storageScore * 0.14 + gpuScore * 0.12
  );
  const benchmark_score = clampScore(gaming_score * 0.48 + productivity_score * 0.52);

  return {
    cpu,
    gpu: effectiveGpu,
    ram_gb: effectiveRam,
    storage_gb: effectiveStorage,
    refresh_hz: effectiveHz,
    benchmark_score,
    gaming_score,
    productivity_score,
    performance_tier: getTierFromScore(benchmark_score),
  };
}
