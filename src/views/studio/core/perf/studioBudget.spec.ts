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
import process from 'node:process';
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
  anchorBenchBaseline,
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
    if (v !== null && v !== undefined) metrics[key] = Math.round(v * 1000) / 1000;
  }
  const payload: StudioBenchBaseline = {
    updatedAt: new Date().toISOString().slice(0, 10),
    metrics
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

function synthNodes(total: number): ComponentSchema[] {
  const out: ComponentSchema[] = Array.from({ length: total });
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

/**
 * 采一组四项指标。抽成函数是为了让写回基线时能重复采多组再取中位。
 * 20261006-chenweihua
 */
function measureAll(): Partial<Record<StudioBenchMetricKey, number>> {
  const measured: Partial<Record<StudioBenchMetricKey, number>> = {};
  const many = synthNodes(STUDIO_BENCH_SCALE.cullNodes);
  const rect = { left: 0, top: 0, width: 1920, height: 1080 };
  const canvas = { width: 20000, height: 20000 };
  const index = buildSpatialIndex(many);

  // 单次仅 ~0.045ms，四项里最小 ⇒ 用 tiny 档（600reps，单轮 27ms）压噪声
  measured.cull10kMs = measureBenchMs(
    () => {
      cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0 });
    },
    { scale: 'tiny' }
  );
  measured.cullSpatial10kMs = measureBenchMs(() => {
    cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0, index });
  });
  // 两项序列化单次仅 ~0.09 / ~0.5ms，是四项里最难压稳的，单独放大重复量
  const page300 = synthPage(synthNodes(STUDIO_BENCH_SCALE.serialize300));
  measured.serialize300Ms = measureBenchMs(
    () => {
      JSON.stringify(buildPageContent(page300));
    },
    { scale: 'bulk' }
  );
  const page1k = synthPage(synthNodes(STUDIO_BENCH_SCALE.serialize1k));
  measured.serialize1kMs = measureBenchMs(
    () => {
      JSON.stringify(buildPageContent(page1k));
    },
    { scale: 'bulk' }
  );

  return measured;
}

describe('Studio 性能基准门禁（P2-T38-02 / D19.2）', () => {
  it('cull10k / cullSpatial10k / serialize300 / serialize1k 绝对预算 + 相对基线', () => {
    const many = synthNodes(STUDIO_BENCH_SCALE.cullNodes);
    const rect = { left: 0, top: 0, width: 1920, height: 1080 };
    const canvas = { width: 20000, height: 20000 };
    const index = buildSpatialIndex(many);

    // 20261006-chenweihua：四项均改用 measureBenchMs（预热 + 重复 + 取最小值）。
    // 原实现每项只测一次，而单次耗时仅 0.1~0.4ms，计时精度与调度抖动占比过大，
    // 实测同一份代码 5 次采样里 cull10kMs 在 1.539~9.700ms 间跳（波动 6.3 倍），
    // serialize300Ms 20 次采样里更达70 倍 —— 相对回归判据只有 15%，
    // 那时的断言等于随机失败。门禁测不准，等于没有门禁。

    // 写回基线时采多组再取中位，避免基线被单次幸运值锚定偏低（见 anchorBenchBaseline 注释）
    const updating = process.env.STUDIO_UPDATE_BASELINE === '1';
    const measured = updating ? anchorBenchBaseline(measureAll, 3) : measureAll();

    // 绝对门禁：逐项断言（写回轮同样校验，防止把超标值写进基线）
    for (const key of Object.keys(measured) as StudioBenchMetricKey[]) {
      expect(measured[key], `绝对门禁 ${key}=${measured[key]} 超过 ${STUDIO_BUDGET[key]}`).toBeLessThan(
        STUDIO_BUDGET[key]
      );
    }

    // 裁剪结果的正确性不能因为改了计时方式而丢失
    {
      const out = cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0 });
      expect(out.length).toBeGreaterThan(0);
      expect(out.length).toBeLessThan(many.length);
      const outIdx = cullVisibleNodes(many, rect, new Set(), canvas, undefined, { minCount: 0, index });
      expect(outIdx.length).toBeGreaterThan(0);
      expect(outIdx.length).toBeLessThan(many.length);
    }
    {
      const json = JSON.stringify(buildPageContent(synthPage(synthNodes(STUDIO_BENCH_SCALE.serialize300))));
      expect(json.length).toBeGreaterThan(100);
      const json1k = JSON.stringify(buildPageContent(synthPage(synthNodes(STUDIO_BENCH_SCALE.serialize1k))));
      expect(json1k.length).toBeGreaterThan(1000);
    }

    maybeWriteBaseline(measured);

    const baseline = loadBaseline();
    const breaches = findStudioRegressionBreaches(measured, baseline);
    expect(breaches, `相对基线退化: ${breaches.join(',')} measured=${JSON.stringify(measured)}`).toEqual([]);
    // 20261006-chenweihua：采样要重复上万次（最重一项 400reps × 31 轮），
    // 实测单组约 12s、写回轮采 3 组约 36s，超过 vitest 默认的 10s 会被判超时失败 ——
    // 那是个假失败：门禁本身没红，是测试框架先超时了。显式放宽到 180s。
  }, 180_000);
});
