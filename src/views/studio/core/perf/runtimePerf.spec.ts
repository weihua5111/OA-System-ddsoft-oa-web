/**
 * 预览运行时 1000 节点性能基线门禁（STUDIO-FE-08）。
 *
 * 绝对预算必过；存在 baseline 时再做 >15% 相对回归。
 * 测量方法沿用 studioBudget 的 measureBenchMs（预热 + 重复 + 多轮最小值），
 * 异步 20 动作链用多次内循环取最小平均耗时。
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import type { EventAction } from '../../types/event';
import { cullVisibleNodes } from '../culling';
import { buildSpatialIndex } from '../spatial';
import { resolvePageDataOverrides } from '../data/resolveBinding';
import { evalDataExpression } from '../data/expression';
import { clearExpressionCache, evaluateBoolean } from '../event/expression';
import { type NodeRuntimeOverride, applyNodeOverridesBatch, runActions } from '../event/actions';
import { createEventRuntime } from '../event/runtime';
import { measureBenchMs } from './studioBudget';
import {
  RUNTIME_PERF_BUDGET,
  RUNTIME_PERF_METRIC_KEYS,
  RUNTIME_PERF_SCALE,
  type RuntimePerfBaseline,
  type RuntimePerfMetricKey,
  anchorRuntimePerf,
  findRuntimePerfBreaches,
  runtimePerfDigest
} from './runtimePerf';

const hereDir = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = join(hereDir, 'runtimePerf.baseline.json');

function loadBaseline(): RuntimePerfBaseline | null {
  if (!existsSync(BASELINE_PATH)) return null;
  try {
    return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as RuntimePerfBaseline;
  } catch {
    return null;
  }
}

/** STUDIO_RUNTIME_UPDATE_BASELINE=1 时写回基线 */
function maybeWriteBaseline(measured: Partial<Record<RuntimePerfMetricKey, number>>): void {
  if (process.env.STUDIO_RUNTIME_UPDATE_BASELINE !== '1') return;
  const metrics: Partial<Record<RuntimePerfMetricKey, number>> = {};
  for (const key of RUNTIME_PERF_METRIC_KEYS) {
    const v = measured[key];
    if (v != null && Number.isFinite(v)) metrics[key] = Math.round(v * 1000) / 1000;
  }
  const payload: RuntimePerfBaseline = {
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
      left: (i % 40) * 60,
      top: Math.floor(i / 40) * 60,
      width: 40,
      height: 40,
      rotate: 0,
      zIndex: i,
      locked: false,
      hidden: false,
      opacity: 1
    } as ComponentSchema;
  }
  return out;
}

function synthDataNodes(total: number): ComponentSchema[] {
  return synthNodes(total).map(
    n =>
      ({
        ...n,
        bindings: [{ target: 'content', key: 'text', expression: '{{ demo.title }}' }],
        condition: { expression: 'demo.enabled', fallback: 'hide' }
      }) as ComponentSchema
  );
}

/** 20 动作链：条件 + 变量写 + showHide（无 wait，避免时钟噪声） */
function chain20Actions(): EventAction[] {
  const actions: EventAction[] = [
    {
      type: 'conditional',
      conditions: [
        {
          clauses: [{ expression: 'score > 0' }],
          actions: [{ type: 'setVariable', variable: { id: 'score', value: 1 } }]
        },
        {
          clauses: [],
          actions: [{ type: 'setVariable', variable: { id: 'score', value: 0 } }]
        }
      ]
    }
  ];
  for (let i = 0; i < RUNTIME_PERF_SCALE.actionChainLen - 2; i += 1) {
    actions.push({
      type: 'showHide',
      targetId: `n${i}`,
      mode: i % 2 === 0 ? 'hide' : 'show'
    });
  }
  actions.push({ type: 'setVariable', variable: { id: 'score', value: 42 } });
  return actions;
}

function heapUsedMb(): number {
  return process.memoryUsage().heapUsed / (1024 * 1024);
}

function percentile(sortedAsc: number[], p: number): number {
  if (!sortedAsc.length) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1));
  return sortedAsc[idx]!;
}

const RECT = { left: 0, top: 0, width: 1920, height: 1080 };
const CANVAS = { width: 20000, height: 20000 };

