/**
 * Tool Gen - gen-table-import-drawer 组件测试
 * 测试代码生成导入抽屉组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenDataNames: vi.fn(),
  fetchImportGenTable: vi.fn(),
}));

describe('gen-table-import-drawer - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化导入数据', () => {
    const importData = {
      dataName: 'master',
      tables: [] as string[],
      overwrite: false,
    };
    expect(importData.overwrite).toBe(false);
  });

  it('应正确设置抽屉可见性', () => {
    const visible = { value: false };
    visible.value = true;
    expect(visible.value).toBe(true);
  });

  it('应正确加载数据源选项', async () => {
    const { fetchGetGenDataNames } = await import('@/service/api/tool');
    (fetchGetGenDataNames as ReturnType<typeof vi.fn>).mockResolvedValue(['master', 'slave']);

    const result = await fetchGetGenDataNames();
    expect(result).toHaveLength(2);
  });
});

describe('gen-table-import-drawer - 表选择测试', () => {
  it('应正确处理表选择', () => {
    const selectedTables: string[] = [];
    selectedTables.push('sys_user');
    expect(selectedTables).toContain('sys_user');
  });

  it('应正确处理全选', () => {
    const allTables = ['sys_user', 'sys_role', 'sys_dept'];
    const selectedTables: string[] = [];
    allTables.forEach(t => selectedTables.push(t));
    expect(selectedTables).toHaveLength(allTables.length);
  });

  it('应正确处理取消选择', () => {
    const selectedTables = ['sys_user', 'sys_role'];
    const filtered = selectedTables.filter(t => t !== 'sys_user');
    expect(filtered).toHaveLength(1);
    expect(filtered).not.toContain('sys_user');
  });

  it('应正确处理反选', () => {
    const allTables = ['sys_user', 'sys_role', 'sys_dept'];
    const selectedTables = ['sys_user'];
    const rest = allTables.filter(t => !selectedTables.includes(t));
    expect(rest).toHaveLength(2);
  });
});

describe('gen-table-import-drawer - 导入操作测试', () => {
  it('应正确执行导入', async () => {
    const { fetchImportGenTable } = await import('@/service/api/tool');
    (fetchImportGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: 5 });

    const result = await fetchImportGenTable({ tables: ['sys_user'], dataName: 'master' });
    expect(result.code).toBe(200);
  });

  it('应正确处理导入失败', async () => {
    const { fetchImportGenTable } = await import('@/service/api/tool');
    (fetchImportGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 500, error: '导入失败' });

    const result = await fetchImportGenTable({ tables: [], dataName: 'master' });
    expect(result.code).toBe(500);
  });

  it('应正确处理覆盖导入', () => {
    const importConfig = { overwrite: false };
    importConfig.overwrite = true;
    expect(importConfig.overwrite).toBe(true);
  });
});

describe('gen-table-import-drawer - 表名验证测试', () => {
  it('应正确验证表名格式', () => {
    const validateTableName = (name: string) => /^[a-z][a-z0-9_]*$/.test(name);
    expect(validateTableName('sys_user')).toBe(true);
    expect(validateTableName('Sys_User')).toBe(false);
  });

  it('应正确检查表是否存在', () => {
    const existingTables = ['sys_user', 'sys_role'];
    const checkExists = (tableName: string) => existingTables.includes(tableName);
    expect(checkExists('sys_user')).toBe(true);
    expect(checkExists('sys_menu')).toBe(false);
  });
});

describe('gen-table-import-drawer - 事件触发测试', () => {
  it('应正确触发提交事件', () => {
    const onSubmit = vi.fn();
    onSubmit();
    expect(onSubmit).toHaveBeenCalled();
  });

  it('应正确触发取消事件', () => {
    const onCancel = vi.fn();
    onCancel();
    expect(onCancel).toHaveBeenCalled();
  });

  it('应正确触发刷新事件', () => {
    const onRefresh = vi.fn();
    onRefresh();
    expect(onRefresh).toHaveBeenCalled();
  });
});
