/**
 * 20261013-chenweihua: SQL 结果表格分页策略单测（FE4.3 阻断缺陷修复）
 *
 * <p>🔴 这是「用户能不能看到第 51~10000 行」的测试。
 * 原缺陷是 {@code pageRows.length > pageSize} 恒为假 → 分页器永不渲染，
 * 而这种失败<b>不会报任何错</b>：页面正常显示 50 行，只是没有翻页入口。
 * 因此每个分支都必须钉死。</p>
 *
 * <p>测试数据全部取自 docs/20261013-FE4.3-万行性能实测报告.md 的实测值，
 * 不使用臆造的数字。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { describe, expect, it } from 'vitest';
import { analyzePage, resolvePageCount } from '@/views/_business/database/database/utils/resultPaging';

describe('resultPaging / analyzePage —— 服务端分页（本次阻断缺陷的核心）', () => {
  it('🔴 回归：后端每页恰好返回 pageSize 行时，分页器必须渲染（万行只看得到 50 行的那个 bug）', () => {
    // 实测场景 A：pageSize=50，真实 10000 行，第 1 页恰好返回 50 行
    const r = analyzePage({ pageSize: 50, rowCount: 50, clientSide: false });
    expect(r.showPagination).toBe(true);
  });

  it('本页读满即视为「可能还有下一页」，与后端 total 无关', () => {
    // 实测：pageNum=2/pageSize=1000 返回 1000 行，total 报 3000（假），但本页确实读满
    expect(analyzePage({ pageSize: 1000, rowCount: 1000, clientSide: false }).showPagination).toBe(true);
  });

  it('本页未读满 → 末页，不渲染分页器', () => {
    // 实测反证：10 行小结果集，第 1 页只返回 10 行
    expect(analyzePage({ pageSize: 50, rowCount: 10, clientSide: false }).showPagination).toBe(false);
  });

  it('空结果（0 行）→ 末页，不渲染分页器', () => {
    expect(analyzePage({ pageSize: 50, rowCount: 0, clientSide: false }).showPagination).toBe(false);
  });

  it('整除边界：真实 100 行 / pageSize=50 时第 2 页仍读满 → 保留入口（点进去会自我纠正）', () => {
    expect(analyzePage({ pageSize: 50, rowCount: 50, clientSide: false }).showPagination).toBe(true);
  });

  it('末页差一行：真实 10001 行 / pageSize=50 时第 201 页返回 1 行 → 收敛', () => {
    expect(analyzePage({ pageSize: 50, rowCount: 1, clientSide: false }).showPagination).toBe(false);
  });

  it('🔴 不使用后端 total 判定：真实 10000 行但后端第 3 页只报 total=250，仍须渲染', () => {
    // total=250 远小于真实值，若按 total>pageSize 判定仍为真；但本函数签名里根本没有 total，
    // 说明判据与后端 total 完全解耦
    expect(analyzePage({ pageSize: 50, rowCount: 50, clientSide: false }).showPagination).toBe(true);
  });

  it('pageSize 非法（0 / 负数 / NaN）→ 保守不渲染，不给死入口', () => {
    expect(analyzePage({ pageSize: 0, rowCount: 50, clientSide: false }).showPagination).toBe(false);
    expect(analyzePage({ pageSize: -1, rowCount: 50, clientSide: false }).showPagination).toBe(false);
    expect(analyzePage({ pageSize: Number.NaN, rowCount: 50, clientSide: false }).showPagination).toBe(false);
  });
});

describe('resultPaging / analyzePage —— 前端分页（截断态）', () => {
  it('已加载行数超过一页 → 渲染', () => {
    expect(analyzePage({ pageSize: 50, rowCount: 50000, clientSide: true }).showPagination).toBe(true);
  });

  it('已加载行数恰好等于一页 → 不渲染（只有一页可翻）', () => {
    expect(analyzePage({ pageSize: 50, rowCount: 50, clientSide: true }).showPagination).toBe(false);
  });

  it('已加载行数不足一页 → 不渲染', () => {
    expect(analyzePage({ pageSize: 50, rowCount: 10, clientSide: true }).showPagination).toBe(false);
  });

  it('🔴 前端分页用「已加载总数」而非「本页行数」判定：100 行/50 一页须渲染', () => {
    // 与服务端分页的关键差异：同一个 rowCount=100，服务端分页不可能出现（后端最多给 pageSize 行）
    expect(analyzePage({ pageSize: 50, rowCount: 100, clientSide: true }).showPagination).toBe(true);
  });
});

describe('resultPaging / resolvePageCount —— 分页器总页数', () => {
  it('已确认总数 → 精确页数', () => {
    expect(resolvePageCount({ page: 1, pageSize: 50, confirmedTotal: 10000 })).toBe(200);
    expect(resolvePageCount({ page: 1, pageSize: 50, confirmedTotal: 100 })).toBe(2);
    expect(resolvePageCount({ page: 1, pageSize: 50, confirmedTotal: 51 })).toBe(2);
  });

  it('已确认总数恰好整除 → 不多给探测页', () => {
    expect(resolvePageCount({ page: 2, pageSize: 50, confirmedTotal: 100 })).toBe(2);
  });

  it('总数未知 → 给 page+1 作为探测页，用户能一直往前翻', () => {
    expect(resolvePageCount({ page: 1, pageSize: 50, confirmedTotal: null })).toBe(2);
    expect(resolvePageCount({ page: 7, pageSize: 50, confirmedTotal: null })).toBe(8);
  });

  it('总数未知时不会因为 total 是 0 / 负数而崩掉（至少 1 页）', () => {
    expect(resolvePageCount({ page: 1, pageSize: 50, confirmedTotal: 0 })).toBe(2);
    expect(resolvePageCount({ page: 1, pageSize: 50, confirmedTotal: -1 })).toBe(2);
  });

  it('pageSize 非法 → 退化为 1 页，不产生除零 / NaN', () => {
    expect(resolvePageCount({ page: 1, pageSize: 0, confirmedTotal: 10000 })).toBe(1);
    expect(resolvePageCount({ page: 1, pageSize: Number.NaN, confirmedTotal: null })).toBe(1);
  });

  it('🔴 不把后端的累计 total 当总数：5000 行结果集翻到第 100 页也不该显示成 100 页就结束', () => {
    // 若误用后端 total（=(2*pageNum-1)*pageSize = 9950），第 100 页仍会给出大量页码；
    // 本函数只认 confirmedTotal，未知时只给 page+1，翻页能力不依赖后端 total。
    expect(resolvePageCount({ page: 100, pageSize: 50, confirmedTotal: null })).toBe(101);
  });
});

describe('resultPaging / 端到端翻页路径（万行场景）', () => {
  /** 模拟后端：结果集 totalRows 行，按 offset/pageSize 取，返回 {rows, total} */
  function backend(totalRows: number, page: number, pageSize: number) {
    const offset = (page - 1) * pageSize;
    const rows = Math.max(0, Math.min(pageSize, totalRows - offset));
    // 后端 total 的真实语义：读到本页为止的累计
    const total = offset + rows;
    return { rows, total };
  }

  it('🔴 10000 行 / pageSize=50：第 1 页渲染分页器，能一路翻到第 200 页', () => {
    const totalRows = 10000;
    const pageSize = 50;
    let page = 1;
    let confirmedTotal: number | null = null;
    const visited: number[] = [];

    // 模拟用户一路点「下一页」直到不再渲染分页器
    for (let guard = 0; guard < 500; guard += 1) {
      const { rows } = backend(totalRows, page, pageSize);
      const analysis = analyzePage({
        pageSize,
        rowCount: rows,
        clientSide: false
      });

      if (rows < pageSize) {
        confirmedTotal = (page - 1) * pageSize + rows;
      } else {
        confirmedTotal = null;
      }
      visited.push(page);

      if (!analysis.showPagination) break;
      page = resolvePageCount({ page, pageSize, confirmedTotal });
    }

    // 10000/50 = 200 页：第 200 页读满 → 仍给入口，第 201 页返回 0 行 → 收敛
    expect(visited[0]).toBe(1);
    expect(visited).toContain(200);
    expect(confirmedTotal).toBe(10000);
  });

  it('🔴 10 行小结果集：第 1 页就不渲染分页器（不制造死入口）', () => {
    const { rows } = backend(10, 1, 50);
    expect(analyzePage({ pageSize: 50, rowCount: rows, clientSide: false }).showPagination).toBe(false);
  });

  it('🔴 10000 行：即使后端 total 只报 50（第 1 页），也能翻到第 2 页拿到新数据', () => {
    const p1 = backend(10000, 1, 50);
    const p2 = backend(10000, 2, 50);
    // 后端第 1 页 total=50（远小于真实 10000）
    expect(p1.total).toBe(50);
    expect(analyzePage({ pageSize: 50, rowCount: p1.rows, clientSide: false }).showPagination).toBe(true);
    // 第 2 页确实换成了新数据（offset 生效）
    expect(p2.rows).toBe(50);
  });
});
