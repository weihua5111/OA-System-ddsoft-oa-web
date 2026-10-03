/**
 * 20261003-chenweihua：G3 导入导出/级联纯函数测试。
 * 意图：把 Excel 导入导出与级联相关的可测逻辑从页面组件里抽出来独立验证，
 *       页面组件只保留胶水代码（文件读取、按钮、事件接线）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchDataPage } from '@/service/api/avue/binding';
import {
  type AvueColumn,
  buildCascadeMap,
  buildExportColumns,
  buildRowValue,
  fetchAllRows,
  parseImportSheet
} from './excel';

vi.mock('@/service/api/avue/binding', () => ({
  fetchDataPage: vi.fn()
}));

function col(over: Partial<AvueColumn>): AvueColumn {
  return { prop: 'p', label: '字段', hide: false, showColumn: true, ...over };
}

describe('buildExportColumns', () => {
  it('只导出有 prop 且有 label 的可见列', () => {
    const columns: AvueColumn[] = [
      col({ prop: 'name', label: '姓名' }),
      col({ prop: 'age', label: '年龄' }),
      col({ prop: '', label: '无 prop' }),
      col({ prop: 'hidden', label: '隐藏列', hide: true }),
      col({ prop: 'noCol', label: '不显示列', showColumn: false })
    ];
    const out = buildExportColumns(columns);
    expect(out).toEqual([
      { key: 'name', title: '姓名' },
      { key: 'age', title: '年龄' }
    ]);
  });

  it('空列返回空数组', () => {
    expect(buildExportColumns([])).toEqual([]);
  });
});

describe('fetchAllRows', () => {
  beforeEach(() => {
    vi.mocked(fetchDataPage).mockReset();
  });

  const pageRows = (n: number, start = 0) => Array.from({ length: n }, (_, i) => ({ id: String(start + i) }));

  it('满页继续、不满页即末页：拉全量直到 natural cutoff', async () => {
    // 第一页恰好满 200 → 继续翻页；第二页 50 条不满一页 → 判定为末页
    const first = pageRows(200);
    const second = pageRows(50, 200);
    vi.mocked(fetchDataPage)
      .mockResolvedValueOnce({ data: { records: first, total: 250 } } as any)
      .mockResolvedValueOnce({ data: { records: second, total: 250 } } as any);

    const rows = await fetchAllRows('cfg1', { sortField: 'create_time' });
    expect(rows).toHaveLength(250);
    expect(fetchDataPage).toHaveBeenCalledTimes(2);
    // P1-6：外部参数先展开、page/limit 由循环控制，不得被外部覆盖
    expect(fetchDataPage).toHaveBeenNthCalledWith(1, 'cfg1', { page: 1, limit: 200, sortField: 'create_time' });
    expect(fetchDataPage).toHaveBeenNthCalledWith(2, 'cfg1', { page: 2, limit: 200, sortField: 'create_time' });
  });

  it('P1-5：total 缺失（0）时不再只拉一页就误返回——满页继续、直到不满页', async () => {
    const first = pageRows(200);
    const second = pageRows(1, 200);
    vi.mocked(fetchDataPage)
      .mockResolvedValueOnce({ data: { records: first, total: 0 } } as any)
      .mockResolvedValueOnce({ data: { records: second, total: 0 } } as any);

    const rows = await fetchAllRows('cfg1');
    expect(rows).toHaveLength(201);
    expect(fetchDataPage).toHaveBeenCalledTimes(2);
  });

  it('单页数据不满一页时只请求一次', async () => {
    vi.mocked(fetchDataPage).mockResolvedValueOnce({ data: { records: pageRows(5), total: 5 } } as any);
    const rows = await fetchAllRows('cfg1');
    expect(rows).toHaveLength(5);
    expect(fetchDataPage).toHaveBeenCalledTimes(1);
  });

  it('total 明确且首页已凑齐时提前终止：不再发第二页空请求', async () => {
    const first = pageRows(200);
    vi.mocked(fetchDataPage).mockResolvedValueOnce({ data: { records: first, total: 200 } } as any);

    const rows = await fetchAllRows('cfg1');
    expect(rows).toHaveLength(200);
    expect(fetchDataPage).toHaveBeenCalledTimes(1);
  });
});

describe('parseImportSheet', () => {
  const columns: AvueColumn[] = [col({ prop: 'name', label: '姓名' }), col({ prop: 'age', label: '年龄' })];

  it('按表头 label 映射到 prop，剔除空值与未知列', () => {
    const sheet = [
      ['姓名', '年龄', '多余列'],
      ['张三', 30, 'x'],
      ['李四', '', 'y'],
      ['', '', '']
    ];
    const rows = parseImportSheet(sheet, columns);
    expect(rows).toEqual([{ name: '张三', age: 30 }, { name: '李四' }]);
  });

  it('P2-1：纯空格字符串视为空值剔除', () => {
    const sheet = [
      ['姓名', '年龄'],
      ['张三', '   '],
      ['   ', 30]
    ];
    const rows = parseImportSheet(sheet, columns);
    expect(rows).toEqual([{ name: '张三' }, { age: 30 }]);
  });

  it('只有表头没有数据行时返回空', () => {
    expect(parseImportSheet([['姓名', '年龄']], columns)).toEqual([]);
  });

  it('空 sheet 返回空', () => {
    expect(parseImportSheet([], columns)).toEqual([]);
  });
});

describe('buildCascadeMap', () => {
  it('提取声明 cascadeFrom 的列，prop -> 父 prop', () => {
    const columns: AvueColumn[] = [
      col({ prop: 'dept', label: '部门' }),
      col({ prop: 'user', label: '人员', cascadeFrom: 'dept' }),
      col({ prop: 'area', label: '地区', cascadeFrom: 'city' })
    ];
    const map = buildCascadeMap(columns);
    expect(map.get('user')).toBe('dept');
    expect(map.get('area')).toBe('city');
    expect(map.size).toBe(2);
  });

  it('无级联列返回空 Map', () => {
    expect(buildCascadeMap([col({ prop: 'a', label: 'A' })])).toEqual(new Map());
  });
});

describe('buildRowValue', () => {
  it('从表单取父字段值作为 rowValue', () => {
    expect(buildRowValue({ dept: '10', name: 'x' }, 'dept')).toBe('10');
  });

  it('父字段未填返回空串', () => {
    expect(buildRowValue({ name: 'x' }, 'dept')).toBe('');
    expect(buildRowValue({ dept: null }, 'dept')).toBe('');
  });
});
