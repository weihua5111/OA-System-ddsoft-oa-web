/**
 * 20261013-chenweihua: 契约数字归一 单测
 *
 * <p>🔴 本文件锁的是**实测契约**，不是假想需求：后端
 * {@code JacksonConfig} 全局注册 {@code NumberAsStringSerializer}，
 * curl 实测 {@code POST /database/sql/query/paged} 返回的
 * {@code total} / {@code elapsedMs} / {@code truncatedRows} 全是带引号的字符串。</p>
 *
 * <p>归一规则里「非数字返回 null 而不是 NaN/0」是本测试的重点：
 * 返回 0 会让分页器显示「共 0 条」，返回 NaN 会污染后续所有算术。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { describe, expect, it, vi } from 'vitest';
import { toArray, toBooleanOr, toNumberArray, toNumberOrNull, toPositiveInt } from '@/service/api/database-normalize';

describe('database-normalize / toNumberOrNull', () => {
  it('把契约里的字符串数字转成 number', () => {
    expect(toNumberOrNull('50000')).toBe(50000);
  });

  it('真数字原样通过', () => {
    expect(toNumberOrNull(42)).toBe(42);
  });

  it('保留后端约定的 -1（未知总数）', () => {
    // 🔴 -1 是 SqlResultVo 明确约定的「总数未知」，
    //    归一时把它当 0 或 null 会让「结果已截断」提示失效。
    expect(toNumberOrNull('-1')).toBe(-1);
  });

  it('保留小数', () => {
    expect(toNumberOrNull('12.5')).toBe(12.5);
  });

  it('负数字符串可解析', () => {
    expect(toNumberOrNull('-100')).toBe(-100);
  });

  it('🔴 空串返回 null 而不是 0', () => {
    // Number('') === 0 —— 若放行，分页器会把「后端没给」显示成「共 0 条」
    expect(toNumberOrNull('')).toBeNull();
  });

  it('🔴 全空格返回 null', () => {
    expect(toNumberOrNull('   ')).toBeNull();
  });

  it('🔴 非数字字符串返回 null 而不是 NaN', () => {
    expect(toNumberOrNull('abc')).toBeNull();
    expect(Number.isNaN(toNumberOrNull('abc') as number)).toBe(false);
  });

  it('null / undefined 返回 null', () => {
    expect(toNumberOrNull(null)).toBeNull();
    expect(toNumberOrNull(undefined)).toBeNull();
  });

  it('🔴 Infinity 视为非法（后端不会返回，但防御）', () => {
    expect(toNumberOrNull(Infinity)).toBeNull();
    expect(toNumberOrNull(Number.NaN)).toBeNull();
  });

  it('🔴 大整数不丢精度（雪花 ID 场景）', () => {
    // 后端雪花 ID 是 19 位，超过 2^53。
    // eslint-disable-next-line no-loss-of-precision
    const snowflake = 1937253984012345678;
    expect(toNumberOrNull('1937253984012345678')).toBe(snowflake);
  });
});

describe('database-normalize / toPositiveInt', () => {
  it('正常值', () => {
    expect(toPositiveInt('50', 100)).toBe(50);
  });

  it('向下取整', () => {
    expect(toPositiveInt('50.9', 100)).toBe(50);
  });

  it('🔴 0 回落（pageSize=0 会让后端返回空表且无报错）', () => {
    expect(toPositiveInt(0, 50)).toBe(50);
  });

  it('🔴 负数回落', () => {
    expect(toPositiveInt(-10, 50)).toBe(50);
  });

  it('🔴 非数字回落', () => {
    expect(toPositiveInt('abc', 50)).toBe(50);
    expect(toPositiveInt(null, 50)).toBe(50);
  });

  it('支持自定义下限', () => {
    expect(toPositiveInt(1, 30, 30)).toBe(30);
  });
});

describe('database-normalize / toBooleanOr', () => {
  it('真布尔原样', () => {
    expect(toBooleanOr(true)).toBe(true);
    expect(toBooleanOr(false)).toBe(false);
  });

  it('🔴 字符串 "false" 必须为 false（!!raw 会得到 true）', () => {
    // 这是最隐蔽的一个坑：!!'false' === true
    expect(toBooleanOr('false')).toBe(false);
    expect(toBooleanOr('FALSE')).toBe(false);
  });

  it('字符串 "true" 为 true', () => {
    expect(toBooleanOr('true')).toBe(true);
    expect(toBooleanOr('TRUE')).toBe(true);
  });

  it('数字 1/0', () => {
    expect(toBooleanOr(1)).toBe(true);
    expect(toBooleanOr(0)).toBe(false);
  });

  it('null/undefined 回落', () => {
    expect(toBooleanOr(null, true)).toBe(true);
    expect(toBooleanOr(undefined, true)).toBe(true);
  });

  it('🔴 truncated 的真实响应形态能正确归一', () => {
    // 后端 truncated 是 Boolean，不会被转字符串，但保险起见两种都收
    expect(toBooleanOr(true, false)).toBe(true);
    expect(toBooleanOr('true', false)).toBe(true);
    expect(toBooleanOr(undefined, false)).toBe(false);
  });
});

describe('database-normalize / toNumberArray', () => {
  it('逐项归一并剔除非法项', () => {
    expect(toNumberArray(['1', 2, 'bad', null])).toEqual([1, 2]);
  });

  it('非数组返回空数组', () => {
    expect(toNumberArray(null)).toEqual([]);
    expect(toNumberArray({})).toEqual([]);
  });
});

describe('database-normalize / toArray', () => {
  it('数组原样返回', () => {
    const arr = [{ a: 1 }];
    expect(toArray(arr)).toBe(arr);
  });

  it('🔴 null 返回空数组（避免渲染期 .map 崩溃）', () => {
    expect(toArray(null)).toEqual([]);
    expect(toArray(undefined)).toEqual([]);
    expect(toArray('str')).toEqual([]);
  });
});

// ============================================================
// 边界：API 层数字归一（FE4.2 的核心契约）
// ============================================================
const mockRequest = vi.fn();

vi.mock('@/service/request', () => ({
  request: (...args: unknown[]) => mockRequest(...args)
}));

/**
 * 20261014-chenweihua: 分页接口的 mock 必须**自带 flat 包装**。
 *
 * <p>{@code request} 的返回是 {@code { data, error, response }} 结构，业务代码一律写成
 * {@code const { data: raw } = await request(...)}。此前本文件直接
 * {@code mockRequest.mockResolvedValueOnce(裸载荷)}，解构出来的 {@code raw} 恒为
 * {@code undefined} ⇒ 所有归一函数拿到 null ⇒ 断言 137 / -1 全部拿到 null。</p>
 *
 * <p>🔴 更值得警惕的是它的失败形态：多数用例（rows/columns 为 null → []）**照样是绿的**，
 * 因为 {@code toArray(undefined)} 恰好也返回 []。也就是说这两条红灯之外，
 * 整组用例长期处于「看起来在测、其实什么也没测到」的状态。</p>
 *
 * @param payload 后端 {@code R.data} 里的载荷
 */
