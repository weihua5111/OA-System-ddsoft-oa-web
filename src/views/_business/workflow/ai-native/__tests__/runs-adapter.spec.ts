import { describe, expect, it, vi } from 'vitest';
import { createSseParser } from '../agent/runs-sse';
import {
  mapViewPendingProposal,
  mapWireApproval,
  mapWireApprovals,
  mapWireError,
  mapWireEvent,
  mapWirePlan,
  mapWireProposal,
  mapWireResult,
  mapWireSourceRef,
  mapWireSourceRefs,
  mapWireStatus,
  mergeWireMeta,
  normalizeWireBlock
} from '../agent/runs-mapper';
import { createWorkflowRunsTransport } from '../agent/runs-transport';
import { RUNS_ERROR_CODE, WorkflowRunsError } from '../agent/runs-types';
import type { AgentRunMeta } from '../agent/types';
import { approvalCardBlock, dataTableBlock } from './helpers/fake-runs-transport';

describe('runs-sse：纯 SSE 帧解析器', () => {
  it('解析 id/event/多行 data，忽略注释心跳，支持 CRLF 与分块边界', () => {
    const parser = createSseParser();
    const frames = [
      ...parser.push('id: 1\r\nevent: message\r\ndata: {"type":"a"}\r\n\r\n'),
      ...parser.push(': ping\n\n'),
      ...parser.push('id: 2\ndata: line1\ndata: line2\n\n')
    ];
    expect(frames).toEqual([
      { id: '1', event: 'message', data: '{"type":"a"}' },
      { id: '2', data: 'line1\nline2' }
    ]);
  });

  it('CRLF 被分块截断时等待下一块，flush 时派发未闭合帧', () => {
    const parser = createSseParser();
    const first = parser.push('id: 3\r');
    expect(first).toHaveLength(0);
    const second = parser.push('\ndata: x\r\n\r\n');
    expect(second).toEqual([{ id: '3', data: 'x' }]);
    const pending = parser.push('id: 4\ndata: partial\n');
    expect(pending).toHaveLength(0);
    expect(parser.flush()).toEqual([{ id: '4', data: 'partial' }]);
    expect(parser.flush()).toEqual([]);
  });

  it('空 chunk 返回空数组，id 含 NUL 时忽略该字段', () => {
    const parser = createSseParser();
    expect(parser.push('')).toEqual([]);
    expect(parser.push('id: 1\u00002\ndata: ok\n\n')).toEqual([{ data: 'ok' }]);
  });
});

