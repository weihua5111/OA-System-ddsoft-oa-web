/**
 * STUDIO-AI-04-WP1：200 节点布局求解性能基准（可重复运行脚本）。
 *
 * 运行（PowerShell 5.1，仓库根 D:\dev\ddsoft-oa-web）：
 *   pnpm exec tsx src/views/studio/core/layout/dsl/bench.ts
 *
 * 测量口径：
 *   - 固定 200 个 ComponentSchema 节点（42 个 autoLayout 容器 + 158 个叶子；由 buildBenchDsl 编译得到）；
 *   - pure-solve：`solveAllLayouts(toLayoutInputs(nodes))`，即既有 core/layout/solver 对 200 节点的纯求解耗时；
 *   - compile+solve：`compileDsl(dsl)` 全流程（DSL 构建 + autoLayout 输出 + reflow 多遍收敛）；
 *   - 预热 5 次后采样 31 次，记录 min / median / mean / max（ms）；Node CLI（tsx）环境实测，
 *     布局内核为纯 TS 计算、不依赖 DOM，与 jsdom 下结果一致（jsdom 仅影响文本量测）。
 *   - 阈值：200 节点求解 < 100ms；不达标时进程退出码 1。
 *
 * 20261227-chenweihua
 */

import os from 'node:os';
import process from 'node:process';
import { performance } from 'node:perf_hooks';
import { toLayoutInputs } from '../reflow';
import { solveAllLayouts } from '../solver';
import { isAutoLayoutActive } from '../types';
import { compileDsl } from './compile';
import type { DslNode, DslPageNode } from './types';

const BENCH_NODE_TARGET = 200;
const BENCH_THRESHOLD_MS = 100;
const WARMUP_RUNS = 5;
const SAMPLE_RUNS = 31;

/** 构造 200 节点性能基准 DSL（page + header 行 + grid(4 列 × 38 卡片) + footer 行） */
export function buildBenchDsl(): DslPageNode {
  const cards: DslNode[] = [];
  for (let i = 0; i < 38; i += 1) {
    cards.push({
      type: 'card',
      name: `统计卡 ${i + 1}`,
      title: `统计卡 ${i + 1}`,
      padding: 12,
      gap: 8,
      children: [
        { type: 'text', name: '指标名', text: `指标 ${i + 1}` },
        { type: 'text', name: '指标值', text: `${(i + 1) * 17} 次` },
        { type: 'button', name: '查看', text: '查看' },
        { type: 'tag', name: '状态', text: '正常' }
      ]
    });
  }
  return {
    type: 'page',
    name: '性能基准页',
    width: 1440,
    height: 4000,
    padding: 16,
    gap: 12,
    children: [
      {
        type: 'row',
        name: '页头',
        gap: 12,
        cross: 'center',
        children: [
          { type: 'text', name: '标题', grow: true, text: '布局求解性能基准（200 节点）' },
          { type: 'button', name: '刷新', text: '刷新' }
        ]
      },
      { type: 'grid', name: '基准栅格', columns: 4, gap: 12, children: cards },
      {
        type: 'row',
        name: '页脚',
        gap: 12,
        cross: 'center',
        children: [
          { type: 'text', name: '统计', grow: true, text: '共 38 项' },
          { type: 'text', name: '页码', text: '第 1 / 4 页' },
          { type: 'button', name: '下一页', text: '下一页' },
          { type: 'tag', name: '状态', text: '正常' }
        ]
      }
    ]
  };
}

