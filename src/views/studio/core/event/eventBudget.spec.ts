/**
 * 事件系统性能基准与 CI 门禁（文档 34 T17 / §15.2）。
 *
 * 绝对预算必过；若存在 baseline.json 则再做 >15% 相对回归。
 * 20260923-chenweihua
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import type { EventAction, StudioEvent, VariableDef } from '../../types/event';
import { runActions } from './actions';
import {
  EVENT_BENCH_SCALE,
  EVENT_BUDGET,
  type EventBenchBaseline,
  type EventBenchMetricKey,
  eventBudgetDigest,
  findRegressionBreaches
} from './eventBudget';
import { buildEventIndex, eventsFromIndex, patchEventIndex } from './eventIndex';
import { clearExpressionCache, evaluateBoolean } from './expression';
import { createEventRuntime, dispatchNodeTrigger } from './runtime';

const hereDir = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = join(hereDir, 'eventBudget.baseline.json');

function loadBaseline(): EventBenchBaseline | null {
  if (!existsSync(BASELINE_PATH)) return null;
  try {
    return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as EventBenchBaseline;
  } catch {
    return null;
  }
}

/** STUDIO_EVENT_UPDATE_BASELINE=1 时写回基线（仅本地刷新，不进日常 CI）。20260923-chenweihua */
function maybeWriteBaseline(measured: Partial<Record<EventBenchMetricKey, number>>) {
  if (process.env.STUDIO_EVENT_UPDATE_BASELINE !== '1') return;
  // 微秒级命中/补丁噪声大，不进相对回归；绝对预算仍守门。20260923-chenweihua
  const metrics: Partial<Record<EventBenchMetricKey, number>> = {};
  for (const key of ['indexBuild10kMs', 'actionChain20P95Ms', 'expression1000Ms'] as const) {
    const v = measured[key];
    if (v != null) metrics[key] = Math.round(v * 1000) / 1000;
  }
  const payload: EventBenchBaseline = {
    updatedAt: new Date().toISOString().slice(0, 10),
    metrics
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

function synthNodes(total: number, withEvents: number): ComponentSchema[] {
  const out: ComponentSchema[] = Array.from({ length: total });
  for (let i = 0; i < total; i += 1) {
    const events: StudioEvent[] | undefined =
      i < withEvents
        ? [
            {
              id: `e${i}`,
              trigger: 'click',
              actions: [{ type: 'navigate', targetId: `p${i % 8}` }]
            }
          ]
        : undefined;
    out[i] = {
      id: `n${i}`,
      type: 'button',
      left: (i % 100) * 10,
      top: Math.floor(i / 100) * 10,
      width: 40,
      height: 24,
      rotate: 0,
      name: `n${i}`,
      zIndex: i,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: {},
      radius: 0,
      opacity: 1,
      props: {},
      events
    };
  }
  return out;
}

function synthVariables(n: number): VariableDef[] {
  const out: VariableDef[] = Array.from({ length: n });
  for (let i = 0; i < n; i += 1) {
    out[i] = {
      id: `v${i}`,
      name: `var${i}`,
      type: 'number',
      scope: 'page',
      defaultValue: i
    };
  }
  return out;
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
  for (let i = 0; i < EVENT_BENCH_SCALE.actionChainLen - 2; i += 1) {
    actions.push({
      type: 'showHide',
      targetId: `n${i}`,
      mode: i % 2 === 0 ? 'hide' : 'show'
    });
  }
  actions.push({ type: 'setVariable', variable: { id: 'score', value: 42 } });
  return actions;
}

function percentile(sortedAsc: number[], p: number): number {
  if (!sortedAsc.length) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1));
  return sortedAsc[idx]!;
}

function heapUsedMb(): number {
  return process.memoryUsage().heapUsed / (1024 * 1024);
}