describe('runs-mapper：wire → 前端协议映射', () => {
  it('来源引用映射：D3WorkflowInstance/workflowObject/未知类型', () => {
    expect(mapWireSourceRef({ type: 'D3WorkflowInstance', id: 'INST-1', name: '请假' })).toEqual({
      type: 'workflowInstance',
      id: 'INST-1',
      title: '请假',
      route: '/workflow/workflow/mine'
    });
    expect(
      mapWireSourceRef({ type: 'workflowObject', id: 'T-9', route: '/workflow/workflow/task?id=1' })
    ).toMatchObject({
      type: 'workflowTask',
      id: 'T-9',
      route: '/workflow/workflow/task?id=1'
    });
    expect(
      mapWireSourceRef({
        type: 'query',
        id: 'workflow.todo.list',
        title: '我的待办',
        route: '/workflow/workflow/task'
      })
    ).toEqual({
      type: 'workflowTask',
      id: 'workflow.todo.list',
      title: '我的待办',
      route: '/workflow/workflow/task'
    });
    expect(mapWireSourceRef({ type: 'task', id: 'T-2', route: '/workflow/workflow/task' })).toMatchObject({
      type: 'workflowTask',
      id: 'T-2'
    });
    expect(mapWireSourceRef({ type: 'policy', id: 'fe_wf_auto_approve_policy' })).toBeNull();
    expect(mapWireSourceRef({ type: 'ActionInvocation', id: '1' })).toBeNull();
    expect(mapWireSourceRef({ type: 'workflowTask', id: '' })).toBeNull();
    expect(
      mapWireSourceRefs([
        { type: 'workflowTask', id: 'T-1' },
        { type: 'workflowTask', id: 'T-1' },
        { type: 'ActionInvocation', id: '2' }
      ])
    ).toHaveLength(1);
  });

  it('块校验：合法块通过，非法块降级为提示块并保留 actions 白名单', () => {
    const card = normalizeWireBlock(
      approvalCardBlock(
        { id: 'prop-s1', capabilityId: 'workflow.instance.start', actionLabel: '发起流程', idempotencyKey: 'rk-1' },
        'pending_confirmation'
      )
    );
    expect(card.fallback).toBe(false);
    expect(card.block.type).toBe('approvalCard');
    expect(card.block.data).toMatchObject({ capabilityId: 'workflow.instance.start', state: 'pending_confirmation' });

    const invalidType = normalizeWireBlock({ id: 'blk-x', type: 'mystery', dataReady: true, data: {} });
    expect(invalidType.fallback).toBe(true);
    expect(invalidType.block).toMatchObject({ id: 'blk-wf-invalid-blk-x', type: 'notice', dataReady: false });
    expect(invalidType.block.notice).toContain('未知块类型');

    expect(normalizeWireBlock({ id: 'blk-y', type: 'notice', data: {} }).fallback).toBe(true);
    expect(normalizeWireBlock({ id: '', type: 'notice', dataReady: true, data: {} }).fallback).toBe(true);
    expect(
      normalizeWireBlock({ id: 'blk-card', type: 'approvalCard', dataReady: true, data: { capabilityId: 'x' } })
        .fallback
    ).toBe(true);

    const table = normalizeWireBlock({
      ...dataTableBlock(),
      actions: [
        { id: 'a1', label: '打开', kind: 'ROUTE', route: '/workflow/workflow/task' },
        { id: 'a2', label: '坏路由', kind: 'ROUTE', route: '//evil' },
        { id: 'a3', label: '未知能力', kind: 'CAPABILITY', capabilityId: 'not.exists' }
      ]
    });
    expect(table.fallback).toBe(false);
    // 非法 ROUTE 被 mapper 过滤；CAPABILITY 白名单在 runtime applyBlock 渲染前按能力注册表二次过滤
    expect(table.block.actions?.map(item => item.id)).toEqual(['a1', 'a3']);
  });

  it('计划/提案/结果映射', () => {
    const plan = mapWirePlan([
      { stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: '查询' },
      { capabilityId: 'workflow.inst.detail', dependsOn: ['s1'] },
      { stepId: 's3', reason: '缺少能力' }
    ]);
    expect(plan).toHaveLength(2);
    expect(plan[1]).toMatchObject({ stepId: 's2', capabilityId: 'workflow.inst.detail', dependsOn: ['s1'] });

    const proposal = mapWireProposal({
      id: 'prop-s1',
      capabilityId: 'workflow.instance.start',
      actionLabel: '发起流程',
      params: { title: '测试' },
      paramsPreview: { title: '测试', nested: { a: 1 } },
      riskLevel: 'HIGH',
      approvalRoute: '/workflow/workflow/task',
      idempotencyKey: 'rk-1',
      state: 'pending_approval',
      approvalId: '9001'
    });
    expect(proposal).toMatchObject({
      id: 'prop-s1',
      stepId: 's1',
      riskLevel: 'HIGH',
      state: 'pending_approval',
      approvalId: '9001',
      hitlId: '9001',
      paramsPreview: { title: '测试', nested: '{"a":1}' }
    });
    expect(mapWireProposal({ capabilityId: 'x' })).toMatchObject({
      id: 'prop-x',
      riskLevel: 'MID',
      state: 'pending_confirmation',
      approvalRoute: '/workflow/workflow/task'
    });
    expect(mapWireProposal(null)).toBeNull();
    expect(mapViewPendingProposal(null)).toBeNull();

    const result = mapWireResult({
      blocks: [{ id: 'blk-bad', type: 'mystery', dataReady: true, data: {} }],
      sourceRefs: [{ type: 'workflowTask', id: 'T-1' }],
      dataReady: true,
      data: { count: 1 },
      demo: true,
      traceId: 'TRACE-1',
      notice: '提示',
      llm: { status: 'DEGRADED', code: 'AI_MODEL_TIMEOUT', notice: '模型超时已降级' },
      llmReview: { note: 'ok' },
      modelSuggestions: [{ text: '建议' }]
    });
    expect(result.fallbackCount).toBe(1);
    expect(result.blocks[0].type).toBe('notice');
    expect(result.demo).toBe(true);
    expect(result.traceId).toBe('TRACE-1');
    expect(result.rawResult).toEqual({ count: 1 });
    expect(result.llm).toEqual({ status: 'DEGRADED', code: 'AI_MODEL_TIMEOUT', notice: '模型超时已降级' });
    expect(result.modelSuggestions).toEqual([{ text: '建议' }]);
  });

  it('事件映射：retry / chain.resolved / plan.degraded / 终态 / 未知事件', () => {
    const at = '2026-12-29T00:00:00.000Z';
    expect(mapWireEvent({ type: 'run.retry', retryOf: 'RUN-1', startIndex: 1 }, 'RUN-1', at)).toEqual({
      type: 'run.retry.requested',
      runId: 'RUN-1',
      runCode: 'RUN-1',
      at
    });
    expect(
      mapWireEvent(
        { type: 'chain.resolved', stepId: 's2', resolved: [{ stepId: 's1', path: 'todos[0].taskId' }] },
        'RUN-1',
        at
      )
    ).toEqual({
      type: 'chain.resolved',
      runId: 'RUN-1',
      stepId: 's2',
      refs: [{ stepId: 's1', path: 'todos[0].taskId' }],
      at
    });
    expect(mapWireEvent({ type: 'plan.degraded', code: 'AI_MODEL_TIMEOUT' }, 'RUN-1', at)).toMatchObject({
      type: 'plan.degraded',
      code: 'AI_MODEL_TIMEOUT'
    });
    expect(mapWireEvent({ type: 'run.completed', summary: '完成', outcome: 'REJECTED' }, 'RUN-1', at)).toEqual({
      type: 'run.completed',
      runId: 'RUN-1',
      summary: '完成',
      outcome: 'REJECTED',
      at
    });
    expect(mapWireEvent({ type: 'run.failed', code: 'X', message: '失败', retryable: true }, 'RUN-1', at)).toEqual({
      type: 'run.failed',
      runId: 'RUN-1',
      code: 'X',
      message: '失败',
      retryable: true,
      at
    });
    expect(mapWireEvent({ type: 'run.cancelled', reason: '用户取消' }, 'RUN-1', at)).toMatchObject({
      type: 'run.cancelled',
      reason: '用户取消'
    });
    expect(mapWireEvent({ type: 'unknown.type' }, 'RUN-1', at)).toBeNull();
    expect(mapWireEvent(null, 'RUN-1', at)).toBeNull();

    const completed = mapWireEvent(
      {
        type: 'tool.completed',
        stepId: 's1',
        capabilityId: 'workflow.todo.list',
        result: { blocks: [dataTableBlock()], dataReady: true, demo: false }
      },
      'RUN-1',
      at
    );
    expect(completed).toMatchObject({
      type: 'tool.completed',
      stepId: 's1',
      capabilityId: 'workflow.todo.list',
      result: { demo: false, blocks: [{ id: 'blk-wf-list-table' }] }
    });
    const approval = mapWireEvent(
      {
        type: 'approval.required',
        proposal: { id: 'prop-s1', capabilityId: 'workflow.instance.start', actionLabel: '发起流程' }
      },
      'RUN-1',
      at
    );
    expect(approval).toMatchObject({ type: 'approval.required', proposal: { id: 'prop-s1' } });
    expect(mapWireEvent({ type: 'approval.required', proposal: {} }, 'RUN-1', at)).toBeNull();
  });

  it('meta / 错误 / 审批单 / 状态映射', () => {
    const base: AgentRunMeta = { mode: 'auto', planner: 'p1', startedAt: 't0' };
    const merged = mergeWireMeta(base, {
      mode: 'model',
      planner: 'llm-plan-v1',
      provider: 'deepseek',
      model: 'deepseek-chat',
      promptVersion: 'v2',
      elapsedMs: 120,
      stepCount: 2,
      repairedPlan: true,
      requestedMode: 'model',
      llmDegraded: false,
      llmSkipped: '',
      llmError: { code: 'E1', message: '降级' },
      retryOf: 'RUN-1',
      startIndex: 1
    });
    expect(merged).toMatchObject({
      mode: 'model',
      planner: 'llm-plan-v1',
      provider: 'deepseek',
      model: 'deepseek-chat',
      promptVersion: 'v2',
      elapsedMs: 120,
      stepCount: 2,
      repairedPlan: true,
      requestedMode: 'model',
      llmDegraded: false,
      llmError: { code: 'E1', message: '降级' },
      retryOf: 'RUN-1',
      startIndex: 1
    });
    expect(mergeWireMeta(base, { mode: 'demo' }).mode).toBe('deterministic');
    expect(mergeWireMeta(base, { unknown: 1 })).toEqual(base);
    expect(mergeWireMeta(base, null)).toEqual(base);

    expect(mapWireError({ code: 'AI_RUN_FAILED', message: '失败', retryable: true })).toEqual({
      code: 'AI_RUN_FAILED',
      message: '失败',
      retryable: true
    });
    expect(mapWireError(null)).toBeNull();

    const rejected = mapWireApproval({
      approvalId: '9001',
      proposalId: 'prop-s1',
      toolCode: 'workflow.instance.start',
      status: 'REJECTED',
      approverId: 'u2',
      rejectReason: '不合规',
      approveTime: '2026-12-29T01:00:00Z'
    });
    expect(rejected).toEqual({
      proposalId: 'prop-s1',
      capabilityId: 'workflow.instance.start',
      state: 'rejected',
      hitlId: '9001',
      approver: 'u2',
      error: '不合规',
      rejectedAt: '2026-12-29T01:00:00Z'
    });
    const approved = mapWireApproval({
      id: '9002',
      proposalId: 'prop-s1',
      toolCode: 'workflow.instance.start',
      status: 'APPROVED',
      approveTime: '2026-12-29T01:00:00Z'
    });
    expect(approved).toMatchObject({ state: 'approved', hitlId: '9002', approvedAt: '2026-12-29T01:00:00Z' });
    expect(mapWireApproval({ proposalId: 'p1' })).toBeNull();
    expect(mapWireApprovals([null, { proposalId: 'p', toolCode: 'c', status: 'PENDING' }])).toHaveLength(1);
    expect(mapWireStatus('SUCCESS')).toBe('completed');
    expect(mapWireStatus('running')).toBe('executing');
    expect(mapWireStatus('awaiting_approval')).toBe('awaiting_approval');
    expect(mapWireStatus('weird')).toBeNull();
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  const text = body === undefined ? '' : JSON.stringify(body);
  return {
    ok: status < 400,
    status,
    headers: { get: () => 'application/json' },
    text: async () => text
  } as unknown as Response;
}

function streamResponse(chunks: string[], contentType = 'text/event-stream'): Response {
  let index = 0;
  const reader = {
    read: async () => {
      if (index >= chunks.length) return { done: true, value: undefined };
      const value = new TextEncoder().encode(chunks[index]);
      index += 1;
      return { done: false, value };
    },
    cancel: async () => undefined
  };
  return {
    ok: true,
    status: 200,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-type' ? contentType : null) },
    body: { getReader: () => reader },
    text: async () => ''
  } as unknown as Response;
}

function makeTransport(
  fetchImpl: ReturnType<typeof vi.fn>,
  overrides: { refresh?: () => Promise<'ok' | 'unavailable' | 'unauthorized'> } = {}
) {
  const refresh = overrides.refresh ?? (async () => 'ok' as const);
  const transport = createWorkflowRunsTransport({
    fetchImpl: fetchImpl as unknown as typeof fetch,
    authorization: () => 'Bearer tok',
    baseURL: () => 'http://api.test/',
    refresh,
    clientId: 'cid-1'
  });
  return { transport, refresh };
}

describe('runs-transport：HTTP / SSE 传输实现', () => {
  it('createRun：URL / 鉴权头 / JSON 体 / 信封解包', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ code: 200, data: { runId: 'RUN-1', status: 'PLANNING' } }));
    const { transport } = makeTransport(fetchImpl);
    const view = await transport.createRun({ prompt: '查看我的待办', mode: 'auto', clientRequestId: 'wf-1' });
    expect(view.runId).toBe('RUN-1');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/workai/assistant/runs');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok',
      clientid: 'cid-1'
    });
    expect(JSON.parse(String(init.body))).toMatchObject({ prompt: '查看我的待办', mode: 'auto' });
  });

  it('401 刷新 token 后重试一次并带新鉴权头；刷新不可用则抛错', async () => {
    let token = 'old';
    const fetchMock = vi.fn(async () => jsonResponse({ message: '未登录' }, 401));
    const refresh = vi.fn(async () => {
      token = 'new';
      return 'ok' as const;
    });
    const transport = createWorkflowRunsTransport({
      fetchImpl: fetchMock as unknown as typeof fetch,
      authorization: () => `Bearer ${token}`,
      baseURL: () => 'http://api.test',
      refresh,
      clientId: 'cid-1'
    });
    await expect(transport.getRun('RUN-1')).rejects.toMatchObject({ status: 401, code: RUNS_ERROR_CODE.http });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].headers).toMatchObject({
      Authorization: 'Bearer new'
    });

    const always401 = vi.fn(async () => jsonResponse({ code: 'AUTH_FAIL', msg: '登录失效' }, 401));
    const { transport: t2 } = makeTransport(always401, { refresh: vi.fn(async () => 'unavailable' as const) });
    await expect(t2.getRun('RUN-1')).rejects.toMatchObject({ status: 401, code: 'AUTH_FAIL', message: '登录失效' });
    expect(always401).toHaveBeenCalledTimes(1);
  });

  it('业务失败信封 / HTTP 错误 / 网络错误 / 取消错误归一', async () => {
    const biz = vi.fn(async () => jsonResponse({ code: 500, msg: '业务异常', data: null }));
    const { transport: t1 } = makeTransport(biz);
    await expect(t1.getRun('R')).rejects.toMatchObject({ status: 200, code: '500', message: '业务异常' });

    const http = vi.fn(async () => jsonResponse({ code: 'AI_RUN_NOT_FOUND', msg: '运行不存在' }, 404));
    const { transport: t2 } = makeTransport(http);
    await expect(t2.getRun('R')).rejects.toMatchObject({
      status: 404,
      code: 'AI_RUN_NOT_FOUND',
      message: '运行不存在'
    });

    const conflict = vi.fn(async () => jsonResponse(undefined, 409));
    const { transport: t3 } = makeTransport(conflict);
    await expect(t3.retryRun('R')).rejects.toMatchObject({ status: 409, code: 'AI_RUN_CONFLICT' });

    const network = vi.fn(async () => {
      throw new Error('connect refused');
    });
    const { transport: t4 } = makeTransport(network);
    await expect(t4.getRun('R')).rejects.toMatchObject({
      status: 0,
      code: RUNS_ERROR_CODE.network,
      message: expect.stringContaining('connect refused')
    });

    const aborted = vi.fn(async () => {
      throw new DOMException('aborted', 'AbortError');
    });
    const { transport: t5 } = makeTransport(aborted);
    await expect(t5.getRun('R')).rejects.toMatchObject({ status: 0, code: RUNS_ERROR_CODE.aborted });
  });

  it('confirm / cancel / retry / approve / reject 路径与方法', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes('/workai/my/approvals/')) return jsonResponse({ code: 200, data: { status: 'APPROVED' } });
      return jsonResponse({ runId: 'R', status: 'OK' });
    });
    const { transport } = makeTransport(fetchImpl);
    await transport.confirmRun('R1', {
      stepId: 's1',
      proposalId: 'prop-s1',
      idempotencyKey: 'rk-1',
      decision: 'CONFIRM'
    });
    await transport.cancelRun('R1', { reason: '用户取消' });
    await transport.retryRun('R1');
    expect(await transport.approveApproval('9001')).toEqual({ status: 'APPROVED' });
    await transport.rejectApproval('9001', '不合规');
    const calls = fetchImpl.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toBe('http://api.test/workai/assistant/runs/R1/confirm');
    expect(JSON.parse(String(calls[0][1].body))).toMatchObject({ decision: 'CONFIRM', stepId: 's1' });
    expect(calls[1][0]).toBe('http://api.test/workai/assistant/runs/R1/cancel');
    expect(calls[2][0]).toBe('http://api.test/workai/assistant/runs/R1/retry');
    expect(calls[2][1].body).toBe('{}');
    expect(calls[3][0]).toBe('http://api.test/workai/my/approvals/9001/approve');
    expect(calls[3][1].method).toBe('POST');
    expect((calls[3][1].headers as Record<string, string>)['Content-Type']).toBeUndefined();
    expect(calls[4][0]).toBe('http://api.test/workai/my/approvals/9001/reject');
    expect(JSON.parse(String(calls[4][1].body))).toEqual({ reason: '不合规' });
  });

  it('streamRun：传递 Last-Event-ID 与 query，按帧解析 JSON 并回调', async () => {
    const fetchImpl = vi.fn(async () =>
      streamResponse([
        'id: 1\nevent: message\ndata: {"type":"run.started"}\n\n',
        'id: 2\ndata: not-json\n\n',
        ': ping\n\nid: 3\ndata: {"type":"run.completed"}\n\n'
      ])
    );
    const { transport } = makeTransport(fetchImpl);
    const frames: Array<{ id?: string; parsed: unknown }> = [];
    await transport.streamRun('R1', {
      lastEventId: '0',
      onEvent: (frame, parsed) => frames.push({ id: frame.id, parsed })
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/workai/assistant/runs/R1/events?lastEventId=0');
    expect(init.headers).toMatchObject({ Accept: 'text/event-stream', 'Last-Event-ID': '0' });
    expect(frames.map(item => item.id)).toEqual(['1', '2', '3']);
    expect(frames[0].parsed).toEqual({ type: 'run.started' });
    expect(frames[1].parsed).toBeNull();
    expect(frames[2].parsed).toEqual({ type: 'run.completed' });
  });

  it('streamRun：非 SSE 响应抛 HTTP 错误，读流中断抛 STREAM_FAILED', async () => {
    const notSse = vi.fn(async () => jsonResponse({ code: 'AI_RUN_NOT_FOUND', msg: '不存在' }, 404));
    const { transport: t1 } = makeTransport(notSse);
    await expect(t1.streamRun('R1', { onEvent: vi.fn() })).rejects.toMatchObject({
      status: 404,
      code: 'AI_RUN_NOT_FOUND'
    });

    const broken = {
      ok: true,
      status: 200,
      headers: { get: () => 'text/event-stream' },
      body: {
        getReader: () => ({
          read: async () => {
            throw new Error('socket hang up');
          },
          cancel: async () => undefined
        })
      }
    } as unknown as Response;
    const fetchBroken = vi.fn(async () => broken);
    const { transport: t2 } = makeTransport(fetchBroken);
    await expect(t2.streamRun('R1', { onEvent: vi.fn() })).rejects.toMatchObject({
      status: 0,
      code: RUNS_ERROR_CODE.streamFailed,
      message: expect.stringContaining('socket hang up')
    });
    expect(new WorkflowRunsError(500, 'X', 'm')).toBeInstanceOf(Error);
  });
});
