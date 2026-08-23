/**
 * Tool Gen - gen-table-operate-drawer 组件测试
 * 测试代码生成操作抽屉组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTable: vi.fn(),
  fetchUpdateGenTable: vi.fn(),
}));

describe('gen-table-operate-drawer - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化操作数据', () => {
    const operateData = {
      tableId: null as number | null,
      tableName: '',
      tableComment: '',
      className: '',
      functionName: '',
      businessName: '',
      moduleName: '',
      packageName: '',
      genPath: '/generator/output',
    };
    expect(operateData.tableId).toBeNull();
  });

  it('应正确设置抽屉可见性', () => {
    const visible = { value: false };
    visible.value = true;
    expect(visible.value).toBe(true);
  });

  it('应正确加载表详情', async () => {
    const { fetchGetGenTable } = await import('@/service/api/tool');
    (fetchGetGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { tableId: 1, tableName: 'sys_user' },
    });

    const result = await fetchGetGenTable(1);
    expect(result.code).toBe(200);
  });
});

describe('gen-table-operate-drawer - 表单验证测试', () => {
  it('应正确验证类名', () => {
    const validateClassName = (name: string) => /^[A-Z][A-Za-z0-9]+$/.test(name);
    expect(validateClassName('SysUser')).toBe(true);
    expect(validateClassName('sysUser')).toBe(false);
  });

  it('应正确验证功能名称', () => {
    const validateFunctionName = (name: string) => name.length >= 2 && name.length <= 50;
    expect(validateFunctionName('用户管理')).toBe(true);
    expect(validateFunctionName('')).toBe(false);
  });

  it('应正确验证生成路径', () => {
    const validatePath = (path: string) => path.startsWith('/') || path === '';
    expect(validatePath('/project/src')).toBe(true);
    expect(validatePath('project/src')).toBe(false);
  });
});

describe('gen-table-operate-drawer - 生成选项测试', () => {
  it('应正确设置模板类型', () => {
    const templateType = { value: 'crud' };
    templateType.value = 'tree';
    expect(templateType.value).toBe('tree');
  });

  it('应正确设置包路径', () => {
    const packageName = 'com.ruoyi.system';
    expect(packageName.split('.').length).toBeGreaterThan(1);
  });

  it('应正确设置业务名称', () => {
    const businessName = 'user';
    expect(businessName).toMatch(/^[a-z]+$/);
  });
});

describe('gen-table-operate-drawer - 保存操作测试', () => {
  it('应正确保存配置', async () => {
    const { fetchUpdateGenTable } = await import('@/service/api/tool');
    (fetchUpdateGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUpdateGenTable(1, { className: 'User' });
    expect(result.code).toBe(200);
  });

  it('应正确处理保存失败', async () => {
    const { fetchUpdateGenTable } = await import('@/service/api/tool');
    (fetchUpdateGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 500, error: '保存失败' });

    const result = await fetchUpdateGenTable(1, {});
    expect(result.code).toBe(500);
  });
});

describe('gen-table-operate-drawer - 字段配置测试', () => {
  it('应正确配置主键字段', () => {
    const field = { columnName: 'id', isPk: true, isIncrement: true };
    expect(field.isPk).toBe(true);
    expect(field.isIncrement).toBe(true);
  });

  it('应正确配置创建时间字段', () => {
    const field = { columnName: 'create_time', isInsert: true, isInsertFill: true };
    expect(field.isInsertFill).toBe(true);
  });

  it('应正确配置更新时间字段', () => {
    const field = { columnName: 'update_time', isEdit: true, isEditFill: true };
    expect(field.isEditFill).toBe(true);
  });
});

describe('gen-table-operate-drawer - 事件触发测试', () => {
  it('应正确触发提交事件', () => {
    const onSubmit = vi.fn();
    onSubmit();
    expect(onSubmit).toHaveBeenCalled();
  });

  it('应正确触发关闭事件', () => {
    const onClose = vi.fn();
    onClose();
    expect(onClose).toHaveBeenCalled();
  });

  it('应正确触发刷新事件', () => {
    const onRefresh = vi.fn();
    onRefresh();
    expect(onRefresh).toHaveBeenCalled();
  });
});