describe('event/eventBudget', () => {
  it('预算声明对齐文档 34 §15.2', () => {
    expect(EVENT_BUDGET.indexBuild10kMs).toBe(30);
    expect(EVENT_BUDGET.actionChain20P95Ms).toBe(2);
    expect(EVENT_BUDGET.expression1000Ms).toBe(50);
    expect(EVENT_BUDGET.heapGrowthAfter1kTriggersMb).toBe(1);
    expect(EVENT_BUDGET.regressionFailRatio).toBe(1.15);
    expect(eventBudgetDigest()).toContain('idx10k≤30ms');
  });

  it('findRegressionBreaches：>15% 检出', () => {
    const baseline: EventBenchBaseline = {
      updatedAt: '2026-09-23',
      metrics: { indexBuild10kMs: 10 }
    };
    expect(findRegressionBreaches({ indexBuild10kMs: 11 }, baseline)).toEqual([]);
    // 无基线（undefined）时实现直接返回空数组
    expect(findRegressionBreaches({ indexBuild10kMs: 12 }, undefined).length).toBe(0);
    expect(findRegressionBreaches({ indexBuild10kMs: 12 }, baseline)).toEqual(['indexBuild10kMs']);
  });

  it('T17 门禁：索引 / 命中 / 动作链 / 表达式 / 泄漏', async () => {
    const measured: Partial<Record<EventBenchMetricKey, number>> = {};
    const nodes = synthNodes(EVENT_BENCH_SCALE.nodes, EVENT_BENCH_SCALE.eventNodes);

    // —— 索引构建 ——
    const tBuild0 = performance.now();
    const index = buildEventIndex(nodes);
    const indexBuildMs = performance.now() - tBuild0;
    measured.indexBuild10kMs = indexBuildMs;
    expect(index.size).toBe(EVENT_BENCH_SCALE.eventNodes);
    expect(indexBuildMs).toBeLessThanOrEqual(EVENT_BUDGET.indexBuild10kMs);

    // —— 增量补丁 ——
    const tPatch0 = performance.now();
    patchEventIndex(index, 'bench-patch', [
      { id: 'ep', trigger: 'click', actions: [{ type: 'navigate', targetId: 'px' }] }
    ]);
    const indexPatchMs = performance.now() - tPatch0;
    measured.indexPatchMs = indexPatchMs;
    expect(indexPatchMs).toBeLessThanOrEqual(EVENT_BUDGET.indexPatchMs);

    // —— 命中 P99 ——
    const samples: number[] = Array.from({ length: EVENT_BENCH_SCALE.hitSamples });
    for (let i = 0; i < EVENT_BENCH_SCALE.hitSamples; i += 1) {
      const id = `n${i % EVENT_BENCH_SCALE.eventNodes}`;
      const t0 = performance.now();
      const evs = eventsFromIndex(index, id);
      samples[i] = performance.now() - t0;
      expect(evs.length).toBeGreaterThan(0);
    }
    samples.sort((a, b) => a - b);
    const hitP99 = percentile(samples, 99);
    measured.hitLookupP99Ms = hitP99;
    expect(hitP99).toBeLessThanOrEqual(EVENT_BUDGET.hitLookupP99Ms);

    // —— 20 动作链 ——
    const vars = synthVariables(EVENT_BENCH_SCALE.variables);
    const rt = createEventRuntime('p1', vars);
    rt.variables.set('score', 10);
    const chain = chain20Actions();
    const noop = {
      navigate: () => undefined,
      back: () => undefined,
      openUrl: () => undefined
    };
    const chainSamples: number[] = [];
    // 预热 3 次，压稳 JIT
    for (let w = 0; w < 3; w += 1) {
      // eslint-disable-next-line no-await-in-loop -- 性能基准要逐次串行测量，并发会污染计时
      await runActions(chain, noop, {
        runtime: rt,
        evalContext: { variables: rt.variables, builtins: rt.builtins }
      });
    }
    for (let r = 0; r < 40; r += 1) {
      const t0 = performance.now();
      // eslint-disable-next-line no-await-in-loop -- 性能基准要逐次串行测量，并发会污染计时
      await runActions(chain, noop, {
        runtime: rt,
        evalContext: { variables: rt.variables, builtins: rt.builtins }
      });
      chainSamples.push(performance.now() - t0);
    }
    chainSamples.sort((a, b) => a - b);
    const chainP95 = percentile(chainSamples, 95);
    const chainP99 = percentile(chainSamples, 99);
    measured.actionChain20P95Ms = chainP95;
    expect(chainP95).toBeLessThanOrEqual(EVENT_BUDGET.actionChain20P95Ms);
    expect(chainP99).toBeLessThanOrEqual(EVENT_BUDGET.actionChain20P99Ms);

    // —— 表达式 1000 次 ——
    clearExpressionCache();
    const exprCtx = { variables: rt.variables, builtins: rt.builtins };
    // 预热缓存
    evaluateBoolean('score > 0 && score < 100', exprCtx);
    const tExpr0 = performance.now();
    for (let i = 0; i < EVENT_BENCH_SCALE.expressionRounds; i += 1) {
      evaluateBoolean('score > 0 && score < 100', exprCtx);
    }
    const expression1000Ms = performance.now() - tExpr0;
    measured.expression1000Ms = expression1000Ms;
    expect(expression1000Ms).toBeLessThanOrEqual(EVENT_BUDGET.expression1000Ms);

    // —— 1000 次触发：结构不膨胀；可选 GC 堆断言 ——
    const btn: ComponentSchema = {
      ...nodes[0]!,
      id: 'leak-btn',
      events: [
        {
          id: 'e-leak',
          trigger: 'click',
          actions: [{ type: 'setVariable', variable: { id: 'score', value: 7 } }]
        }
      ]
    };
    const leakRt = createEventRuntime('p1', vars);
    const gc = (globalThis as { gc?: () => void }).gc;
    if (typeof gc === 'function') gc();
    const heap0 = heapUsedMb();
    for (let i = 0; i < EVENT_BENCH_SCALE.triggerRounds; i += 1) {
      // eslint-disable-next-line no-await-in-loop -- 性能基准要逐次串行测量，并发会污染计时
      await dispatchNodeTrigger(btn, 'click', noop, leakRt);
    }
    expect(leakRt.overlays.length).toBeLessThanOrEqual(5);
    expect(leakRt.history.length).toBeLessThanOrEqual(50);
    if (typeof gc === 'function') {
      gc();
      const growth = heapUsedMb() - heap0;
      expect(growth).toBeLessThanOrEqual(EVENT_BUDGET.heapGrowthAfter1kTriggersMb);
    }

    // —— 相对基线（对照 committed baseline；绝对预算已先守门）——
    maybeWriteBaseline(measured);
    const baseline = loadBaseline();
    const breaches = findRegressionBreaches(measured, baseline);
    expect(breaches, `相对基线劣化 >15%: ${breaches.join(',')}`).toEqual([]);
  });
});
