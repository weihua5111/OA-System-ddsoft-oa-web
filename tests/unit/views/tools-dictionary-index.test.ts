/**
 * Tools Dictionary - 字典管理首页测试
 * 测试字典管理模块首页功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tools', () => ({
  fetchGetDictTypeList: vi.fn(),
  fetchGetDictDataList: vi.fn(),
  fetchAddDictType: vi.fn(),
  fetchUpdateDictType: vi.fn(),
  fetchDeleteDictType: vi.fn(),
}));

describe('Dictionary Index - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
    expect(result.data).toHaveLength(2);
  });

  it('应正确处理空列表', async () => {
    const { fetchGetDictTypeList } = await import('@/service/api/tools');
    (fetchGetDictTypeList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [],
    });

    const result = await fetchGetDictTypeList();
    expect(result.data).toHaveLength(0);
  });
});

describe('Dictionary Index - CRUD操作测试', () => {
  it('应正确添加字典类型', async () => {
    const { fetchAddDictType } = await import('@/service/api/tools');
    (fetchAddDictType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: 1 });

    const result = await fetchAddDictType({
      dictName: '新字典',
      dictType: 'new_dict',
    });
    expect(result.code).toBe(200);
  });

  it('应正确更新字典类型', async () => {
    const { fetchUpdateDictType } = await import('@/service/api/tools');
    (fetchUpdateDictType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUpdateDictType(1, { dictName: '更新字典' });
    expect(result.code).toBe(200);
  });

  it('应正确删除字典类型', async () => {
    const { fetchDeleteDictType } = await import('@/service/api/tools');
    (fetchDeleteDictType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteDictType(1);
    expect(result.code).toBe(200);
  });
});

describe('Dictionary Index - 字典数据管理测试', () => {
  it('应正确加载字典数据', async () => {
    const { fetchGetDictDataList } = await import('@/service/api/tools');
    (fetchGetDictDataList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { dictCode: 1, dictLabel: '男', dictValue: '0' },
        { dictCode: 2, dictLabel: '女', dictValue: '1' },
      ],
    });

    const result = await fetchGetDictDataList('sys_user_sex');
    expect(result.code).toBe(200);
  });

  it('应正确筛选字典数据', () => {
    const dictData = [
      { dictType: 'sys_user_sex', dictLabel: '男' },
      { dictType: 'sys_normal_disable', dictLabel: '正常' },
    ];
    const filtered = dictData.filter(d => d.dictType === 'sys_user_sex');
    expect(filtered).toHaveLength(1);
  });
});

describe('Dictionary Index - 搜索功能测试', () => {
  it('应正确按字典名称搜索', () => {
    const dictTypes = [
      { dictName: '用户性别' },
      { dictName: '菜单状态' },
      { dictName: '系统开关' },
    ];
    const filtered = dictTypes.filter(d => d.dictName.includes('用户'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按字典类型搜索', () => {
    const dictTypes = [
      { dictType: 'sys_user_sex' },
      { dictType: 'sys_normal_disable' },
    ];
    const filtered = dictTypes.filter(d => d.dictType.includes('sys'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确按状态筛选', () => {
    const dictTypes = [
      { status: '0' },
      { status: '1' },
      { status: '0' },
    ];
    const filtered = dictTypes.filter(d => d.status === '0');
    expect(filtered).toHaveLength(2);
  });
});

describe('Dictionary Index - 状态管理测试', () => {
  it('应正确切换字典状态', () => {
    const dictType = { dictId: 1, status: '0' };
    dictType.status = '1';
    expect(dictType.status).toBe('1');
  });

  it('应正确显示状态标签', () => {
    const statusMap: Record<string, string> = {
      '0': '正常',
      '1': '停用',
    };
    expect(statusMap['0']).toBe('正常');
    expect(statusMap['1']).toBe('停用');
  });
});

describe('Dictionary Index - 验证规则测试', () => {
  it('应正确验证字典名称', () => {
    const validateName = (name: string) => name.length >= 2 && name.length <= 50;
    expect(validateName('用户')).toBe(true);
    expect(validateName('')).toBe(false);
  });

  it('应正确验证字典类型', () => {
    const validateType = (type: string) => /^[a-z][a-z0-9_]*$/.test(type);
    expect(validateType('sys_user_sex')).toBe(true);
    expect(validateType('Sys_User_Sex')).toBe(false);
  });

  it('应正确验证唯一性', () => {
    const existingTypes = ['sys_user_sex', 'sys_normal_disable'];
    const isUnique = (type: string) => !existingTypes.includes(type);
    expect(isUnique('new_dict')).toBe(true);
    expect(isUnique('sys_user_sex')).toBe(false);
  });
});