function mockPaged(payload: Record<string, unknown>) {
  mockRequest.mockResolvedValueOnce({ data: payload });
}

describe('fetchExecuteQueryPaged 契约归一', () => {
  it('把字符串数字归一成 number', async () => {
    mockPaged({
      success: true,
      message: '查询成功',
      columns: [{ name: 'id', type: 'int4' }],
      rows: [{ id: '1' }],
      total: '137',
      truncated: false,
      truncatedRows: '0',
      elapsedMs: '42',
      affectedRows: null
    });

    const { fetchExecuteQueryPaged } = await import('@/service/api/database');
    const r = await fetchExecuteQueryPaged({ connectionId: 1, sql: 'SELECT 1', pageNum: 1, pageSize: 10 });

    expect(r.total).toBe(137);
    expect(r.elapsedMs).toBe(42);
    expect(r.truncated).toBe(false);
    expect(r.truncatedRows).toBe(0);
    expect(r.columns).toHaveLength(1);
    expect(r.rows).toHaveLength(1);
  });

  it('🔴 truncated 时保留 total=-1，不修正成 0', async () => {
    mockPaged({
      success: true,
      total: '-1',
      truncated: true,
      truncatedRows: '-1',
      columns: [],
      rows: []
    });

    const { fetchExecuteQueryPaged } = await import('@/service/api/database');
    const r = await fetchExecuteQueryPaged({ connectionId: 1, sql: 'SELECT * FROM big' });

    expect(r.total).toBe(-1);
    expect(r.truncated).toBe(true);
    // 前端据此判断「总数未知」，改成 0 会让分页器显示「共 0 页」
    expect(r.total).not.toBe(0);
  });

  it('🔴 rows/columns 为 null 时归一成空数组', async () => {
    mockPaged({ success: true, rows: null, columns: null });

    const { fetchExecuteQueryPaged } = await import('@/service/api/database');
    const r = await fetchExecuteQueryPaged({ connectionId: 1, sql: 'SELECT 1' });

    expect(r.rows).toEqual([]);
    expect(r.columns).toEqual([]);
  });

  it('🔴 请求体里的 pageSize 被本地夹住（防 0 / NaN）', async () => {
    mockPaged({ success: true, rows: [] });

    const { fetchExecuteQueryPaged } = await import('@/service/api/database');
    await fetchExecuteQueryPaged({ connectionId: 1, sql: 'SELECT 1', pageNum: 0, pageSize: 0 });

    const body = mockRequest.mock.calls.at(-1)?.[0]?.data;
    expect(body.pageNum).toBe(1);
    expect(body.pageSize).toBe(50);
  });

  it('🔴 打到了正确的分页端点', async () => {
    mockPaged({ success: true, rows: [] });

    const { fetchExecuteQueryPaged } = await import('@/service/api/database');
    await fetchExecuteQueryPaged({ connectionId: 7, sql: 'SELECT 1' });

    expect(mockRequest.mock.calls.at(-1)?.[0]?.url).toBe('/database/sql/query/paged');
    expect(mockRequest.mock.calls.at(-1)?.[0]?.method).toBe('post');
  });
});