async function measureAll(): Promise<Partial<Record<RuntimePerfMetricKey, number>>> {
  const measured: Partial<Record<RuntimePerfMetricKey, number>> = {};

  // —— 视口裁剪（1000 节点）——
  const nodes = synthNodes(RUNTIME_PERF_SCALE.nodes);
  const index = buildSpatialIndex(nodes);
  measured.cull1000Ms = measureBenchMs(
    () => {
      cullVisibleNodes(nodes, RECT, new Set(), CANVAS, undefined, { minCount: 0 });
    },
    { scale: 'tiny' }
  );
  measured.cullSpatial1000Ms = measureBenchMs(() => {
    cullVisibleNodes(nodes, RECT, new Set(), CANVAS, undefined, { minCount: 0, index });
  });

  // —— 1000 节点绑定 + 条件解析 ——
  const dataNodes = synthDataNodes(RUNTIME_PERF_SCALE.nodes);
  const roots = { demo: { title: 'T', enabled: true, list: [1, 2, 3] } };
  measured.dataOverrides1000Ms = measureBenchMs(
    () => {
      resolvePageDataOverrides(dataNodes, roots);
    },
    { reps: 10, rounds: 15 }
  );

  // —— 事件表达式 1000 次 ——
  const vars = new Map<string, string | number | boolean>([['score', 10]]);
  const evalCtx = { variables: vars };
  clearExpressionCache();
  evaluateBoolean('score > 0 && score < 100', evalCtx);
  measured.evaluateExpression1000Ms = measureBenchMs(
    () => {
      for (let i = 0; i < RUNTIME_PERF_SCALE.expressionRounds; i += 1) {
        evaluateBoolean('score > 0 && score < 100', evalCtx);
      }
    },
    { reps: 3, rounds: 15 }
  );

  // —— 数据表达式 1000 次 ——
  evalDataExpression('{{ demo.title }}', roots);
  measured.evalDataExpression1000Ms = measureBenchMs(
    () => {
      for (let i = 0; i < RUNTIME_PERF_SCALE.expressionRounds; i += 1) {
        evalDataExpression('{{ demo.title }}', roots);
      }
    },
    { reps: 3, rounds: 15 }
  );

  // —— 20 动作链 ——
  const rt = createEventRuntime('perf-p1', [
    { id: 'score', name: 'score', type: 'number', scope: 'page', defaultValue: 10 }
  ]);
  rt.variables.set('score', 10);
  const chain = chain20Actions();
  const noop = {
    navigate: () => undefined,
    back: () => undefined,
    openUrl: () => undefined
  };
  const chainCtx = { variables: rt.variables, builtins: rt.builtins };
  const runChain = () => runActions(chain, noop, { runtime: rt, evalContext: chainCtx });
  // 沿用 eventBudget 口径：预热后逐次采样取 P95，避免异步微任务抖动把最小值锚得过低
  for (let w = 0; w < 3; w += 1) {
    // eslint-disable-next-line no-await-in-loop -- 预热逐次串行，并发会污染计时
    await runChain();
  }
  const chainSamples: number[] = [];
  for (let r = 0; r < RUNTIME_PERF_SCALE.chainSamples; r += 1) {
    const t0 = performance.now();
    // eslint-disable-next-line no-await-in-loop -- 基准必须逐次串行测量，并发执行会互相干扰
    await runChain();
    chainSamples.push(performance.now() - t0);
  }
  chainSamples.sort((a, b) => a - b);
  measured.actionChain20Ms = percentile(chainSamples, 95);

  // —— 1000 节点批量覆写补丁 ——
  const patchRt = createEventRuntime('perf-patch');
  const frame: Record<string, Partial<NodeRuntimeOverride>> = {};
  for (let i = 0; i < RUNTIME_PERF_SCALE.patchNodes; i += 1) {
    frame[`n${i}`] = { x: i, y: i, opacity: 0.5, hidden: i % 2 === 0 };
  }
  measured.patchBatch1000Ms = measureBenchMs(
    () => {
      applyNodeOverridesBatch(patchRt, frame);
    },
    { reps: 10, rounds: 15 }
  );

  return measured;
}

describe('core/perf/runtimePerf 声明', () => {
  it('digest 可读 + 相对回归 >15% 检出 + 基线锚定取中位', () => {
    expect(runtimePerfDigest()).toContain('cull1k');
    expect(runtimePerfDigest()).toContain('heap≤');
    const baseline: RuntimePerfBaseline = { updatedAt: '2026-10-17', metrics: { cull1000Ms: 10 } };
    expect(findRuntimePerfBreaches({ cull1000Ms: 11 }, baseline)).toEqual([]);
    expect(findRuntimePerfBreaches({ cull1000Ms: 12 }, baseline)).toEqual(['cull1000Ms']);
    expect(findRuntimePerfBreaches({ cull1000Ms: 12 }, null)).toEqual([]);
    // 低于噪声下限的微秒级指标不参与相对回归（绝对预算守门）
    const micro: RuntimePerfBaseline = { updatedAt: '2026-10-17', metrics: { actionChain20Ms: 0.016 } };
    expect(findRuntimePerfBreaches({ actionChain20Ms: 0.1 }, micro)).toEqual([]);
    expect(anchorRuntimePerf([{ cull1000Ms: 1 }, { cull1000Ms: 3 }, { cull1000Ms: 2 }])).toEqual({
      cull1000Ms: 2
    });
    expect(anchorRuntimePerf([{ cull1000Ms: 1 }, { cull1000Ms: 2 }])).toEqual({ cull1000Ms: 1.5 });
  });
});

