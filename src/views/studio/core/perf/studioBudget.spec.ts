/**
 * Studio 性能基准 + CI 门禁（P2-T38-02 / D20.7 / D19.16 / D19.2）。
 *
 * 绝对预算必过；存在 baseline.json 时再做 >15% 相对回归。
 * 20260923-chenweihua
 * 20260924-chenweihua：增补空间索引裁剪门禁。
 * 20261006-chenweihua：四项测量改用 measureBenchMs（预热 + 重复 + 中位数），
 *   阈值按稳态水位重定（原值比稳态高 80~180 倍，形同虚设）。
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cullVisibleNodes } from '../culling';
import { buildSpatialIndex } from '../spatial';
import { buildPageContent } from '../../composables/documentMapper';
import type { ComponentSchema, StudioPage } from '../../types';
import {
  STUDIO_BENCH_SCALE,
  STUDIO_BUDGET,
  type StudioBenchBaseline,
  type StudioBenchMetricKey,
  findStudioRegressionBreaches,
  measureBenchMs,
  studioBudgetDigest
} from './studioBudget';

const dirName = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = join(dirName, 'studioBudget.baseline.json');

function loadBaseline(): StudioBenchBaseline | null {
  if (!existsSync(BASELINE_PATH)) return null;
  try {
    return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as StudioBenchBaseline;
  } catch {
    return null;
  }
}

/** STUDIO_UPDATE_BASELINE=1 时写回基线。20260923-chenweihua */
function maybeWriteBaseline(measured: Partial<Record<StudioBenchMetricKey, number>>) {
  if (process.env.STUDIO_UPDATE_BASELINE !== '1') return;
  const metrics: Partial<Record<StudioBenchMetricKey, number>> = {};
  for (const key of Object.keys(measured) as StudioBenchMetricKey[]) {
    const v = measured[key];
    if (v != null) metrics[key] = Math.round(v * 1000) / 1000;
  }
  const payload: StudioBenchBaseline = {
    updatedAt: new Date().toISOString().slice(0, 10),
    metrics
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

function synthNodes(total: number): ComponentSchema[] {
  const out: ComponentSchema[] = new Array(total);
  for (let i = 0; i < total; i += 1) {
    out[i] = {
      id: `n${i}`,
      type: 'rect',
      name: `R${i}`,
      left: (i % 100) * 200,
      top: Math.floor(i / 100) * 200,
      width: 80,
      height: 80,
      rotate: 0,
      zIndex: i,
      locked: false,
      hidden: false,
      opacity: 1
    } as ComponentSchema;
  }
  return out;
}

function synthPage(nodes: ComponentSchema[]): StudioPage {
  return {
    id: 'bench-pg',
    canvasId: 'bench-cv',
    name: 'bench',
    components: nodes,
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null
  };
}

describe('studioBudget 声明', () => {
  it('digest 可读', () => {
    expect(studioBudgetDigest()).toContain('cull10k');
    expect(studioBudgetDigest()).toContain('cullSp10k');
  });

  it('相对回归：超 15% 检出', () => {
    const baseline: StudioBenchBaseline = {
      updatedAt: '2026-09-23',
      metrics: { cull10kMs: 10 }
    };
    expect(findStudioRegressionBreaches({ cull10kMs: 11 }, baseline)).toEqual([]);
    expect(findStudioRegressionBreaches({ cull10kMs: 12 }, baseline)).toEqual(['cull10kMs']);
  });
});

describe('Studio 性能基准门禁（P2-T38-02 / D19.2）', () => {
  it('cull10k / cullSpatial10k / serialize300 / serialize1k 绝对预算 + 相对基线', () => {
    const measured: Partial<Record<StudioBenchMetricKey, number>> = {};
    const many = synthNodes(STUDIO_BENCH_SCALE.cullNodes);
    const rect = { left: 0, top: 0, width: 1920, height: 1080 };
    const canvas = { width: 20000, height: 20000 };
    const index = buildSpatialIndex(many);

    // 20261006-chenweihua：以下四项均改用 measureBenchMs（预热 + 重复 + 中位数）。
    // 原实现每项只测一次，而单次耗时仅 0.1~0.4ms，计时精度与调度抖动占比过大，
    // 实测同一份代码 5 次采样里 cull10kMs 在 1.539~9.700ms 间跳（波动 6.3 倍），
    // serialize300Ms 20 次采样里更达70 倍 —— 相对回归判据只有 15%，
    // 那时的断言等于随机失败。门禁测不准，等于没有门禁。

    // —— cull 10k（线性）——
    {
      const out = cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0 });
      measured.cull10kMs = measureBenchMs(() => {
        cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0 });
      });
      expect(out.length).toBeGreaterThan(0);
      expect(out.length).toBeLessThan(many.length);
      expect(measured.cull10kMs).toBeLessThan(STUDIO_BUDGET.cull10kMs);
    }

    // —— cull 10k + 空间索引（平移热路径，不含建索引）——
    {
      const out = cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0, index });
      measured.cullSpatial10kMs = measureBenchMs(() => {
        cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0, index });
      });
      expect(out.length).toBeGreaterThan(0);
      expect(out.length).toBeLessThan(many.length);
      expect(measured.cullSpatial10kMs).toBeLessThan(STUDIO_BUDGET.cullSpatial10kMs);
    }

    // —— serialize 300 ——
    {
      const page = synthPage(synthNodes(STUDIO_BENCH_SCALE.serialize300));
      const content = buildPageContent(page);
      const json = JSON.stringify(content);
      measured.serialize300Ms = measureBenchMs(
        () => {
          JSON.stringify(buildPageContent(page));
        },
        // 单次仅 ~0.09ms，是四项里最难压稳的一项，单独放大重复量
        { bulk: true }
      );
      expect(json.length).toBeGreaterThan(100);
      expect(measured.serialize300Ms).toBeLessThan(STUDIO_BUDGET.serialize300Ms);
    }

    // —— serialize 1k ——
    {
      const page = synthPage(synthNodes(STUDIO_BENCH_SCALE.serialize1k));
      const content = buildPageContent(page);
      const json = JSON.stringify(content);
      measured.serialize1kMs = measureBenchMs(
        () => {
          JSON.stringify(buildPageContent(page));
        },
        { bulk: true }
      );
      expect(json.length).toBeGreaterThan(1000);
      expect(measured.serialize1kMs).toBeLessThan(STUDIO_BUDGET.serialize1kMs);
    }

    maybeWriteBaseline(measured);

    const baseline = loadBaseline();
    const breaches = findStudioRegressionBreaches(measured, baseline);
    expect(breaches, `相对基线退化: ${breaches.join(',')} measured=${JSON.stringify(measured)}`).toEqual([]);
    // 20261006-chenweihua：采样要重复上万次（最重一项 400reps × 31 轮），
    // 实测总耗时约 13s，超过 vitest 默认的 10s 会被判超时失败 ——
    // 那是个假失败：门禁本身没红，是测试框架先超时了。显式放宽到 60s。
  }, 60_000);
});
