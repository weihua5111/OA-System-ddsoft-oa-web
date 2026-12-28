/**
 * 预览运行时一致性单测（STUDIO-FE-08）。
 * 验证同一动作链在「直接 runActions」与「节点触发器 / 页面生命周期」路径下产生一致状态，
 * 证明共享同一执行层与低代码执行器，并静态核对预览/取数接线与禁止直连约束。
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import type { EventAction, StudioEvent } from '../../types/event';
import { type LowcodeExecutorDeps, createLowcodeExecutor } from './actionExecutors';
import { runActions } from './actions';
import { createEventRuntime, dispatchNodeTrigger, dispatchPageLifecycle } from './runtime';

const here = dirname(fileURLToPath(import.meta.url));

const baseHooks = {
  navigate: () => undefined,
  back: () => undefined,
  openUrl: () => undefined
};

function btn(events: StudioEvent[]): ComponentSchema {
  return {
    id: 'consistency-btn',
    type: 'button',
    name: '按钮',
    left: 0,
    top: 0,
    width: 80,
    height: 32,
    rotate: 0,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    events
  } as ComponentSchema;
}

function makeDeps(): {
  deps: LowcodeExecutorDeps;
  toast: ReturnType<typeof vi.fn>;
  resolveDataSource: ReturnType<typeof vi.fn>;
} {
  const toast = vi.fn();
  const resolveDataSource = vi.fn(async () => ({ ok: true as const, status: 'success' as const, data: { rows: [1] } }));
  const deps: LowcodeExecutorDeps = {
    resolveDataSource,
    validateForm: () => ({ ok: true, failures: [] }),
    openDrawer: () => true,
    refreshComponent: () => true,
    toast
  };
  return { deps, toast, resolveDataSource };
}

function chain(): EventAction[] {
  return [
    { type: 'setVariable', variable: { id: 'score', value: 99 } },
    {
      type: 'conditional',
      conditions: [
        {
          clauses: [{ expression: 'score > 60' }],
          actions: [
            { type: 'showHide', targetId: 'n1', mode: 'hide' },
            { type: 'openDrawer', targetId: 'drawer-1' }
          ]
        }
      ]
    },
    { type: 'openOverlay', targetId: 'ov-1' },
    { type: 'fetchData', targetId: 'ds-1' },
    { type: 'validateForm', targetId: 'form-1' },
    { type: 'toast', params: { message: '已完成' } }
  ];
}

function snapshotState(rt: ReturnType<typeof createEventRuntime>): unknown {
  return {
    variables: Array.from(rt.variables.entries()),
    overrides: Array.from(rt.nodeOverrides.entries()),
    overlays: rt.overlays.map(o => o.nodeId)
  };
}

describe('runtime 一致性：直接 runActions vs 节点触发器 vs 页面生命周期', () => {
  it('同一动作链（含低代码）两条路径状态与执行器调用一致', async () => {
    const actions = chain();
    const { deps: depsA, toast: toastA, resolveDataSource: resolveA } = makeDeps();
    const { deps: depsB, toast: toastB, resolveDataSource: resolveB } = makeDeps();
    const rtA = createEventRuntime('p1', [
      { id: 'score', name: 'score', type: 'number', scope: 'page', defaultValue: 0 }
    ]);
    const rtB = createEventRuntime('p1', [
      { id: 'score', name: 'score', type: 'number', scope: 'page', defaultValue: 0 }
    ]);

    await runActions(actions, baseHooks, {
      runtime: rtA,
      lowcode: true,
      lowcodeExecutor: createLowcodeExecutor(depsA)
    });

    const handled = await dispatchNodeTrigger(btn([{ id: 'e1', trigger: 'click', actions }]), 'click', baseHooks, rtB, {
      lowcode: true,
      lowcodeExecutor: createLowcodeExecutor(depsB)
    });
    expect(handled).toBe(true);

    expect(snapshotState(rtB)).toEqual(snapshotState(rtA));
    expect(rtA.variables.get('score')).toBe(99);
    expect(rtA.nodeOverrides.get('n1')).toEqual({ hidden: true });
    expect(rtB.overlays.map(o => o.nodeId)).toEqual(['ov-1']);
    expect(toastA).toHaveBeenCalledWith('已完成');
    expect(toastB).toHaveBeenCalledWith('已完成');
    expect(resolveA).toHaveBeenCalledWith('ds-1', undefined);
    expect(resolveB).toHaveBeenCalledWith('ds-1', undefined);
  });

  it('页面生命周期与直接 runActions 的核心动作链状态一致', async () => {
    const coreActions: EventAction[] = [
      { type: 'setVariable', variable: { id: 'score', value: 42 } },
      {
        type: 'conditional',
        conditions: [
          {
            clauses: [{ expression: 'score >= 10' }],
            actions: [{ type: 'showHide', targetId: 'n2', mode: 'hide' }]
          }
        ]
      }
    ];
    const direct = createEventRuntime('p1', [
      { id: 'score', name: 'score', type: 'number', scope: 'page', defaultValue: 0 }
    ]);
    await runActions(coreActions, baseHooks, {
      runtime: direct,
      evalContext: { variables: direct.variables, builtins: direct.builtins }
    });
    const lifecycle = createEventRuntime('p1', [
      { id: 'score', name: 'score', type: 'number', scope: 'page', defaultValue: 0 }
    ]);
    await dispatchPageLifecycle([{ id: 'pe1', trigger: 'pageLoad', actions: coreActions }], baseHooks, lifecycle, [
      'pageLoad'
    ]);
    expect(snapshotState(lifecycle)).toEqual(snapshotState(direct));
    expect(lifecycle.seq).toBe(1);
  });
});

describe('运行时接线与安全静态核对（STUDIO-FE-08）', () => {
  function readStudio(rel: string): string {
    return readFileSync(join(here, rel), 'utf8');
  }

  it('usePrototypeRuntime：低代码走共享执行器 + Action Mesh + 受管取数 + 诊断', () => {
    const src = readStudio('../../composables/usePrototypeRuntime.ts');
    expect(src).toContain('createLowcodeExecutor');
    expect(src).toContain('invokeAction: body => invokeAction(body)');
    expect(src).toContain('lowcodeExecutor: runLowcodeThroughExecutor');
    expect(src).toContain('fetchDataSourceResult(source,');
    expect(src).toContain('recordRuntimeData');
    expect(src).toContain('runtimeNotice');
  });

  it('preview/index.vue：错误边界 + 诊断开关 + 可恢复提示，不再静默吞异步异常', () => {
    const src = readStudio('../../preview/index.vue');
    expect(src).toContain('StudioErrorBoundary');
    expect(src).toContain('setRuntimeDiagnosticsEnabled(isStudioDebugQuery(raw))');
    expect(src).toContain('recordBoundaryError(err,');
    expect(src).toContain('v-if="runtimeNotice"');
    expect(src).not.toContain('.catch(() => undefined)');
  });

  it('fetchSource：代码中不存在浏览器直连外网请求，仅经受管代理端点', () => {
    const raw = readStudio('../data/fetchSource.ts');
    const code = raw
      .split('\n')
      .filter(line => !/^\s*(?:\*|\/\/|\/\*)/.test(line))
      .join('\n');
    expect(code).not.toMatch(/\bfetch\s*\(/);
    expect(code).not.toMatch(/new\s+XMLHttpRequest|new\s+WebSocket|new\s+EventSource|navigator\.sendBeacon/);
    expect(code).toContain('url: DATA_SOURCE_PROXY_ENDPOINT');
    expect(code).toContain("DATA_SOURCE_PROXY_ENDPOINT = '/studio/data-source/proxy'");
  });
});
