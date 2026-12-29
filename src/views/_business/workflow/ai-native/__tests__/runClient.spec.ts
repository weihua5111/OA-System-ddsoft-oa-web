import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkflowRunApiError, workaiRunClient } from '../agent/workaiRunClient';

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init
  });
}

describe('workaiRunClient：retry/cancel 端点、AbortSignal 与 409 归一化（0 网络）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retryRun 以 POST 调用 /workai/assistant/runs/{runCode}/retry 并透传 signal', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ code: 0, success: true, data: { runCode: 'RC-1', status: 'RUNNING', startIndex: 2 } })
    );
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();

    const result = await workaiRunClient.retryRun('RC 1/2', { signal: controller.signal });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/workai/assistant/runs/RC%201%2F2/retry');
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBe(controller.signal);
    expect(result.runCode).toBe('RC-1');
    expect(result.startIndex).toBe(2);
  });

  it('HTTP 409 归一为 AI_RUN_NOT_RETRYABLE 且保留后端 msg 中文', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ code: 'AI_RUN_NOT_RETRYABLE', msg: '当前运行状态不允许重试' }, { status: 409 })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(workaiRunClient.retryRun('RC-409')).rejects.toMatchObject({
      name: 'WorkflowRunApiError',
      status: 409,
      code: 'AI_RUN_NOT_RETRYABLE',
      message: expect.stringContaining('当前运行状态不允许重试')
    });
  });

  it('非信封裸响应也能解析；网络错误归一为中文 WorkflowRunApiError', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ runCode: 'RC-9', status: 'COMPLETED' }));
    vi.stubGlobal('fetch', fetchMock);
    const detail = await workaiRunClient.getRun('RC-9');
    expect(detail.runCode).toBe('RC-9');
    expect(detail.status).toBe('COMPLETED');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      })
    );
    await expect(workaiRunClient.cancelRun('RC-9')).rejects.toBeInstanceOf(WorkflowRunApiError);
  });

  it('AbortError 归一为 AI_ABORTED，不伪装成成功', async () => {
    const abortError = new DOMException('aborted', 'AbortError');
    const fetchMock = vi.fn(async () => {
      throw abortError;
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(workaiRunClient.getRun('RC-1')).rejects.toMatchObject({ code: 'AI_ABORTED' });
  });
});
