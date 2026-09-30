/**
 * Studio 视口会话 HTTP 客户端单测（文档 35 §3.3.3 / §4.1.2）
 *
 * 覆盖：GET 返回结构（x/y/zoom 归一为 number）、无数据返回 null、
 * 数字字符串容错、PUT 写入载荷。request 由 vi.mock 替换，不产生真实网络请求。
 *
 * 开发日期：2026-09-30
 * 作者：chenweihua
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import { studioViewSessionHttp } from './studioViewSessionHttp';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

function setup(data: unknown, error: unknown = null): void {
  mockRequest.mockResolvedValueOnce({ data, error } as never);
}

function lastCall(): { url: string; method: string; data?: unknown } {
  const [arg] = mockRequest.mock.calls.at(-1) ?? [];
  return arg as { url: string; method: string; data?: unknown };
}

describe('studioViewSessionHttp.getViewSession', () => {
  beforeEach(() => mockRequest.mockReset());

  it('GET 视口：数字字段原样返回', async () => {
    setup({ x: 120, y: -80, zoom: 1.5 });
    const view = await studioViewSessionHttp.getViewSession('9001', '8001');
    expect(lastCall().url).toBe('/studio/view-session/9001/8001');
    expect(lastCall().method).toBe('get');
    expect(view).toEqual({ x: 120, y: -80, zoom: 1.5 });
  });

  it('后端数字字符串容错归一为 number', async () => {
    setup({ x: '120', y: '-80', zoom: '1.5' });
    const view = await studioViewSessionHttp.getViewSession('9001', '8001');
    expect(view).toEqual({ x: 120, y: -80, zoom: 1.5 });
  });

  it('无数据返回 null，由调用方用默认视口兜底', async () => {
    setup(null);
    expect(await studioViewSessionHttp.getViewSession('9001', '8001')).toBeNull();
  });

  it('请求失败向上抛错', async () => {
    setup(null, new Error('boom'));
    await expect(studioViewSessionHttp.getViewSession('9001', '8001')).rejects.toThrow('boom');
  });
});

describe('studioViewSessionHttp.saveViewSession', () => {
  beforeEach(() => mockRequest.mockReset());

  it('PUT 视口：projectId/pageId 进路径，载荷为 x/y/zoom', async () => {
    setup(null);
    await studioViewSessionHttp.saveViewSession('9001', '8001', { x: 10, y: 20, zoom: 0.5 });
    const call = lastCall();
    expect(call.url).toBe('/studio/view-session/9001/8001');
    expect(call.method).toBe('put');
    expect(call.data).toEqual({ x: 10, y: 20, zoom: 0.5 });
  });
});