/** 耗时统计（ms，保留 4 位小数） */
export interface BenchStats {
  runs: number;
  minMs: number;
  medianMs: number;
  meanMs: number;
  maxMs: number;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/** 对 ms 样本求统计量（中位数为排序后中间值/中间两值均值） */
export function summarizeSamples(samples: readonly number[]): BenchStats {
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  const min = n > 0 ? sorted[0] : 0;
  const max = n > 0 ? sorted[n - 1] : 0;
  const median = n === 0 ? 0 : n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const mean = n === 0 ? 0 : sorted.reduce((acc, v) => acc + v, 0) / n;
  return {
    runs: n,
    minMs: round4(min),
    medianMs: round4(median),
    meanMs: round4(mean),
    maxMs: round4(max)
  };
}

/** 基准结果 JSON 结构 */
export interface BenchResult {
  taskId: string;
  nodeCount: number;
  autoLayoutCount: number;
  leafCount: number;
  warmupRuns: number;
  samples: number;
  thresholdMs: number;
  pureSolve: BenchStats;
  compileAndSolve: BenchStats;
  passed: boolean;
  environment: Record<string, string>;
}

/** 执行基准并返回结构化结果（不打印；供脚本与单测复用） */
export function runBenchmarkMeasurement(): BenchResult {
  const dsl = buildBenchDsl();
  const layout = compileDsl(dsl);
  const nodes = layout.nodes;
  const nodeCount = nodes.length;
  const autoLayoutCount = nodes.filter(n => isAutoLayoutActive(n.autoLayout)).length;
  const leafCount = nodeCount - autoLayoutCount;

  for (let i = 0; i < WARMUP_RUNS; i += 1) {
    compileDsl(dsl);
    solveAllLayouts(toLayoutInputs(nodes));
  }

  const pureSolveSamples: number[] = [];
  for (let i = 0; i < SAMPLE_RUNS; i += 1) {
    const start = performance.now();
    solveAllLayouts(toLayoutInputs(nodes));
    pureSolveSamples.push(performance.now() - start);
  }

  const compileSamples: number[] = [];
  for (let i = 0; i < SAMPLE_RUNS; i += 1) {
    const start = performance.now();
    compileDsl(dsl);
    compileSamples.push(performance.now() - start);
  }

  const pureSolve = summarizeSamples(pureSolveSamples);
  const compileAndSolve = summarizeSamples(compileSamples);
  const cpus = os.cpus();
  const cpuModel = cpus.length > 0 ? cpus[0].model : 'unknown';
  const environment: Record<string, string> = {
    node: process.version,
    platform: `${process.platform} ${os.release()} ${process.arch}`,
    cpu: `${cpuModel} (${cpus.length} logical cores)`,
    memory: `${(os.totalmem() / 1024 / 1024 / 1024).toFixed(1)} GB`,
    runtime: 'Node CLI (tsx) — 布局内核纯 TS 计算，不依赖 DOM'
  };

  const passed =
    nodeCount === BENCH_NODE_TARGET &&
    pureSolve.maxMs < BENCH_THRESHOLD_MS &&
    compileAndSolve.medianMs < BENCH_THRESHOLD_MS;

  return {
    taskId: 'STUDIO-AI-04-WP1',
    nodeCount,
    autoLayoutCount,
    leafCount,
    warmupRuns: WARMUP_RUNS,
    samples: SAMPLE_RUNS,
    thresholdMs: BENCH_THRESHOLD_MS,
    pureSolve,
    compileAndSolve,
    passed,
    environment
  };
}

/** 格式化输出基准日志文本 */
export function formatBenchLog(result: BenchResult): string {
  const fmt = (s: BenchStats): string =>
    `min=${s.minMs.toFixed(4)}ms median=${s.medianMs.toFixed(4)}ms mean=${s.meanMs.toFixed(4)}ms max=${s.maxMs.toFixed(4)}ms`;
  const lines = [
    '[STUDIO-AI-04-WP1] 200 节点布局求解性能基准',
    `nodeCount=${result.nodeCount} (autoLayoutContainers=${result.autoLayoutCount}, leaves=${result.leafCount})`,
    `environment: node ${result.environment.node}; ${result.environment.platform}; cpu ${result.environment.cpu}; memory ${result.environment.memory}`,
    `runtime: ${result.environment.runtime}`,
    `measurement: warmup=${result.warmupRuns} samples=${result.samples} (ms)`,
    `pure-solve (solveAllLayouts + toLayoutInputs, ${result.nodeCount} nodes): ${fmt(result.pureSolve)}`,
    `compile+solve (compileDsl: DSL build + autoLayout output + reflow convergence, ${result.nodeCount} nodes): ${fmt(result.compileAndSolve)}`,
    `threshold: ${result.nodeCount} nodes layout solve < ${result.thresholdMs}ms -> ${result.passed ? 'PASS' : 'FAIL'}`,
    `result-json: ${JSON.stringify(result)}`
  ];
  return `${lines.join('\n')}\n`;
}

// 仅作为脚本直接执行时运行（被 spec import 时不触发输出/退出）
const entry = process.argv[1] ? process.argv[1].replace(/\\/g, '/') : '';
if (/\/bench\.(ts|mts|js|mjs)$/.test(entry)) {
  try {
    const result = runBenchmarkMeasurement();
    process.stdout.write(formatBenchLog(result));
    if (!result.passed) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(
      `[STUDIO-AI-04-WP1] benchmark failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`
    );
    process.exitCode = 1;
  }
}
