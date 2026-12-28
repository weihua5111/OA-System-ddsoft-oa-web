/**
 * STUDIO-FE-04：SSE v2 生成客户端单测。
 * 覆盖：12 事件解析、非法 JSON/未知事件/缺字段容错诊断、abort、401 刷新重试一次、
 * MODEL_TRUNCATED 自动升档重试一次（≤32768 才升档）、错误映射、历史查询归一化。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cancelGenerationRun,
  createGenerationStream,
  decodeGenerationEvent,
  fetchGenerationRunDetail,
  fetchGenerationRuns,
  mapGenerationError,
  parseGenerationSseBlock,
  runFailureReason,
  runGenerationWithBudgetUpgrade
} from '../generationClient';
import {
  type GenerationDraftPayload,
  type GenerationRequest,
  type GenerationV2Event,
  WORKBENCH_MAX_OUTPUT_TOKENS
} from '../generationTypes';

const tokenState = vi.hoisted(() => ({
  token: 'session-token-for-test',
  ensureCalls: 0,
  refreshCalls: 0
}));

vi.mock('@/utils/auth/tokenStore', () => ({
  ensureSessionToken: vi.fn(async () => {
    tokenState.ensureCalls += 1;
  }),
  getSessionToken: vi.fn(() => tokenState.token),
  refreshSessionToken: vi.fn(async () => {
    tokenState.refreshCalls += 1;
  })
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: () => ({ baseURL: 'http://test.local' })
}));

const requestMock = vi.hoisted(() => vi.fn());

vi.mock('@/service/request', () => ({
  request: requestMock
}));

interface SseFrame {
  event: string;
  data: unknown;
}

function frame(event: string, data: unknown): string {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);
  return `event: ${event}\ndata: ${payload}\n\n`;
}

function makeResponse(frames: SseFrame[] | string, options: { status?: number; chunkSize?: number } = {}) {
  const text = typeof frames === 'string' ? frames : frames.map(item => frame(item.event, item.data)).join('');
  const bytes = new TextEncoder().encode(text);
  const chunkSize = options.chunkSize ?? 19;
  const status = options.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    body: {
      getReader() {
        let offset = 0;
        return {
          async read() {
            if (offset >= bytes.length) return { done: true, value: undefined };
            const slice = bytes.slice(offset, offset + chunkSize);
            offset += chunkSize;
            return { done: false, value: slice };
          }
        };
      }
    }
  };
}

const draftPreview: Record<string, unknown> = {
  pageId: 'p1',
  projectId: 'proj1',
  baseRevision: 3,
  mode: 'patch',
  upserts: [
    { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 120, height: 24, props: { text: '登录' } }
  ],
  deletes: [],
  changes: [{ nodeId: 'n1', kind: 'added' }]
};

const draftPayload: GenerationDraftPayload = {
  draftId: 1024,
  targetType: 'PAGE_PATCH',
  baseRevision: 3,
  preview: draftPreview
};

const baseRequest: GenerationRequest = {
  prompt: '生成一个登录页',
  intent: 'EDIT_PAGE',
  targetType: 'PAGE_PATCH',
  pageId: 'p1',
  baseRevision: 3,
  projectId: 'proj1',
  maxOutputTokens: 32768,
  protocol: 'v2'
};

const allEvents: { event: string; data: Record<string, unknown>; type: string }[] = [
  {
    event: 'run_started',
    data: { type: 'run_started', runId: 'run-1', sessionId: 'sess-1', intent: 'EDIT_PAGE' },
    type: 'run_started'
  },
  {
    event: 'plan',
    data: {
      type: 'plan',
      archetype: '登录页',
      sections: ['头部'],
      components: ['text'],
      dataNeeds: [],
      assumptions: ['a'],
      questions: ['q']
    },
    type: 'plan'
  },
  { event: 'delta', data: { type: 'delta', sectionIndex: 0, text: '第一步' }, type: 'delta' },
  {
    event: 'sir',
    data: {
      type: 'sir',
      source: 'IMAGE',
      viewport: '1440x900',
      sections: [{ id: 's1' }],
      charts: [],
      tokens: { primary: '#1677ff' },
      confidence: 0.91
    },
    type: 'sir'
  },
  {
    event: 'section',
    data: { type: 'section', sectionIndex: 0, nodes: [{ id: 'n1', type: 'text' }] },
    type: 'section'
  },
  {
    event: 'visual_diff',
    data: {
      type: 'visual_diff',
      round: 1,
      ssim: 0.93,
      blockConsistency: 0.9,
      textAccuracy: 0.95,
      diffs: [{ id: 'd1' }]
    },
    type: 'visual_diff'
  },
  {
    event: 'validation',
    data: { type: 'validation', ok: false, errors: [{ path: 'nodes[0]', code: 'MISSING_PROP', message: '缺少文本' }] },
    type: 'validation'
  },
  {
    event: 'repair',
    data: {
      type: 'repair',
      round: 1,
      errors: [{ path: 'nodes[0]', code: 'MISSING_PROP', message: '缺少文本', hint: '补充 text' }]
    },
    type: 'repair'
  },
  {
    event: 'diff',
    data: {
      type: 'diff',
      added: ['n1'],
      updated: [],
      removed: [],
      summary: { added: 1, updated: 0, removed: 0, nodeCount: 1, existingNodeCount: 0, mode: 'replace' }
    },
    type: 'diff'
  },
  { event: 'draft', data: { type: 'draft', ...draftPayload }, type: 'draft' },
  { event: 'error', data: { type: 'error', code: 'AI_BUSY', message: '服务繁忙', retryable: true }, type: 'error' },
  {
    event: 'done',
    data: {
      type: 'done',
      runId: 'run-1',
      status: 'SUCCEEDED',
      usage: { promptTokens: 120, completionTokens: 340, latencyMs: 1800 }
    },
    type: 'done'
  }
];

const successFrames: SseFrame[] = [
  { event: 'run_started', data: allEvents[0].data },
  { event: 'plan', data: allEvents[1].data },
  { event: 'delta', data: allEvents[2].data },
  { event: 'section', data: allEvents[4].data },
  { event: 'validation', data: { type: 'validation', ok: true, errors: [] } },
  { event: 'diff', data: allEvents[8].data },
  { event: 'draft', data: allEvents[9].data },
  {
    event: 'done',
    data: {
      type: 'done',
      runId: 'run-1',
      status: 'SUCCEEDED',
      usage: { promptTokens: 120, completionTokens: 340, latencyMs: 1800 }
    }
  }
];

const fetchMock = vi.fn();

function lastFetchBody(callIndex: number): GenerationRequest {
  const init = fetchMock.mock.calls[callIndex]?.[1] as RequestInit | undefined;
  return JSON.parse(String(init?.body ?? '{}')) as GenerationRequest;
}

describe('STUDIO-FE-04 SSE v2 事件解析与容错', () => {
  beforeEach(() => {
    tokenState.ensureCalls = 0;
    tokenState.refreshCalls = 0;
    fetchMock.mockReset();
    requestMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('按 v2 协议解码全部 12 类事件并保留载荷', () => {
    const decodedTypes: string[] = [];
    for (const item of allEvents) {
      const result = decodeGenerationEvent(item.event, JSON.stringify(item.data));
      expect(result.diagnostic).toBeUndefined();
      expect(result.event?.type).toBe(item.type);
      decodedTypes.push(result.event!.type);
    }
    expect(decodedTypes).toEqual([
      'run_started',
      'plan',
      'delta',
      'sir',
      'section',
      'visual_diff',
      'validation',
      'repair',
      'diff',
      'draft',
      'error',
      'done'
    ]);
    const sirEvent = decodeGenerationEvent('sir', JSON.stringify(allEvents[3].data)).event;
    expect(sirEvent?.type === 'sir' && sirEvent.payload.confidence).toBe(0.91);
    const draftEvent = decodeGenerationEvent('draft', JSON.stringify(allEvents[9].data)).event;
    expect(draftEvent?.type === 'draft' && draftEvent.payload.draftId).toBe(1024);
  });

  it('非法 JSON / 未知事件 / 缺字段 / 缺事件名只产诊断且不抛错', () => {
    const badJson = decodeGenerationEvent('plan', '{not-json');
    expect(badJson.event).toBeUndefined();
    expect(badJson.diagnostic?.kind).toBe('invalid_json');

    const unknown = decodeGenerationEvent('mystery_event', '{"type":"mystery_event"}');
    expect(unknown.diagnostic?.kind).toBe('unknown_event');

    const missingFields = decodeGenerationEvent(
      'plan',
      JSON.stringify({ type: 'plan', archetype: 'x', sections: 'oops' })
    );
    expect(missingFields.diagnostic?.kind).toBe('invalid_payload');

    const missingName = decodeGenerationEvent('', '{"foo":1}');
    expect(missingName.diagnostic?.kind).toBe('missing_event');

    const repairRound = decodeGenerationEvent('repair', JSON.stringify({ type: 'repair', round: 9, errors: [] }));
    expect(repairRound.diagnostic?.kind).toBe('invalid_payload');

    const missingDraft = decodeGenerationEvent('draft', JSON.stringify({ type: 'draft' }));
    expect(missingDraft.diagnostic?.kind).toBe('invalid_payload');
  });

  it('parseGenerationSseBlock 支持多行 data 并忽略注释行', () => {
    const block = [': keep-alive', 'event: delta', 'data: {"sectionIndex":0,', 'data: "text":"hi"}'].join('\n');
    const parsed = parseGenerationSseBlock(block);
    expect(parsed?.eventName).toBe('delta');
    expect(parsed?.data).toBe('{"sectionIndex":0,\n"text":"hi"}');
    expect(parseGenerationSseBlock(':no-data')).toBeNull();
  });
});

describe('STUDIO-FE-04 SSE v2 流消费', () => {
  beforeEach(() => {
    tokenState.ensureCalls = 0;
    tokenState.refreshCalls = 0;
    fetchMock.mockReset();
    requestMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('跨分块解析 SSE 帧并归集事件顺序、草稿与用量', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse(successFrames, { chunkSize: 7 }));
    const seen: GenerationV2Event['type'][] = [];
    const handle = createGenerationStream(baseRequest, { onEvent: event => seen.push(event.type) });
    const outcome = await handle.done;
    expect(outcome.status).toBe('SUCCEEDED');
    expect(seen).toEqual(['run_started', 'plan', 'delta', 'section', 'validation', 'diff', 'draft', 'done']);
    expect(outcome.runId).toBe('run-1');
    expect(outcome.sessionId).toBe('sess-1');
    expect(outcome.draft?.draftId).toBe(1024);
    expect(outcome.usage).toEqual({ promptTokens: 120, completionTokens: 340, latencyMs: 1800 });
    expect(outcome.diagnostics).toEqual([]);
    expect(outcome.maxOutputTokens).toBe(WORKBENCH_MAX_OUTPUT_TOKENS);
  });

  it('非法帧只记录诊断并继续消费后续合法事件', async () => {
    const mixed = [
      frame('run_started', allEvents[0].data),
      'event: plan\ndata: {bad json\n\n',
      frame('unknown_evt', { type: 'unknown_evt' }),
      frame('delta', allEvents[2].data),
      frame('done', {
        type: 'done',
        runId: 'run-1',
        status: 'SUCCEEDED',
        usage: { promptTokens: 1, completionTokens: 2, latencyMs: 3 }
      })
    ].join('');
    fetchMock.mockResolvedValueOnce(makeResponse(mixed, { chunkSize: 11 }));
    const diagnostics: string[] = [];
    const handle = createGenerationStream(baseRequest, { onDiagnostic: d => diagnostics.push(d.kind) });
    const outcome = await handle.done;
    expect(outcome.status).toBe('SUCCEEDED');
    expect(outcome.events).toContain('delta');
    expect(diagnostics).toContain('invalid_json');
    expect(diagnostics).toContain('unknown_event');
  });

  it('流意外结束缺少 done 时产出 missing_done 诊断并判失败', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse([{ event: 'run_started', data: allEvents[0].data }]));
    const handle = createGenerationStream(baseRequest);
    const outcome = await handle.done;
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error?.code).toBe('GENERATION_FAILED');
    expect(outcome.diagnostics.some(item => item.kind === 'missing_done')).toBe(true);
  });

  it('用户 abort 后状态为 ABORTED 且不产生网络错误', async () => {
    const encoder = new TextEncoder();
    const firstChunk = encoder.encode(frame('run_started', allEvents[0].data));
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      const signal = init.signal as AbortSignal;
      let step = 0;
      return {
        ok: true,
        status: 200,
        body: {
          getReader() {
            return {
              async read() {
                if (step === 0) {
                  step = 1;
                  return { done: false, value: firstChunk };
                }
                if (signal.aborted) {
                  const error = new Error('aborted');
                  error.name = 'AbortError';
                  throw error;
                }
                return new Promise((_resolve, reject) => {
                  signal.addEventListener('abort', () => {
                    const error = new Error('aborted');
                    error.name = 'AbortError';
                    reject(error);
                  });
                });
              }
            };
          }
        }
      };
    });
    const handle = createGenerationStream(baseRequest, {
      onEvent: event => {
        if (event.type === 'run_started') handle.abort();
      }
    });
    const outcome = await handle.done;
    expect(outcome.status).toBe('ABORTED');
    expect(outcome.diagnostics.some(item => item.kind === 'aborted')).toBe(true);
  });

  it('401 时刷新会话令牌并重试一次（不重试成功后不再请求）', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 401, body: null })
      .mockResolvedValueOnce(makeResponse(successFrames));
    const handle = createGenerationStream(baseRequest);
    const outcome = await handle.done;
    expect(outcome.status).toBe('SUCCEEDED');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tokenState.ensureCalls).toBe(1);
    expect(tokenState.refreshCalls).toBe(1);
    const headers = fetchMock.mock.calls[1][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${tokenState.token}`);
    expect(headers.Accept).toBe('text/event-stream');
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toBe('http://test.local/studio/ai/generation/run');
  });

  it('401 重试后仍失败时映射为 NETWORK_ERROR（不含 token 信息）', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, body: null });
    const handle = createGenerationStream(baseRequest);
    const outcome = await handle.done;
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error?.code).toBe('NETWORK_ERROR');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(outcome.error)).not.toContain(tokenState.token);
  });
});

describe('STUDIO-FE-04 输出预算默认 32768 与 MODEL_TRUNCATED 自动升档', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    requestMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function truncatedFrames(): SseFrame[] {
    return [
      { event: 'run_started', data: allEvents[0].data },
      { event: 'error', data: { type: 'error', code: 'MODEL_TRUNCATED', message: '输出被截断', retryable: true } },
      {
        event: 'done',
        data: {
          type: 'done',
          runId: 'run-t',
          status: 'FAILED',
          usage: { promptTokens: 10, completionTokens: 20, latencyMs: 30 }
        }
      }
    ];
  }

  it('默认输出预算为 32768 且请求体带 protocol=v2', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse(successFrames));
    const handle = createGenerationStream({ ...baseRequest, maxOutputTokens: undefined });
    await handle.done;
    const body = lastFetchBody(0);
    expect(body.maxOutputTokens).toBe(WORKBENCH_MAX_OUTPUT_TOKENS);
    expect(WORKBENCH_MAX_OUTPUT_TOKENS).toBe(32768);
    expect(body.protocol).toBe('v2');
  });

  it('低预算首次 MODEL_TRUNCATED 时自动升档到 32768 并只重试一次', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse(truncatedFrames())).mockResolvedValueOnce(makeResponse(successFrames));
    const upgrades: [number, number][] = [];
    const attempts: number[] = [];
    const handle = runGenerationWithBudgetUpgrade(
      { ...baseRequest, maxOutputTokens: 8192 },
      {
        onBudgetUpgrade: (from, to) => upgrades.push([from, to]),
        onAttemptStart: attempt => attempts.push(attempt)
      }
    );
    const outcome = await handle.done;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(lastFetchBody(0).maxOutputTokens).toBe(8192);
    expect(lastFetchBody(1).maxOutputTokens).toBe(32768);
    expect(outcome.status).toBe('SUCCEEDED');
    expect(outcome.attempts).toBe(2);
    expect(outcome.budgetUpgraded).toBe(true);
    expect(upgrades).toEqual([[8192, 32768]]);
    expect(attempts).toEqual([1, 2]);
    expect(outcome.diagnostics.some(item => item.kind === 'budget_upgrade')).toBe(true);
  });

  it('预算已是 32768 时 MODEL_TRUNCATED 不再升档重试', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse(truncatedFrames()));
    const handle = runGenerationWithBudgetUpgrade({ ...baseRequest, maxOutputTokens: 32768 });
    const outcome = await handle.done;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error?.code).toBe('MODEL_TRUNCATED');
    expect(outcome.attempts).toBe(1);
    expect(outcome.budgetUpgraded).toBe(false);
  });

  it('AI_BUSY 等非截断错误不触发升档重试', async () => {
    const busyFrames: SseFrame[] = [
      { event: 'error', data: { type: 'error', code: 'AI_BUSY', message: 'AI 服务繁忙', retryable: true } },
      {
        event: 'done',
        data: {
          type: 'done',
          runId: 'run-b',
          status: 'FAILED',
          usage: { promptTokens: 0, completionTokens: 0, latencyMs: 12 }
        }
      }
    ];
    fetchMock.mockResolvedValueOnce(makeResponse(busyFrames));
    const handle = runGenerationWithBudgetUpgrade({ ...baseRequest, maxOutputTokens: 8192 });
    const outcome = await handle.done;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error?.code).toBe('AI_BUSY');
    expect(outcome.attempts).toBe(1);
  });
});

describe('STUDIO-FE-04 错误映射与历史查询', () => {
  it('错误映射保留原始 code/message/retryable 并补充分类与中文说明', () => {
    const conflict = mapGenerationError('REVISION_CONFLICT', '页面版本已变化', true);
    expect(conflict.code).toBe('REVISION_CONFLICT');
    expect(conflict.category).toBe('conflict');
    expect(conflict.retryable).toBe(true);
    expect(conflict.userMessage).toContain('页面已被其他会话修改');
    expect(conflict.userMessage).toContain('页面版本已变化');
    expect(conflict.message).toBe('页面版本已变化');

    const budget = mapGenerationError('COST_BUDGET_EXCEEDED');
    expect(budget.category).toBe('budget');
    expect(budget.retryable).toBe(false);

    const unknown = mapGenerationError('SOME_NEW_CODE', '', false);
    expect(unknown.category).toBe('other');
    expect(unknown.retryable).toBe(false);
    expect(unknown.userMessage).toBe('AI 生成失败');

    expect(mapGenerationError('MODEL_TRUNCATED').retryable).toBe(true);
    expect(mapGenerationError('VALIDATION_FAILED').category).toBe('validation');
  });

  it('历史查询限制 limit≤50 并归一化字符串数字', async () => {
    requestMock.mockResolvedValueOnce({
      data: [
        {
          runId: 'r1',
          projectId: 11,
          status: 'FAILED',
          intent: 'EDIT_PAGE',
          promptTokens: '120',
          completionTokens: '340',
          latencyMs: '1800',
          repairCount: '2',
          errorCode: 'VALIDATION_FAILED',
          requestSummary: { promptDigest: 'abc', promptLength: '12' },
          resultSummary: { validation: { errors: [{ path: 'nodes[0]', code: 'X', message: '校验失败原因' }] } }
        }
      ],
      error: null
    });
    const rows = await fetchGenerationRuns({ limit: 500, projectId: 'proj1' });
    expect(requestMock).toHaveBeenCalledTimes(1);
    const call = requestMock.mock.calls[0][0] as { url: string; method: string; params: Record<string, unknown> };
    expect(call.url).toBe('/studio/ai/generation/runs');
    expect(call.method).toBe('get');
    expect(call.params.limit).toBe(50);
    expect(call.params.projectId).toBe('proj1');
    expect(rows[0].runId).toBe('r1');
    expect(rows[0].promptTokens).toBe(120);
    expect(rows[0].latencyMs).toBe(1800);
    expect(rows[0].repairCount).toBe(2);
    expect(runFailureReason(rows[0])).toContain('校验失败原因');
  });

  it('详情与取消接口映射字段', async () => {
    requestMock.mockResolvedValueOnce({ data: { runId: 'r9', status: 'RUNNING', promptTokens: '5' }, error: null });
    const detail = await fetchGenerationRunDetail('r9');
    expect(detail.runId).toBe('r9');
    expect(detail.promptTokens).toBe(5);
    const detailCall = requestMock.mock.calls[0][0] as { url: string };
    expect(detailCall.url).toBe('/studio/ai/generation/runs/r9');

    requestMock.mockResolvedValueOnce({ data: { runId: 'r9', cancelled: true }, error: null });
    const cancelled = await cancelGenerationRun('r9');
    expect(cancelled).toEqual({ runId: 'r9', cancelled: true });
    const cancelCall = requestMock.mock.calls[1][0] as { url: string; method: string };
    expect(cancelCall.url).toBe('/studio/ai/generation/runs/r9/cancel');
    expect(cancelCall.method).toBe('post');
  });
});
