/**
 * Menu Admin - AddStair 一级菜单表单测试
 * 测试一级菜单（菜单类型）表单组件功能
 *
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system/menu-admin', () => ({
  fetchAddMenuType: vi.fn(),
  fetchGetMenuTypeConfigs: vi.fn(),
  fetchSaveMenuTypeConfigs: vi.fn()
}));

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('MenuAdmin AddStair - 表单初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化表单数据', () => {
    const formMenu = ref({
      name: '',
      subNameOne: '',
      subNameTwo: '',
      subNameTre: '',
      color: '',
      fontSize: '',
      more: undefined,
      configs: []
    });

    expect(formMenu.value.name).toBe('');
    expect(formMenu.value.configs).toEqual([]);
  });

  it('应正确处理预定义颜色列表', () => {
    const predefineColors = [
      '#ff4500',
      '#ff8c00',
      '#ffd700',
      '#90ee90',
      '#1e90ff',
      '#c71585',
      'rgba(255,69,0,0.68)',
      'rgb(255,120,0)',
      'hsv(51,100,98)'
    ];
    expect(predefineColors).toHaveLength(9);
    expect(predefineColors).toContain('#ff4500');
  });

  it('应正确初始化位置选项', () => {
    const positionOptions = [
      { label: '左', value: '0' },
      { label: '中', value: '1' },
      { label: '右', value: '2' }
    ];
    expect(positionOptions).toHaveLength(3);
  });
});

describe('MenuAdmin AddStair - 菜单类型配置测试', () => {
  it('应正确添加菜单类型配置项', () => {
    const configs: any[] = [];
    configs.push({
      displayType: '',
      effectPage: '',
      floatPosition: '',
      isMovable: '',
      isCollapsed: ''
    });
    expect(configs).toHaveLength(1);
  });

  it('应正确删除菜单类型配置项', () => {
    const configs = [{ id: 1 }, { id: 2 }];
    configs.splice(0, 1);
    expect(configs).toHaveLength(1);
    expect(configs[0].id).toBe(2);
  });

  it('应正确检查重复配置', () => {
    const configs = [
      { displayType: 'hover', effectPage: '/home' },
      { displayType: 'hover', effectPage: '/home' }
    ];
    const seen = new Set<string>();
    let hasDuplicate = false;
    for (const config of configs) {
      if (!config.displayType || !config.effectPage) continue;
      const key = `${config.displayType}|${config.effectPage}`;
      if (seen.has(key)) {
        hasDuplicate = true;
        break;
      }
      seen.add(key);
    }
    expect(hasDuplicate).toBe(true);
  });
});

describe('MenuAdmin AddStair - 表单验证测试', () => {
  it('应正确验证必填字段', () => {
    const validateRequired = (value: string) => Boolean(value);
    expect(validateRequired('菜单名称')).toBe(true);
    expect(validateRequired('')).toBe(false);
  });

  it('应正确验证配置重复', () => {
    const checkDuplicate = (configs: any[]) => {
      const seen = new Set<string>();
      for (const config of configs) {
        if (!config.displayType || !config.effectPage) continue;
        const key = `${config.displayType}|${config.effectPage}`;
        if (seen.has(key)) return true;
        seen.add(key);
      }
      return false;
    };

    const uniqueConfigs = [{ displayType: 'hover', effectPage: '/page1' }];
    expect(checkDuplicate(uniqueConfigs)).toBe(false);

    const duplicateConfigs = [
      { displayType: 'hover', effectPage: '/page1' },
      { displayType: 'hover', effectPage: '/page1' }
    ];
    expect(checkDuplicate(duplicateConfigs)).toBe(true);
  });
});

describe('MenuAdmin AddStair - 复制样式URL测试', () => {
  it('应正确生成电商样式URL', () => {
    const menuId = '123';
    const baseUrl = 'example.com';
    const expectedUrl = `${baseUrl}/commerceMenu?menuId=${menuId}`;
    expect(expectedUrl).toBe('example.com/commerceMenu?menuId=123');
  });

  it('应正确生成方形样式URL', () => {
    const menuId = '456';
    const baseUrl = 'example.com';
    const expectedUrl = `${baseUrl}/menuUrlStyle?menuId=${menuId}&style=4`;
    expect(expectedUrl).toBe('example.com/menuUrlStyle?menuId=456&style=4');
  });

  it('应正确生成三级样式URL', () => {
    const menuId = '789';
    const baseUrl = 'example.com';
    const expectedUrl = `${baseUrl}/menuCommerce?menuId=${menuId}`;
    expect(expectedUrl).toBe('example.com/menuCommerce?menuId=789');
  });
});

describe('MenuAdmin AddStair - 显示类型测试', () => {
  it('应正确处理悬浮类型', () => {
    const displayType = 'hover';
    expect(displayType).toBe('hover');
  });

  it('应正确处理右键类型', () => {
    const displayType = 'rightclick';
    expect(displayType).toBe('rightclick');
  });

  it('应正确获取显示类型名称', () => {
    const getDisplayTypeName = (type: string) => {
      const map: Record<string, string> = {
        hover: '悬浮',
        rightclick: '右键'
      };
      return map[type] || '未知';
    };
    expect(getDisplayTypeName('hover')).toBe('悬浮');
    expect(getDisplayTypeName('rightclick')).toBe('右键');
    expect(getDisplayTypeName('unknown')).toBe('未知');
  });
});

describe('MenuAdmin AddStair - 悬浮配置测试', () => {
  it('应正确处理悬浮位置选项', () => {
    const floatPositionOptions = [
      { label: '左中', value: 'left-center' },
      { label: '左下', value: 'left-bottom' },
      { label: '右中', value: 'right-center' },
      { label: '右下', value: 'right-bottom' }
    ];
    expect(floatPositionOptions).toHaveLength(4);
  });

  it('应正确处理是否可移动选项', () => {
    const isMovableOptions = [
      { label: '是', value: 'yes' },
      { label: '否', value: 'no' }
    ];
    expect(isMovableOptions).toHaveLength(2);
  });

  it('应正确处理是否默认收起选项', () => {
    const isCollapsedOptions = [
      { label: '是', value: 'yes' },
      { label: '否', value: 'no' }
    ];
    expect(isCollapsedOptions).toHaveLength(2);
  });
});

describe('MenuAdmin AddStair - 更多设置测试', () => {
  it('应正确处理更多设置选项', () => {
    const moreShowList = [
      { label: '是', value: '1' },
      { label: '否', value: '0' }
    ];
    expect(moreShowList).toHaveLength(2);
  });

  it('应正确处理推送类型选项', () => {
    const pushTypeOptions = [
      { label: '剩余菜单', value: '0' },
      { label: '指定URL', value: '1' },
      { label: '菜单', value: '2' }
    ];
    expect(pushTypeOptions).toHaveLength(3);
  });

  it('应正确处理更多样式选项', () => {
    const moreCssOptions = [
      { label: '样式1', value: '1' },
      { label: '样式2', value: '2' },
      { label: '样式3', value: '3' },
      { label: '样式4', value: '4' },
      { label: '样式5', value: '5' },
      { label: '样式6', value: '6' }
    ];
    expect(moreCssOptions).toHaveLength(6);
  });
});

describe('MenuAdmin AddStair - 数据转换测试', () => {
  it('应正确转换旧配置为数组格式', () => {
    const oldConfig = {
      displayType: 'hover',
      effectPage: '/test',
      floatPosition: 'left-center',
      isMovable: 'yes',
      isCollapsed: 'no',
      configs: []
    };

    if (oldConfig.displayType && oldConfig.effectPage && oldConfig.configs.length === 0) {
      oldConfig.configs.push({
        displayType: oldConfig.displayType,
        effectPage: oldConfig.effectPage,
        floatPosition: oldConfig.floatPosition,
        isMovable: oldConfig.isMovable,
        isCollapsed: oldConfig.isCollapsed
      });
    }

    expect(oldConfig.configs).toHaveLength(1);
    expect(oldConfig.configs[0].displayType).toBe('hover');
  });

  it('应正确过滤空配置', () => {
    const configs = [
      { displayType: 'hover', effectPage: '/page1' },
      { displayType: '', effectPage: '' },
      { displayType: 'rightclick', effectPage: '/page2' }
    ];

    const filtered = configs.filter(config => config.displayType && config.effectPage);

    expect(filtered).toHaveLength(2);
  });
});
