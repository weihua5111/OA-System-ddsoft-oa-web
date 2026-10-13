/**
 * 20261013-chenweihua: SQL 工作台 —— flat 契约回归测试
 *
 * <p>🔴 本文件锁的是「API 返回形状」这个真实阻断缺陷。
 * {@code @/service/request} 是 createFlatRequest 封装出的实例，返回
 * {@code {data, error, response}}；若调用方把它当裸载荷用（直接读
 * {@code .rows} / {@code .success} / {@code .columns}），则接口 200、
 * 后端数据正确，但<b>页面数据全空且零报错</b>。</p>
 *
 * <p>为什么 mock 掉 {@code @/service/request} 而不是用 MockAdapter：
 * {@code request} 内部是 {@code axios.create()} 出来的独立实例，
 * {@code new MockAdapter(axios)} 拦不到它（会走真实 XHR 打到 jsdom 报错）。
 * 直接 mock 该模块、返回我们伪造的 flat 包装，才能精确验证
 * 「API 层有没有把包装剥掉」。</p>
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** 伪造一次 flat 请求的返回值 */
function flat<T>(data: T) {
  return { data, error: null, response: {} as never };
}

const requestMock = vi.fn();
vi.mock('@/service/request', () => ({ request: requestMock }));

/**
 * 按调用顺序依次返回不同的 flat 包装。
 * fetchTableStructure 用 Promise.all 并发两个请求，故需按 url 精确分发。
 */
function routeByUrl(routes: Record<string, unknown>) {
  requestMock.mockImplementation((config: { url: string }) => {
    const key = Object.keys(routes).find(u => config.url.includes(u));
    if (key === undefined) {
      throw new Error(`未预置的路由: ${config.url}`);
    }
    return Promise.resolve(flat(routes[key]));
  });
}

beforeEach(() => {
  requestMock.mockReset();
});

describe('fetchTableStructure —— 必须在 API 边界剥掉 flat 包装', () => {
  /**
   * 🔴 核心回归：修复前 fetchTableStructure 把 fetchTableColumns /
   * fetchTableIndexes 的 flat 包装直接透传，TableDesigner 里
   * `(result.columns || []).map(...)` 会抛 `columns.map is not a function`，
   * 表现为「表设计器打开就是空的 + 一句加载失败」。
   */
  it('columns/indexes 应是真正的数组，可直接 map', async () => {
    routeByUrl({
      '/columns': [{ columnName: 'id', dataType: 'int' }],
      '/indexes': [{ indexName: 'idx_id', columnName: 'id' }]
    });

    const { fetchTableStructure } = await import('@/service/api/database');
    const result = await fetchTableStructure({ connectionId: 1, tableName: 'users' });

    expect(result.tableName).toBe('users');
    expect(Array.isArray(result.columns)).toBe(true);
    expect(Array.isArray(result.indexes)).toBe(true);
    expect(result.columns?.map(c => c.columnName)).toEqual(['id']);
    expect(result.indexes?.map(i => i.indexName)).toEqual(['idx_id']);
  });

  it('任一子请求失败/为空时应归一为空数组，而不是把包装透传出去', async () => {
    routeByUrl({ '/columns': null, '/indexes': null });

    const { fetchTableStructure } = await import('@/service/api/database');
    const result = await fetchTableStructure({ connectionId: 1, tableName: 'empty' });

    expect(result.columns).toEqual([]);
    expect(result.indexes).toEqual([]);
  });

  it('应同时发出 columns 与 indexes 两个请求', async () => {
    routeByUrl({ '/columns': [], '/indexes': [] });

    const { fetchTableStructure } = await import('@/service/api/database');
    await fetchTableStructure({ connectionId: 1, tableName: 'users', schema: 'public' });

    expect(requestMock).toHaveBeenCalledTimes(2);
    expect(requestMock.mock.calls[0][0].url).toContain('/database/sql/tables/users/columns');
    expect(requestMock.mock.calls[1][0].url).toContain('/database/sql/tables/users/indexes');
  });
});

describe('flat 契约形状本身（防止后续有人把 request 改回裸返回）', () => {
  /**
   * 这些断言锁的是「调用方赖以解构 .data 的前提」。
   * 如果哪天 request 不再是 flat 包装，下面所有 {@code const { data } = ...}
   * 都会静默拿到 undefined —— 这类回归只能靠契约断言提前暴露。
   */
  it('列表类接口应返回 {data, error, response}', async () => {
    routeByUrl({ '/database/conn/enabled': [{ id: 1 }] });

    const { fetchEnabledConnections } = await import('@/service/api/database');
    const res = await fetchEnabledConnections();

    expect(res).toHaveProperty('data');
    expect(res).toHaveProperty('error');
    expect(res).toHaveProperty('response');
    expect(Array.isArray(res.data)).toBe(true);
  });

  it('SqlExecuteResult 类接口的 success 在 .data 里，而非顶层', async () => {
    routeByUrl({ '/database/sql/execute': { success: true, affectedRows: 3 } });

    const { fetchExecuteSql } = await import('@/service/api/database');
    const res = await fetchExecuteSql({ connectionId: 1, sql: 'UPDATE t SET a=1' });

    // 顶层没有 success（这正是修复前的 bug：result.success 恒为 undefined）
    expect((res as Record<string, unknown>).success).toBeUndefined();
    expect(res.data?.success).toBe(true);
    expect(res.data?.affectedRows).toBe(3);
  });

  it('blob 类接口的 Blob 在 .data 里', async () => {
    const blob = new Blob(['x']);
    routeByUrl({ '/database/export/excel': blob });

    const { fetchExportExcel } = await import('@/service/api/database');
    const res = await fetchExportExcel({ connectionId: 1, sql: 'SELECT 1' });

    expect(res.data).toBe(blob);
  });
});