describe('预览运行时 1000 节点基准门禁（STUDIO-FE-08）', () => {
  it('裁剪 / 绑定解析 / 表达式 / 动作链 / 增量补丁 绝对预算 + 相对基线 + 近似堆', async () => {
    const updating = process.env.STUDIO_RUNTIME_UPDATE_BASELINE === '1';
    let measured: Partial<Record<RuntimePerfMetricKey, number>>;
    if (updating) {
      const samples: Partial<Record<RuntimePerfMetricKey, number>>[] = [];
      for (let s = 0; s < 3; s += 1) {
        // eslint-disable-next-line no-await-in-loop -- 写回基线时串行采 3 组取中位
        samples.push(await measureAll());
      }
      measured = anchorRuntimePerf(samples);
    } else {
      measured = await measureAll();
    }

    // —— 绝对预算逐项守门 ——
    const budgetOf: Record<RuntimePerfMetricKey, number> = {
      cull1000Ms: RUNTIME_PERF_BUDGET.cull1000Ms,
      cullSpatial1000Ms: RUNTIME_PERF_BUDGET.cullSpatial1000Ms,
      dataOverrides1000Ms: RUNTIME_PERF_BUDGET.dataOverrides1000Ms,
      evaluateExpression1000Ms: RUNTIME_PERF_BUDGET.evaluateExpression1000Ms,
      evalDataExpression1000Ms: RUNTIME_PERF_BUDGET.evalDataExpression1000Ms,
      actionChain20Ms: RUNTIME_PERF_BUDGET.actionChain20Ms,
      patchBatch1000Ms: RUNTIME_PERF_BUDGET.patchBatch1000Ms
    };
    for (const key of RUNTIME_PERF_METRIC_KEYS) {
      const value = measured[key];
      expect(value, `绝对门禁 ${key}=${value} 超过 ${budgetOf[key]}`).toBeDefined();
      expect(value!, `绝对门禁 ${key}=${value} 超过 ${budgetOf[key]}`).toBeLessThan(budgetOf[key]);
    }

    // —— 正确性：门禁不能只看耗时 ——
    const nodes = synthNodes(RUNTIME_PERF_SCALE.nodes);
    const index = buildSpatialIndex(nodes);
    const culled = cullVisibleNodes(nodes, RECT, new Set(), CANVAS, undefined, { minCount: 0 });
    expect(culled.length).toBeGreaterThan(0);
    expect(culled.length).toBeLessThan(nodes.length);
    const culledSpatial = cullVisibleNodes(nodes, RECT, new Set(), CANVAS, undefined, { minCount: 0, index });
    expect(culledSpatial.length).toBe(culled.length);

    const dataNodes = synthDataNodes(RUNTIME_PERF_SCALE.nodes);
    const roots = { demo: { title: 'T', enabled: true, list: [1, 2, 3] } };
    const overrides = resolvePageDataOverrides(dataNodes, roots);
    expect(overrides.size).toBe(RUNTIME_PERF_SCALE.nodes);
    expect(overrides.get('n0')).toEqual({ text: 'T' });

    const evalCtx = { variables: new Map<string, string | number | boolean>([['score', 10]]) };
    expect(evaluateBoolean('score > 0 && score < 100', evalCtx)).toBe(true);
    expect(evalDataExpression('{{ demo.title }}', roots)).toEqual({ ok: true, value: 'T' });

    const rt = createEventRuntime('perf-check', [
      { id: 'score', name: 'score', type: 'number', scope: 'page', defaultValue: 10 }
    ]);
    rt.variables.set('score', 10);
    await runActions(
      chain20Actions(),
      { navigate: () => undefined, back: () => undefined, openUrl: () => undefined },
      {
        runtime: rt,
        evalContext: { variables: rt.variables, builtins: rt.builtins }
      }
    );
    expect(rt.variables.get('score')).toBe(42);

    const patchRt = createEventRuntime('perf-patch-check');
    const frame: Record<string, Partial<NodeRuntimeOverride>> = {};
    for (let i = 0; i < RUNTIME_PERF_SCALE.patchNodes; i += 1) {
      frame[`n${i}`] = { x: i, hidden: i % 2 === 0 };
    }
    applyNodeOverridesBatch(patchRt, frame);
    expect(patchRt.nodeOverrides.size).toBe(RUNTIME_PERF_SCALE.patchNodes);
    expect(patchRt.nodeOverrides.get('n1')).toEqual({ x: 1, hidden: false });

    // —— 近似堆增量（仅在启用 --expose-gc 时断言）——
    const gc = (globalThis as { gc?: () => void }).gc;
    if (typeof gc === 'function') {
      resolvePageDataOverrides(dataNodes, roots);
      gc();
      const heap0 = heapUsedMb();
      for (let i = 0; i < 10; i += 1) resolvePageDataOverrides(dataNodes, roots);
      gc();
      const growth = heapUsedMb() - heap0;
      expect(growth, `堆增长 ${growth.toFixed(3)}MB`).toBeLessThanOrEqual(RUNTIME_PERF_BUDGET.heapGrowthMb);
    }

    // —— 写回基线 / 相对基线 ——
    maybeWriteBaseline(measured);
    const baseline = loadBaseline();
    const breaches = findRuntimePerfBreaches(measured, baseline);
    expect(breaches, `相对基线劣化 >15%: ${breaches.join(',')} measured=${JSON.stringify(measured)}`).toEqual([]);
  }, 120_000);
});
