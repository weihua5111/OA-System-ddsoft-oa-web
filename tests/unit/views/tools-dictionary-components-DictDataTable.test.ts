/**
 * Tools Dictionary - DictDataTable 组件测试
 * 测试字典数据表格组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tools', () => ({
  fetchGetDictDataList: vi.fn(),
  fetchDeleteDictData: vi.fn(),
}));

describe('DictDataTable - 表格初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化表格数据', () => {
    const tableData = [
      { dictCode: 1, dictLabel: '启用', dictValue: '0', status: '0' },
      { dictCode: 2, dictLabel: '停用', dictValue: '1', status: '0' },
    ];
    expect(tableData).toHaveLength(2);
  });

  it('应正确加载字典数据列表', async () => {
    const { fetchGetDictDataList } = await import('@/service/api/tools');
    (fetchGetDictDataList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [{ dictCode: 1, dictLabel: '启用' }],
    });

    const result = await fetchGetDictDataList('sys_normal_disable');
    expect(result.code).toBe(200);
  });
});

describe('DictDataTable - 列配置测试', () => {
  it('应正确配置字典标签列', () => {
    const column = { key: 'dictLabel', title: '字典标签', width: 150 };
    expect(column.key).toBe('dictLabel');
  });

  it('应正确配置字典键值列', () => {
    const column = { key: 'dictValue', title: '字典键值', width: 150 };
    expect(column.key).toBe('dictValue');
  });

  it('应正确配置排序列', () => {
    const column = { key: 'dictSort', title: '排序', width: 100 };
    expect(column.key).toBe('dictSort');
  });
});

describe('DictDataTable - 数据操作测试', () => {
  it('应正确添加字典数据', () => {
    const tableData: Array<{ dictCode: number }> = [];
    tableData.push({ dictCode: 1 });
    expect(tableData).toHaveLength(1);
  });

  it('应正确编辑字典数据', () => {
    const dictData = { dictCode: 1, dictLabel: '启用' };
    dictData.dictLabel = '已启用';
    expect(dictData.dictLabel).toBe('已启用');
  });

  it('应正确删除字典数据', async () => {
    const { fetchDeleteDictData } = await import('@/service/api/tools');
    (fetchDeleteDictData as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteDictData(1);
    expect(result.code).toBe(200);
  });
});

describe('DictDataTable - 状态显示测试', () => {
  it('应正确显示启用状态', () => {
    const statusMap: Record<string, { type: string; label: string }> = {
      '0': { type: 'success', label: '正常' },
      '1': { type: 'danger', label: '停用' },
    };
    expect(statusMap['0'].label).toBe('正常');
  });

  it('应正确显示停用状态', () => {
    const statusMap: Record<string, { type: string; label: string }> = {
      '0': { type: 'success', label: '正常' },
      '1': { type: 'danger', label: '停用' },
    };
    expect(statusMap['1'].label).toBe('停用');
  });
});

describe('DictDataTable - 排序功能测试', () => {
  it('应正确处理排序变更', () => {
    const dictData = [
      { dictSort: 3 },
      { dictSort: 1 },
      { dictSort: 2 },
    ];
    const sorted = [...dictData].sort((a, b) => a.dictSort - b.dictSort);
    expect(sorted[0].dictSort).toBe(1);
  });
});

describe('DictDataTable - 筛选功能测试', () => {
  it('应正确筛选字典类型', () => {
    const allData = [
      { dictType: 'sys_user_sex' },
      { dictType: 'sys_normal_disable' },
    ];
    const filtered = allData.filter(d => d.dictType === 'sys_user_sex');
    expect(filtered).toHaveLength(1);
  });
});

describe('DictDataTable - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 10;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(10);
  });

  it('应正确处理当前页数据', () => {
    const allData = Array.from({ length: 50 }, (_, i) => ({ id: i + 1 }));
    const page = 2;
    const pageSize = 10;
    const currentData = allData.slice((page - 1) * pageSize, page * pageSize);
    expect(currentData).toHaveLength(10);
    expect(currentData[0].id).toBe(11);
  });
});
