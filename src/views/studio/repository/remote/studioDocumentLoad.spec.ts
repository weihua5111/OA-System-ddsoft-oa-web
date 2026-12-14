/**
 * 首屏取数适配层单测（优化清单 A1 / A2）
 *
 * 守门目标：**默认路径不得发出任何新请求**。
 * A1/A2 的后端接口尚未就绪，开关关闭时这一层必须与改造前的按页调用逐字等价：
 *   - listPagesForLoad → GET /studio/page/list/{id}，不带 params
 *   - loadProjectSideTables → 直接返回 null，不调 request
 * 开关打开后的 URL/参数也一并守住，后端就绪时改契约只需改这里。
 *
 * 开发日期：2026-12-14
 * 作者：chenweihua
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import { listPagesForLoad, loadProjectSideTables, setDocumentLoadFlags } from './studioDocumentLoad';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

function resolveNext(data: unknown, error: unknown = null): void {
  mockRequest.mockResolvedValueOnce({ data, error } as never);
}

function lastCall(): { url: string; method: string; params?: Record<string, unknown> } {
  const [arg] = mockRequest.mock.calls.at(-1) ?? [];
  return arg as { url: string; method: string; params?: Record<string, unknown> };
}

describe('studioDocumentLoad 适配层', () => {
  beforeEach(() => {
    mockRequest.mockReset();
    setDocumentLoadFlags(null);
  });

  it('A1 默认关闭：与 studioRepository.listPages 同一请求，不带 withFirstContent', async () => {
    resolveNext([{ id: '1', projectId: 'p', sortOrder: '0', width: '1440', height: '900', revision: '3' }]);
    const pages = await listPagesForLoad('p 1');
    expect(pages).toHaveLength(1);
    expect(pages[0]!.sortOrder).toBe(0);
    expect(pages[0]!.revision).toBe(3);
    const call = lastCall();
    expect(call.url).toBe('/studio/page/list/p%201');
    expect(call.method).toBe('get');
    expect(call.params).toBeUndefined();
  });

  it('A1 打开开关：带上 withFirstContent=1（后端就绪后确认参数名）', async () => {
    setDocumentLoadFlags({ listPagesCarriesFirstContent: true });
    resolveNext([]);
    await listPagesForLoad('p1');
    expect(lastCall().params).toEqual({ withFirstContent: 1 });
  });

  it('A2 默认关闭：不发起任何请求，返回 null 让调用方回落按页路径', async () => {
    await expect(loadProjectSideTables('p1')).resolves.toBeNull();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('A2 打开开关：按 pageId 分桶，global 变量单独一桶', async () => {
    setDocumentLoadFlags({ projectBatchSideTables: true });
    resolveNext([
      { id: 'e1', pageId: 'pg1', nodeId: 'n1', scope: 'component', trigger: 'click' },
      { id: 'e2', pageId: 'pg1', nodeId: '', scope: 'page', trigger: 'load' }
    ]);
    resolveNext([
      { id: 'v1', pageId: 'pg1', scope: 'page', name: 'a', valueType: 'text', value: 'x' },
      { id: 'v2', pageId: null, scope: 'global', name: 'g', valueType: 'text', value: 'y' }
    ]);
    const batch = await loadProjectSideTables('p1');
    expect(batch).not.toBeNull();
    expect(batch!.eventsByPage.get('pg1')).toHaveLength(2);
    expect(batch!.variablesByPage.get('pg1')).toHaveLength(1);
    expect(batch!.globalVariables.map(row => row.id)).toEqual(['v2']);
  });

  it('A2 批量接口失败：返回 null 而不是抛错（首屏不能因可选优化失败）', async () => {
    setDocumentLoadFlags({ projectBatchSideTables: true });
    mockRequest.mockRejectedValueOnce(new Error('404'));
    mockRequest.mockResolvedValueOnce({ data: [], error: null } as never);
    await expect(loadProjectSideTables('p1')).resolves.toBeNull();
  });
});
