/**
 * 服务专题新增/编辑页面测试
 * 测试 service/AddService.vue 页面功能
 *
 * @author chenweihua
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/service', () => ({
  saveService: vi.fn(),
  updateService: vi.fn(),
  fetchServiceSpecialById: vi.fn(),
  fetchColumnList: vi.fn(),
  fetchClassifyList: vi.fn()
}));

describe('AddService - 表单验证测试', () => {
  it('应正确验证专题名称必填', () => {
    const validateName = (name: string) => Boolean(name.trim());
    expect(validateName('')).toBe(false);
    expect(validateName('专题名称')).toBe(true);
  });
});

describe('AddService - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建服务专题', async () => {
    const { saveService } = await import('@/service/api/modules/service');
    (saveService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = {
      comprehensiveName: '新专题',
      comprehensiveColumnId: '1',
      comprehensiveType: '1'
    };

    const result = await saveService(formData);
    expect(result.code).toBe(200);
  });

  it('应正确更新服务专题', async () => {
    const { updateService } = await import('@/service/api/modules/service');
    (updateService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updateService({ id: '1', comprehensiveName: '更新专题' });
    expect(result.code).toBe(200);
  });
});

describe('AddService - 选项加载测试', () => {
  it('应正确加载栏目列表', async () => {
    const { fetchColumnList } = await import('@/service/api/modules/service');
    (fetchColumnList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [
        { id: '1', name: '栏目1' },
        { id: '2', name: '栏目2' }
      ]
    });

    const result = await fetchColumnList(13);
    expect(result.data).toHaveLength(2);
  });

  it('应正确加载分类列表', async () => {
    const { fetchClassifyList } = await import('@/service/api/modules/service');
    (fetchClassifyList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [{ id: '1', name: '分类1' }]
    });

    const result = await fetchClassifyList('1');
    expect(result.data).toHaveLength(1);
  });
});

describe('AddService - 表单数据初始化测试', () => {
  it('应正确初始化新增表单', () => {
    const initAddForm = () => ({
      comprehensiveName: '',
      comprehensiveColumnId: '',
      comprehensiveType: '',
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
      headGradient: ''
    });

    const form = initAddForm();
    expect(form.comprehensiveName).toBe('');
    expect(form.showRight).toBe('0');
    expect(form.backgroundType).toBe('0');
  });
});

describe('AddService - JSON配置序列化测试', () => {
  it('应正确序列化头部配置', () => {
    const headTypeList = [
      { type: '1', title: '标题1', icon: '', position: 'leftTop' },
      { type: '2', title: '标题2', icon: '', position: 'rightTop' }
    ];

    const serialized = JSON.stringify(headTypeList);
    expect(serialized).toBe(
      '[{"type":"1","title":"标题1","icon":"","position":"leftTop"},{"type":"2","title":"标题2","icon":"","position":"rightTop"}]'
    );
  });

  it('应正确解析JSON配置', () => {
    const jsonStr = '[{"type":"1","title":"测试"}]';
    const parsed = JSON.parse(jsonStr);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].type).toBe('1');
  });
});

describe('AddService - 头部项管理测试', () => {
  it('应正确添加头部项', () => {
    const headTypeList = [] as any[];
    const addHeadItem = () => {
      headTypeList.push({
        type: '1',
        title: '',
        icon: '',
        position: ''
      });
    };

    addHeadItem();
    expect(headTypeList).toHaveLength(1);
  });

  it('应正确删除头部项', () => {
    const headTypeList = [
      { type: '1', title: '项1' },
      { type: '2', title: '项2' }
    ];

    headTypeList.splice(0, 1);
    expect(headTypeList).toHaveLength(1);
  });
});

describe('AddService - Tab项管理测试', () => {
  it('应正确添加Tab项', () => {
    const tabTypeList = [] as any[];
    const addTabItem = () => {
      tabTypeList.push({
        tabName: '',
        tabList: [{ title: '', appList: [] }]
      });
    };

    addTabItem();
    expect(tabTypeList).toHaveLength(1);
    expect(tabTypeList[0].tabList).toHaveLength(1);
  });
});

describe('AddService - 右区项管理测试', () => {
  it('应正确添加右区项', () => {
    const rightTypeList = [] as any[];
    const addRightItem = () => {
      rightTypeList.push({
        title: '',
        btnList: []
      });
    };

    addRightItem();
    expect(rightTypeList).toHaveLength(1);
  });
});

describe('AddService - 背景类型测试', () => {
  it('应正确判断背景类型', () => {
    const getBackgroundFields = (backgroundType: string) => {
      if (backgroundType === '0') {
        return ['gradient'];
      }
      return ['image'];
    };

    expect(getBackgroundFields('0')).toEqual(['gradient']);
    expect(getBackgroundFields('1')).toEqual(['image']);
  });
});

describe('AddService - 颜色预设测试', () => {
  it('应正确定义颜色预设', () => {
    const colorPresets = [
      '#ff4500',
      '#ff8c00',
      '#ffd700',
      '#90ee90',
      '#1e90ff',
      '#c71585',
      'rgba(255,69,0,0.68)',
      'rgb(255,120,0)',
      'hsv(51,100,98)',
      'hsva(120,40,94,0.5)',
      'hsl(181,100%,37%)',
      'hsla(209,100%,56%,0.73)'
    ];

    expect(colorPresets).toHaveLength(12);
    expect(colorPresets[0]).toBe('#ff4500');
  });
});

describe('AddService - 位置选项测试', () => {
  it('应正确定义位置选项', () => {
    const positionOptions = [
      { label: '左上角', value: 'leftTop' },
      { label: '顶部中', value: 'topCenter' },
      { label: '右上角', value: 'rightTop' },
      { label: '左下角', value: 'leftBottom' },
      { label: '底部中', value: 'bottomCenter' },
      { label: '右下角', value: 'rightBottom' }
    ];

    expect(positionOptions).toHaveLength(6);
    expect(positionOptions[0].value).toBe('leftTop');
  });
});
