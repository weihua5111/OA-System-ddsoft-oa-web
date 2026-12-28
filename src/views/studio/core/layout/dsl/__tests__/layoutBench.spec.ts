/**
 * STUDIO-AI-04-WP1 单测：200 节点布局求解性能（< 100ms；实测值另见 bench-wp1.log）。
 * 20261227-chenweihua
 */

import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { buildBenchDsl, runBenchmarkMeasurement } from '../bench';
import { compileDsl } from '../compile';
import { toLayoutInputs } from '../../reflow';
import { solveAllLayouts } from '../../solver';
import { validateLayoutGeometry } from '../validate';

describe('200 节点布局求解性能（< 100ms）', () => {
  it('基准 DSL 编译后恰为 200 节点，且几何合法', () => {
    const layout = compileDsl(buildBenchDsl());
    expect(layout.nodes).toHaveLength(200);
    expect(layout.violations).toEqual([]);
    expect(validateLayoutGeometry(layout.nodes).issues).toEqual([]);
  });

  it('既有 solver（solveAllLayouts）对 200 节点求解：9 次采样中位数 < 100ms', () => {
    const layout = compileDsl(buildBenchDsl());
    const nodes = layout.nodes;
    // 预热 1 次
    solveAllLayouts(toLayoutInputs(nodes));
    const samples: number[] = [];
    for (let i = 0; i < 9; i += 1) {
      const start = performance.now();
      solveAllLayouts(toLayoutInputs(nodes));
      samples.push(performance.now() - start);
    }
    const sorted = [...samples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    expect(median).toBeLessThan(100);
  });

  it('完整基准测量（31 次采样）达标：pure-solve 与 compile+solve 均 < 100ms', () => {
    const result = runBenchmarkMeasurement();
    expect(result.nodeCount).toBe(200);
    expect(result.autoLayoutCount).toBe(42);
    expect(result.samples).toBe(31);
    expect(result.passed).toBe(true);
    expect(result.pureSolve.maxMs).toBeLessThan(100);
    expect(result.compileAndSolve.medianMs).toBeLessThan(100);
  });
});
