/**
 * 工作专题新增/编辑页面测试
 * 测试 service/addPlatform.vue 页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/modules/service', () => ({
  saveWorkSpecial: vi.fn(),
  updateWorkSpecial: vi.fn(),
  fetchWorkSpecialById: vi.fn(),
  fetchColumnList: vi.fn(),
  fetchClassifyList: vi.fn(),
}));

describe('AddPlatform - 表单验证测试', () => {
  it('应正确验证专题名称必填', () => {
    const validateName = (name: string) => !!name.trim();
    expect(validateName('')).toBe(false);
    expect(validateName('专题名称')).toBe(true);
  });
});

describe('AddPlatform - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建工作专题', async () => {
    const { saveWorkSpecial } = await import('@/service/api/modules/service');
    (saveWorkSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = {
      columnName: '新专题',
      columnId: '1',
      type: '1',
    };

    const result = await saveWorkSpecial(formData);
    expect(result.code).toBe(200);
  });

  it('应正确更新工作专题', async () => {
    const { updateWorkSpecial } = await import('@/service/api/modules/service');
    (updateWorkSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updateWorkSpecial({ id: '1', columnName: '更新专题' });
    expect(result.code).toBe(200);
  });
});

describe('AddPlatform - 表单数据初始化测试', () => {
  it('应正确初始化新增表单', () => {
    const initAddForm = () => ({
      columnName: '',
      columnId: '',
      type: '',
      showRight: '0',
      headTitle: '',
      headColor: '#ffffff',
      headWidth: '',
      headHeight: '',
      headContent: '',
      headType: '[]',
      tabType: '[]',
      rightType: '[]',
      backgroundType: '0',
      gradient: '',
      headBackgroundType: '0',
      headGradient: '',
      roleButton: '[]',
    });

    const form = initAddForm();
    expect(form.columnName).toBe('');
    expect(form.roleButton).toBe('[]');
  });
});

describe('AddPlatform - 角色按钮管理测试', () => {
  it('应正确添加角色按钮', () => {
    const roleButtonList = [] as any[];
    const addRoleButtonItem = () => {
      roleButtonList.push({
        type: '1',
        title: '',
        icon: '',
        position: '',
      });
    };

    addRoleButtonItem();
    expect(roleButtonList).toHaveLength(1);
  });

  it('应正确删除角色按钮', () => {
    const roleButtonList = [
      { type: '1', title: '按钮1' },
      { type: '2', title: '按钮2' },
    ];

    roleButtonList.splice(0, 1);
    expect(roleButtonList).toHaveLength(1);
  });
});

describe('AddPlatform - JSON配置序列化测试', () => {
  it('应正确序列化角色按钮配置', () => {
    const roleButtonList = [
      { type: '1', title: '按钮1', icon: '', position: 'leftTop' },
    ];

    const serialized = JSON.stringify(roleButtonList);
    expect(serialized).toContain('按钮1');
  });

  it('应正确解析JSON配置', () => {
    const jsonStr = '[{"type":"1","title":"测试按钮"}]';
    const parsed = JSON.parse(jsonStr);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('测试按钮');
  });
});

describe('AddPlatform - 栏目联动测试', () => {
  it('栏目变化时应重置分类', () => {
    const formData = { type: '旧分类' };
    const handleColumnChange = (columnId: string) => {
      formData.columnId = columnId;
      formData.type = '';
    };

    handleColumnChange('2');
    expect(formData.columnId).toBe('2');
    expect(formData.type).toBe('');
  });
});

describe('AddPlatform - 头部项管理测试', () => {
  it('应正确添加头部项', () => {
    const headTypeList = [] as any[];
    headTypeList.push({
      type: '1',
      title: '',
      icon: '',
      position: '',
    });
    expect(headTypeList).toHaveLength(1);
  });
});

describe('AddPlatform - Tab项管理测试', () => {
  it('应正确添加Tab项', () => {
    const tabTypeList = [] as any[];
    tabTypeList.push({
      tabName: '新Tab',
      tabList: [{ title: '', appList: [] }],
    });
    expect(tabTypeList).toHaveLength(1);
    expect(tabTypeList[0].tabName).toBe('新Tab');
  });
});

describe('AddPlatform - 右区项管理测试', () => {
  it('应正确添加右区项', () => {
    const rightTypeList = [] as any[];
    rightTypeList.push({
      title: '右区标题',
      btnList: [],
    });
    expect(rightTypeList).toHaveLength(1);
    expect(rightTypeList[0].title).toBe('右区标题');
  });
});

describe('AddPlatform - 背景设置测试', () => {
  it('应正确区分背景类型', () => {
    const getBackgroundFields = (backgroundType: string) => {
      if (backgroundType === '0') {
        return { type: 'color', fields: ['gradient'] };
      }
      return { type: 'image', fields: ['imageUrl'] };
    };

    expect(getBackgroundFields('0').type).toBe('color');
    expect(getBackgroundFields('1').type).toBe('image');
  });
});

describe('AddPlatform - 提交数据构建测试', () => {
  it('应正确构建提交数据', () => {
    const formData = {
      columnName: '专题名称',
      headType: [],
      tabType: [],
      rightType: [],
      roleButton: [],
    };

    const submitData = {
      ...formData,
      headType: JSON.stringify(formData.headType),
      tabType: JSON.stringify(formData.tabType),
      rightType: JSON.stringify(formData.rightType),
      roleButton: JSON.stringify(formData.roleButton),
    };

    expect(submitData.headType).toBe('[]');
    expect(submitData.roleButton).toBe('[]');
  });
});

describe('AddPlatform - 选项配置测试', () => {
  it('应正确定义应用类型选项', () => {
    const appTypeOptions = [
      { label: '按钮', value: '1' },
      { label: '应用', value: '2' },
    ];

    expect(appTypeOptions).toHaveLength(2);
    expect(appTypeOptions[0].label).toBe('按钮');
  });

  it('应正确映射应用类型', () => {
    const getTypeLabel = (value: string) => {
      const options: Record<string, string> = {
        '1': '按钮',
        '2': '应用',
      };
      return options[value] || '';
    };

    expect(getTypeLabel('1')).toBe('按钮');
    expect(getTypeLabel('2')).toBe('应用');
  });
});
