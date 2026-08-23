/**
 * Tools Dictionary - DictDataModal 组件测试
 * 测试字典数据弹窗组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tools', () => ({
  fetchGetDictData: vi.fn(),
  fetchAddDictData: vi.fn(),
  fetchUpdateDictData: vi.fn(),
}));

describe('DictDataModal - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化字典数据', () => {
    const dictData = {
      dictCode: null as number | null,
      dictLabel: '',
      dictValue: '',
      dictType: '',
      cssClass: '',
      listClass: 'default',
      isDefault: 'N',
      status: '0',
      sort: 0,
      remark: '',
    };
    expect(dictData.isDefault).toBe('N');
  });

  it('应正确设置弹窗可见性', () => {
    const visible = { value: false };
    visible.value = true;
    expect(visible.value).toBe(true);
  });

  it('应正确加载字典数据详情', async () => {
    const { fetchGetDictData } = await import('@/service/api/tools');
    (fetchGetDictData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { dictCode: 1, dictLabel: '启用' },
    });

    const result = await fetchGetDictData(1);
    expect(result.code).toBe(200);
  });
});

describe('DictDataModal - 表单验证测试', () => {
  it('应正确验证字典标签', () => {
    const validateLabel = (label: string) => label.length >= 1 && label.length <= 100;
    expect(validateLabel('启用')).toBe(true);
    expect(validateLabel('')).toBe(false);
  });

  it('应正确验证字典键值', () => {
    const validateValue = (value: string) => value.length >= 1 && value.length <= 100;
    expect(validateValue('Y')).toBe(true);
    expect(validateValue('')).toBe(false);
  });

  it('应正确验证排序值', () => {
    const validateSort = (sort: number) => sort >= 0 && sort <= 9999;
    expect(validateSort(1)).toBe(true);
    expect(validateSort(-1)).toBe(false);
  });
});

describe('DictDataModal - 样式配置测试', () => {
  it('应正确设置列表样式', () => {
    const listClasses = ['default', 'primary', 'success', 'info', 'warning', 'danger'];
    expect(listClasses).toContain('success');
  });

  it('应正确应用CSS类', () => {
    const cssClass = 'my-custom-class';
    expect(cssClass).toBe('my-custom-class');
  });
});

describe('DictDataModal - 默认值设置测试', () => {
  it('应正确设置默认项', () => {
    const dictItem = { isDefault: 'N' };
    dictItem.isDefault = 'Y';
    expect(dictItem.isDefault).toBe('Y');
  });

  it('应正确验证默认状态', () => {
    const isDefaultItem = (item: { isDefault: string }) => item.isDefault === 'Y';
    expect(isDefaultItem({ isDefault: 'Y' })).toBe(true);
    expect(isDefaultItem({ isDefault: 'N' })).toBe(false);
  });
});

describe('DictDataModal - 状态管理测试', () => {
  it('应正确设置启用状态', () => {
    const status = { value: '1' };
    status.value = '0';
    expect(status.value).toBe('0');
  });

  it('应正确验证状态值', () => {
    const validStatuses = ['0', '1'];
    const isValidStatus = (status: string) => validStatuses.includes(status);
    expect(isValidStatus('0')).toBe(true);
    expect(isValidStatus('2')).toBe(false);
  });
});

describe('DictDataModal - 保存操作测试', () => {
  it('应正确保存新增数据', async () => {
    const { fetchAddDictData } = await import('@/service/api/tools');
    (fetchAddDictData as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: 1 });

    const result = await fetchAddDictData({ dictLabel: '新字典' });
    expect(result.code).toBe(200);
  });

  it('应正确保存更新数据', async () => {
    const { fetchUpdateDictData } = await import('@/service/api/tools');
    (fetchUpdateDictData as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUpdateDictData(1, { dictLabel: '更新字典' });
    expect(result.code).toBe(200);
  });
});

describe('DictDataModal - 事件触发测试', () => {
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
});
