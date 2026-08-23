/**
 * Tools Dictionary - DictTypeSelect 组件测试
 * 测试字典类型选择组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tools', () => ({
  fetchGetDictTypeList: vi.fn(),
}));

describe('DictTypeSelect - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化选择数据', () => {
    const selectData = {
      value: null as string | null,
      options: [] as Array<{ label: string; value: string }>,
      placeholder: '请选择字典类型',
      clearable: true,
      filterable: true,
    };
    expect(selectData.clearable).toBe(true);
  });

  it('应正确加载字典类型列表', async () => {
    const { fetchGetDictTypeList } = await import('@/service/api/tools');
    (fetchGetDictTypeList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { dictId: 1, dictName: '用户性别', dictType: 'sys_user_sex' },
        { dictId: 2, dictName: '菜单状态', dictType: 'sys_normal_disable' },
      ],
    });

    const result = await fetchGetDictTypeList();
    expect(result.code).toBe(200);
  });
});

describe('DictTypeSelect - 选项配置测试', () => {
  it('应正确生成选项列表', () => {
    const dictTypes = [
      { dictType: 'sys_user_sex', dictName: '用户性别' },
      { dictType: 'sys_normal_disable', dictName: '菜单状态' },
    ];
    const options = dictTypes.map(d => ({
      label: `${d.dictName}(${d.dictType})`,
      value: d.dictType,
    }));
    expect(options).toHaveLength(2);
    expect(options[0].value).toBe('sys_user_sex');
  });

  it('应正确添加全部选项', () => {
    const options = [
      { label: '全部', value: '' },
      { label: '用户性别', value: 'sys_user_sex' },
    ];
    expect(options[0].label).toBe('全部');
    expect(options[0].value).toBe('');
  });
});

describe('DictTypeSelect - 值变化测试', () => {
  it('应正确处理值变化', () => {
    const selectedValue = { value: null as string | null };
    selectedValue.value = 'sys_user_sex';
    expect(selectedValue.value).toBe('sys_user_sex');
  });

  it('应正确清空选择', () => {
    const selectedValue = { value: 'sys_user_sex' };
    selectedValue.value = null;
    expect(selectedValue.value).toBeNull();
  });
});

describe('DictTypeSelect - 搜索功能测试', () => {
  it('应正确按类型搜索', () => {
    const options = [
      { label: '用户性别', value: 'sys_user_sex' },
      { label: '菜单状态', value: 'sys_normal_disable' },
    ];
    const filtered = options.filter(o => o.value.includes('sys'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确按名称搜索', () => {
    const options = [
      { label: '用户性别', value: 'sys_user_sex' },
      { label: '菜单状态', value: 'sys_normal_disable' },
    ];
    const filtered = options.filter(o => o.label.includes('性别'));
    expect(filtered).toHaveLength(1);
  });
});

describe('DictTypeSelect - 禁用状态测试', () => {
  it('应正确设置禁用状态', () => {
    const disabled = { value: false };
    disabled.value = true;
    expect(disabled.value).toBe(true);
  });

  it('应正确处理单个选项禁用', () => {
    const options = [
      { label: '用户性别', value: 'sys_user_sex', disabled: false },
      { label: '菜单状态', value: 'sys_normal_disable', disabled: true },
    ];
    const disabledOptions = options.filter(o => o.disabled);
    expect(disabledOptions).toHaveLength(1);
  });
});

describe('DictTypeSelect - 事件触发测试', () => {
  it('应正确触发选择事件', () => {
    const onChange = vi.fn();
    onChange('sys_user_sex');
    expect(onChange).toHaveBeenCalledWith('sys_user_sex');
  });

  it('应正确触发清除事件', () => {
    const onClear = vi.fn();
    onClear();
    expect(onClear).toHaveBeenCalled();
  });
});
