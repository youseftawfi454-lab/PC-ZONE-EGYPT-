import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateHardwareBenchmark,
  extractSpecsFromText,
  getTierFromScore,
  getTierLabel,
} from './benchmarkLogic.ts';

test('extractSpecsFromText parses CPU, GPU, RAM, storage, and refresh rate from product titles', () => {
  const parsed = extractSpecsFromText(
    'ASUS ROG Strix G16 - AMD Ryzen 9 8940HX, 32GB DDR5 RAM, 1TB NVMe SSD, NVIDIA RTX 5070 Ti 12GB, 16" IPS 165Hz'
  );
  assert.match(parsed.cpu, /Ryzen 9 8940HX/i);
  assert.match(parsed.gpu, /RTX 5070\s*Ti/i);
  assert.equal(parsed.ram_gb, 32);
  assert.equal(parsed.storage_gb, 1024);
  assert.equal(parsed.refresh_hz, 165);
});

test('estimateHardwareBenchmark assigns Flagship score to high-end gaming/workstation laptops', () => {
  const highEnd = estimateHardwareBenchmark({
    category: 'laptops',
    cpu: 'AMD Ryzen 9 8940HX',
    gpu: 'NVIDIA RTX 5070 Ti 12GB',
    ram_gb: 32,
    storage_gb: 1024,
    refresh_hz: 165,
  });

  const entry = estimateHardwareBenchmark({
    category: 'laptops',
    cpu: 'Intel Core i5-8350U',
    gpu: 'Intel UHD Graphics',
    ram_gb: 8,
    storage_gb: 256,
    refresh_hz: 60,
  });

  assert.ok(highEnd.benchmark_score >= 85);
  assert.equal(highEnd.performance_tier, 'Flagship');
  assert.ok(highEnd.gaming_score > entry.gaming_score);
  assert.ok(highEnd.productivity_score > entry.productivity_score);
  assert.ok(entry.benchmark_score >= 40 && entry.benchmark_score < highEnd.benchmark_score);
});

test('estimateHardwareBenchmark handles monitors, GPUs, and accessories accurately', () => {
  const gamingMonitor = estimateHardwareBenchmark({
    category: 'monitors',
    name_en: '27" QHD IPS 180Hz Gaming Monitor',
    refresh_hz: 180,
  });
  assert.ok(gamingMonitor.gaming_score >= 85);
  assert.equal(gamingMonitor.refresh_hz, 180);

  const gpuPart = estimateHardwareBenchmark({
    category: 'hardware',
    name_en: 'NVIDIA GeForce RTX 4070 12GB OC',
  });
  assert.ok(gpuPart.benchmark_score >= 80);

  const mouse = estimateHardwareBenchmark({
    category: 'accessories',
    name_en: 'Logitech MX Master 3S Wireless Mouse 8000 DPI',
  });
  assert.ok(mouse.productivity_score >= 80);
});

test('getTierFromScore and getTierLabel return consistent tiers in EN and AR', () => {
  assert.equal(getTierFromScore(91), 'Flagship');
  assert.equal(getTierFromScore(76), 'High-End');
  assert.equal(getTierFromScore(58), 'Mid-Range');
  assert.equal(getTierFromScore(35), 'Entry');
  assert.equal(getTierLabel('Flagship', 'en'), 'Flagship');
  assert.equal(getTierLabel('Flagship', 'ar'), 'فئة عليا');
});
