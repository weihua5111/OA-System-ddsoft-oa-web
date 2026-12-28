/**
 * 数据源受管取数单测（STUDIO-FE-08）。
 * 验证：static/mock 本地返回；禁止 url 直连；经 /studio/data-source/proxy 的最小请求体；
 * 敏感响应脱敏；HITL 待确认/拒绝/错误/超时/取消的结构化结果；旧签名抛错带 code/receipt。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from '../../types/datasource';
import {
  DATA_SOURCE_DEFAULT_TIMEOUT_MS,
  DATA_SOURCE_PROXY_ENDPOINT,
  DataSourceFetchError,
  fetchDataSource,
  fetchDataSourceResult,
  fetchManagedDataSource,
  interpretProxyPayload,
  sanitizeDataSourcePayload
} from './fetchSource';

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));

vi.mock('@/service/request', () => ({
  request: requestMock
}));

function source(partial: Partial<DataSource> & { id: string }): DataSource {
  return { name: partial.id, type: 'static', ...partial };
}

/** 永不完成的受管传输：用于验证超时 / 取消分支 */
function neverResolve(): Promise<never> {
  // eslint-disable-next-line no-promise-executor-return -- 故意不调用 resolve，保持挂起
  return new Promise<never>(() => undefined);
}

describe('core/data/fetchSource 本地数据源', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('static / mock 本地确定性返回，不触发网络请求', async () => {
    const r1 = await fetchDataSourceResult(source({ id: 'ds-static', staticData: { a: 1 } }));
    expect(r1).toEqual({ ok: true, status: 'success', data: { a: 1 } });

    const r2 = await fetchDataSourceResult(
      source({ id: 'ds-mock', type: 'mock', mock: [{ id: 1 }], staticData: { a: 2 } })
    );
    expect(r2).toEqual({ ok: true, status: 'success', data: [{ id: 1 }] });

    // mock 缺失时回落 staticData
    const r3 = await fetchDataSourceResult(source({ id: 'ds-mock2', type: 'mock', staticData: { a: 3 } }));
    expect(r3).toEqual({ ok: true, status: 'success', data: { a: 3 } });

    const legacy = await fetchDataSource(source({ id: 'ds-static', staticData: 'ok' }));
    expect(legacy).toBe('ok');
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('非法定义 / 未知类型拒绝', async () => {
    const bad = await fetchDataSourceResult(null as unknown as DataSource);
    expect(bad).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_INVALID' });
    const unknown = await fetchDataSourceResult(source({ id: 'ds-x', type: 'graphql' as DataSource['type'] }));
    expect(unknown).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_TYPE_UNSUPPORTED' });
  });
});

describe('core/data/fetchSource 直连拦截', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('http 携带 url（含 javascript: 混淆）一律拒绝且不发请求', async () => {
    const cases = [
      'https://evil.example/api',
      'http://127.0.0.1:8083/fe/studio/page',
      ['java', 'script:alert(1)'].join(''),
      ['  java\n', 'script:alert(1)'].join('')
    ];
    for (const url of cases) {
      // eslint-disable-next-line no-await-in-loop -- 逐条验证拦截分支，顺序无并发依赖
      const r = await fetchDataSourceResult(
        source({
          id: 'ds-http',
          type: 'http',
          url,
          params: { action: 'studio.page.list' },
          headers: { Authorization: 'Bearer x' }
        }),
        { pageId: 'pg1' }
      );
      expect(r, `url=${url}`).toMatchObject({ ok: false, status: 'rejected', code: 'DATASOURCE_FETCH_FORBIDDEN' });
    }
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('http 无受管 params.action 拒绝；action 缺 actionCode 拒绝', async () => {
    const noAction = await fetchDataSourceResult(source({ id: 'ds-http', type: 'http' }), { pageId: 'pg1' });
    expect(noAction).toMatchObject({ ok: false, status: 'rejected', code: 'DATASOURCE_FETCH_FORBIDDEN' });

    const actionMissing = await fetchDataSourceResult(source({ id: 'ds-act', type: 'action' }), { pageId: 'pg1' });
    expect(actionMissing).toMatchObject({ ok: false, status: 'rejected', code: 'DATASOURCE_FETCH_FORBIDDEN' });
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('受管数据源缺 pageId 拒绝（DATA_SOURCE_PAGE_REQUIRED）', async () => {
    const r = await fetchDataSourceResult(
      source({ id: 'ds-http', type: 'http', params: { action: 'studio.page.list' } })
    );
    expect(r).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_PAGE_REQUIRED' });
    const noId = await fetchManagedDataSource('  ', { pageId: 'pg1' });
    expect(noId).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_ID_MISSING' });
    expect(requestMock).not.toHaveBeenCalled();
  });
});

describe('core/data/fetchSource 受管代理', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('http（无 url、带 params.action）经代理：方法/地址/请求体最小且不含敏感与直连字段', async () => {
    requestMock.mockResolvedValueOnce({
      data: { dataSourceId: 'ds1', type: 'action', status: 'OK', data: { rows: [1] } },
      error: null
    });
    const r = await fetchDataSourceResult(
      source({
        id: 'ds1',
        type: 'http',
        method: 'GET',
        headers: { Authorization: 'Bearer secret-token' },
        params: { action: 'studio.page.list' },
        body: { raw: true },
        args: { status: 'ACTIVE' }
      }),
      { pageId: 'pg1' }
    );
    expect(r).toMatchObject({ ok: true, status: 'success', data: { rows: [1] } });
    expect(requestMock).toHaveBeenCalledTimes(1);
    const arg = requestMock.mock.calls[0]![0] as {
      url: string;
      method: string;
      data: Record<string, unknown>;
      signal: AbortSignal;
      timeout: number;
    };
    expect(arg.url).toBe(DATA_SOURCE_PROXY_ENDPOINT);
    expect(arg.method).toBe('post');
    expect(arg.timeout).toBe(DATA_SOURCE_DEFAULT_TIMEOUT_MS);
    expect(arg.signal).toBeInstanceOf(AbortSignal);
    expect(Object.keys(arg.data).sort()).toEqual(['args', 'dataSourceId', 'pageId', 'requestKey']);
    expect(arg.data.pageId).toBe('pg1');
    expect(arg.data.dataSourceId).toBe('ds1');
    expect(arg.data.args).toBe('{"status":"ACTIVE"}');
    expect(arg.data.requestKey).toMatch(/^ds-ds1-/);
    const wire = JSON.stringify(arg);
    expect(wire).not.toContain('secret-token');
    expect(wire).not.toContain('Authorization');
    expect(wire).not.toContain('https://');
    expect(wire).not.toContain('raw');
  });

  it('action 数据源且传 confirmCode / requestKey / args 时透传且 args 过滤危险键', async () => {
    requestMock.mockResolvedValueOnce({ data: { status: 'SUCCESS', data: 'ok' }, error: null });
    const argsJson = JSON.parse('{"__proto__":{"polluted":true},"pageId":"pg9"}') as unknown;
    await fetchManagedDataSource('ds-act', {
      pageId: 'pg1',
      args: argsJson as Record<string, string>,
      requestKey: 'rk-fixed',
      confirmCode: 'cc-1'
    });
    const arg = requestMock.mock.calls[0]![0] as { data: Record<string, unknown> };
    expect(arg.data).toEqual({
      pageId: 'pg1',
      dataSourceId: 'ds-act',
      args: '{"pageId":"pg9"}',
      requestKey: 'rk-fixed',
      confirmCode: 'cc-1'
    });
  });

  it('args 仅允许标量：嵌套/数组/非法 JSON 拒绝', async () => {
    const nested = await fetchManagedDataSource('ds1', { pageId: 'pg1', args: { a: { b: 1 } as unknown as string } });
    expect(nested).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_ARGS_INVALID' });
    const arr = await fetchManagedDataSource('ds1', { pageId: 'pg1', args: { a: [1] as unknown as string } });
    expect(arr).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_ARGS_INVALID' });
    const badJson = await fetchManagedDataSource('ds1', { pageId: 'pg1', args: '{bad' });
    expect(badJson).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_ARGS_INVALID' });
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('响应敏感键脱敏，不修改原响应对象，transform 生效', async () => {
    const payload = {
      status: 'OK',
      data: {
        token: 't0',
        confirmCode: 'c0',
        profile: { password: 'p0', name: 'u' },
        list: [{ apiKey: 'k0', id: 1 }]
      }
    };
    requestMock.mockResolvedValueOnce({ data: payload, error: null });
    const r = await fetchDataSourceResult(source({ id: 'ds1', type: 'http', params: { action: 'studio.page.list' } }), {
      pageId: 'pg1'
    });
    expect(r.ok).toBe(true);
    expect(r.data).toEqual({
      token: '***',
      confirmCode: '***',
      profile: { password: '***', name: 'u' },
      list: [{ apiKey: '***', id: 1 }]
    });
    expect(payload.data.token).toBe('t0');

    requestMock.mockResolvedValueOnce({ data: { status: 'OK', data: { rows: [7, 8] } }, error: null });
    const transformed = await fetchDataSourceResult(
      source({ id: 'ds2', type: 'http', params: { action: 'studio.page.list' }, transform: 'data.rows' }),
      { pageId: 'pg1' }
    );
    expect(transformed).toMatchObject({ ok: true, data: [7, 8] });
  });

  it('PENDING_CONFIRMATION：结果保留 HITL 回执；旧签名抛 HITL_PENDING 带 receipt', async () => {
    const pending = {
      status: 'PENDING_CONFIRMATION',
      dataSourceId: 'ds1',
      hitlId: 9,
      confirmCode: 'cc-9',
      message: '需要人工确认'
    };
    requestMock.mockResolvedValueOnce({ data: pending, error: null });
    const r = await fetchDataSourceResult(source({ id: 'ds1', type: 'http', params: { action: 'studio.page.list' } }), {
      pageId: 'pg1'
    });
    expect(r).toMatchObject({ ok: false, status: 'pending_confirmation', code: 'HITL_PENDING' });
    expect(r.receipt).toMatchObject({ dataSourceId: 'ds1', hitlId: 9, confirmCode: 'cc-9' });

    requestMock.mockResolvedValueOnce({ data: pending, error: null });
    await expect(
      fetchDataSource(source({ id: 'ds1', type: 'http', params: { action: 'studio.page.list' } }), { pageId: 'pg1' })
    ).rejects.toMatchObject({
      name: 'DataSourceFetchError',
      code: 'HITL_PENDING',
      status: 'pending_confirmation',
      receipt: { hitlId: 9, confirmCode: 'cc-9' }
    });
  });

  it('网关 R.fail 抛出时从 error.response.data.data 读取 outcome（pending/rejected/error）', async () => {
    requestMock.mockResolvedValueOnce({
      data: null,
      error: {
        response: {
          data: {
            code: 500,
            msg: 'fail',
            data: {
              status: 'PENDING_CONFIRMATION',
              hitlId: 5,
              confirmCode: 'cc5',
              dataSourceId: 'ds1',
              message: '待确认'
            }
          }
        }
      }
    });
    const pending = await fetchDataSourceResult(
      source({ id: 'ds1', type: 'http', params: { action: 'studio.page.list' } }),
      {
        pageId: 'pg1'
      }
    );
    expect(pending).toMatchObject({ ok: false, status: 'pending_confirmation', code: 'HITL_PENDING' });
    expect(pending.receipt).toMatchObject({ hitlId: 5, confirmCode: 'cc5' });

    requestMock.mockResolvedValueOnce({
      data: null,
      error: {
        response: {
          data: {
            code: 403,
            msg: 'forbidden',
            data: {
              status: 'FAILED',
              code: 'DATASOURCE_ACTION_FORBIDDEN',
              message: '无权读取该数据源',
              dataSourceId: 'ds1'
            }
          }
        }
      }
    });
    const rejected = await fetchDataSourceResult(
      source({ id: 'ds1', type: 'http', params: { action: 'studio.page.list' } }),
      {
        pageId: 'pg1'
      }
    );
    expect(rejected).toMatchObject({ ok: false, status: 'rejected', code: 'DATASOURCE_ACTION_FORBIDDEN' });
  });

  it('网络/代理异常 → error 且错误文案脱敏', async () => {
    requestMock.mockResolvedValueOnce({ data: null, error: new Error('request failed token=secret-1') });
    const r = await fetchManagedDataSource('ds1', { pageId: 'pg1' });
    expect(r).toMatchObject({ ok: false, status: 'error', code: 'DATA_SOURCE_PROXY_ERROR' });
    expect(r.error).not.toContain('secret-1');
    expect(r.error).toContain('[REDACTED]');

    requestMock.mockRejectedValueOnce(new Error('network down password=pw-1'));
    const r2 = await fetchManagedDataSource('ds1', { pageId: 'pg1' });
    expect(r2).toMatchObject({ ok: false, status: 'error', code: 'DATA_SOURCE_PROXY_ERROR' });
    expect(r2.error).not.toContain('pw-1');
  });

  it('超时与外部取消分别返回 DATA_SOURCE_TIMEOUT / DATA_SOURCE_CANCELLED', async () => {
    const timedOut = await fetchManagedDataSource('ds1', {
      pageId: 'pg1',
      timeoutMs: 5,
      transport: neverResolve
    });
    expect(timedOut).toMatchObject({ ok: false, status: 'error', code: 'DATA_SOURCE_TIMEOUT' });

    const preAborted = new AbortController();
    preAborted.abort();
    const cancelled = await fetchManagedDataSource('ds1', {
      pageId: 'pg1',
      timeoutMs: 1_000,
      signal: preAborted.signal,
      transport: neverResolve
    });
    expect(cancelled).toMatchObject({ ok: false, status: 'error', code: 'DATA_SOURCE_CANCELLED' });

    const controller = new AbortController();
    const slow = fetchManagedDataSource('ds1', {
      pageId: 'pg1',
      timeoutMs: 2_000,
      signal: controller.signal,
      transport: neverResolve
    });
    setTimeout(() => controller.abort(), 5);
    const mid = await slow;
    expect(mid).toMatchObject({ ok: false, status: 'error', code: 'DATA_SOURCE_CANCELLED' });
  }, 5_000);
});

describe('core/data/fetchSource 解析与脱敏工具', () => {
  it('interpretProxyPayload：非法响应 / OK 缺省 / FAILED 分拒因', () => {
    expect(interpretProxyPayload(null)).toMatchObject({ ok: false, code: 'DATA_SOURCE_BAD_RESPONSE' });
    expect(interpretProxyPayload({ data: [1, 2] })).toMatchObject({ ok: true, status: 'success', data: [1, 2] });
    expect(interpretProxyPayload({ status: 'SUCCESS', data: 'x' })).toMatchObject({ ok: true, data: 'x' });
    expect(interpretProxyPayload({ status: 'FAILED', code: 'POLICY_DENIED', message: '无权限' })).toMatchObject({
      ok: false,
      status: 'rejected'
    });
    expect(interpretProxyPayload({ status: 'FAILED', code: 'INTERNAL', message: '内部错误' })).toMatchObject({
      ok: false,
      status: 'error',
      code: 'INTERNAL'
    });
  });

  it('sanitizeDataSourcePayload：数组 / 危险键 / 循环引用安全', () => {
    const cyclic: Record<string, unknown> = { name: 'n', nested: { token: 't' } };
    cyclic.self = cyclic;
    cyclic.list = [{ secret: 's' }, 'plain'];
    const out = sanitizeDataSourcePayload(cyclic) as Record<string, unknown>;
    expect(out.name).toBe('n');
    expect((out.nested as Record<string, unknown>).token).toBe('***');
    expect(out.self).toBeUndefined();
    expect(out.list).toEqual([{ secret: '***' }, 'plain']);
    const withProto = JSON.parse('{"__proto__":{"polluted":true},"ok":1}') as unknown;
    const clean = sanitizeDataSourcePayload(withProto) as Record<string, unknown>;
    expect(Object.hasOwn(clean, '__proto__')).toBe(false);
    expect(clean.ok).toBe(1);
    expect(sanitizeDataSourcePayload('text')).toBe('text');
    expect(new DataSourceFetchError('m', 'C')).toMatchObject({ name: 'DataSourceFetchError', code: 'C' });
  });
});
