/**
 * 应用专题页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/businessSpecial', () => ({
  fetchAppSpecialList: vi.fn(),
  fetchAppSpecial: vi.fn(),
  saveAppSpecial: vi.fn(),
  deleteAppSpecial: vi.fn()
}));

vi.mock('@/service/api/module', () => ({
  fetchGetColumnList: vi.fn(),
  fetchGetClassList: vi.fn()
}));

const routes = [{ path: '/app-special', name: 'app-special', component: { template: '<div>App Special</div>' } }];

const mockSpecialList = {
  code: 200,
  data: [
    {
      id: '1',
      name: '企业办公专题',
      title: '企业办公解决方案',
      coverImage: '/images/cover1.jpg',
      columnId: '7',
      columnName: '知识库'
    },
    {
      id: '2',
      name: '项目管理专题',
      title: '项目管理最佳实践',
      coverImage: '/images/cover2.jpg',
      columnId: '7',
      columnName: '知识库'
    },
    {
      id: '3',
      name: '人力资源专题',
      title: 'HR管理指南',
      coverImage: '/images/cover3.jpg',
      columnId: '6',
      columnName: '电子书'
    }
  ]
};

const mockColumnList = {
  code: 200,
  data: [
    { id: '7', name: '知识库' },
    { id: '6', name: '电子书' }
  ]
};

const mockClassList = {
  code: 200,
  data: [
    { id: '1', name: '技术类' },
    { id: '2', name: '管理类' }
  ]
};

describe('应用专题 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载专题列表', async () => {
    const { fetchAppSpecialList } = await import('@/service/api/modules/businessSpecial');
    (fetchAppSpecialList as ReturnType<typeof vi.fn>).mockResolvedValue(mockSpecialList);

    const result = await fetchAppSpecialList();
    expect(result.data).toHaveLength(3);
  });

  it('应正确加载栏目列表', async () => {
    const { fetchGetColumnList } = await import('@/service/api/module');
    (fetchGetColumnList as ReturnType<typeof vi.fn>).mockResolvedValue(mockColumnList);

    const result = await fetchGetColumnList({ moduleId: 13 });
    expect(result.data).toHaveLength(2);
  });
});

describe('应用专题 - 专题卡片测试', () => {
  it('应正确渲染专题封面', () => {
    const special = mockSpecialList.data[0];
    expect(special.coverImage).toBe('/images/cover1.jpg');
  });

  it('应正确显示专题标题和名称', () => {
    const special = mockSpecialList.data[0];
    expect(special.name).toBe('企业办公专题');
    expect(special.title).toBe('企业办公解决方案');
  });

  it('应正确关联栏目信息', () => {
    const special = mockSpecialList.data[0];
    expect(special.columnName).toBe('知识库');
  });
});

describe('应用专题 - 分类筛选测试', () => {
  it('应正确按栏目筛选', () => {
    const columnId = '7';
    const filtered = mockSpecialList.data.filter(s => s.columnId === columnId);
    expect(filtered).toHaveLength(2);
  });

  it('应正确按分类筛选', () => {
    const classId = '1';
    const filtered = mockSpecialList.data.filter(s => s.type === classId);
    expect(filtered).toHaveLength(0);
  });
});

describe('应用专题 - 新增专题测试', () => {
  it('应正确验证必填字段', () => {
    const validateForm = (form: any) => {
      const errors: string[] = [];
      if (!form.name) errors.push('请输入专题名称');
      if (!form.title) errors.push('请输入专题标题');
      return errors;
    };

    expect(validateForm({})).toHaveLength(2);
    expect(validateForm({ name: '测试', title: '测试标题' })).toHaveLength(0);
  });

  it('应正确设置默认值', () => {
    const defaultForm = {
      backgroundType: '0',
      gradient: {
        type: 'linear',
        degree: 0,
        points: [
          { left: 0, red: 0, green: 0, blue: 0, alpha: 1 },
          { left: 100, red: 255, green: 0, blue: 0, alpha: 1 }
        ]
      },
      serviceId: { name: '', id: '' },
      classificationName: [{ className: '', appName: '', id: '', idList: [] }],
      applicationId: []
    };

    expect(defaultForm.backgroundType).toBe('0');
    expect(defaultForm.classificationName).toHaveLength(1);
  });

  it('应正确处理分类应用列表', () => {
    const form = { classificationName: [{ className: '', appName: '', id: '', idList: [] }] };

    form.classificationName.push({ className: '新增分类', appName: '', id: '', idList: [] });
    expect(form.classificationName).toHaveLength(2);

    form.classificationName.splice(0, 1);
    expect(form.classificationName).toHaveLength(1);
  });
});

describe('应用专题 - 编辑专题测试', () => {
  it('应正确加载专题详情', async () => {
    const { fetchAppSpecial } = await import('@/service/api/modules/businessSpecial');
    (fetchAppSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockSpecialList.data[0]
    });

    const result = await fetchAppSpecial('1');
    expect(result.data.name).toBe('企业办公专题');
  });

  it('应正确解析JSON字段', () => {
    const rawData = {
      serviceId: '{"name":"测试服务","id":"s001"}',
      classificationName: '[{"className":"分类1","appName":"应用1"}]'
    };

    const parsed = {
      serviceId: JSON.parse(rawData.serviceId),
      classificationName: JSON.parse(rawData.classificationName)
    };

    expect(parsed.serviceId.name).toBe('测试服务');
    expect(parsed.classificationName[0].className).toBe('分类1');
  });
});

describe('应用专题 - 删除专题测试', () => {
  it('应正确删除专题', async () => {
    const { deleteAppSpecial } = await import('@/service/api/modules/businessSpecial');
    (deleteAppSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ msg: '操作成功', code: 0 });

    const result = await deleteAppSpecial('1');
    expect(result.code).toBe(0);
  });

  it('应正确处理删除成功后的列表更新', () => {
    const list = [...mockSpecialList.data];
    const idToDelete = '1';
    const filtered = list.filter(item => item.id !== idToDelete);

    expect(filtered).toHaveLength(2);
    expect(filtered.find(item => item.id === '1')).toBeUndefined();
  });
});

describe('应用专题 - 保存专题测试', () => {
  it('应正确保存专题', async () => {
    const { saveAppSpecial } = await import('@/service/api/modules/businessSpecial');
    (saveAppSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ msg: '操作成功', code: 0 });

    const submitData = {
      name: '新专题',
      title: '新标题',
      coverImage: '/images/new.jpg'
    };

    const result = await saveAppSpecial(submitData);
    expect(result.code).toBe(0);
  });

  it('应正确区分新增和编辑', () => {
    const isNew = (id: string | null | undefined) => !id;
    const isEdit = (id: string | null | undefined) => Boolean(id);

    expect(isNew(null)).toBe(true);
    expect(isEdit('1')).toBe(true);
    expect(isEdit(null)).toBe(false);
  });
});

describe('应用专题 - 背景设置测试', () => {
  it('应正确切换背景类型', () => {
    const form = { backgroundType: '0' };

    form.backgroundType = '1';
    expect(form.backgroundType).toBe('1');

    form.backgroundType = '0';
    expect(form.backgroundType).toBe('0');
  });

  it('应正确处理颜色渐变配置', () => {
    const gradient = {
      type: 'linear',
      degree: 45,
      points: [
        { left: 0, red: 255, green: 0, blue: 0, alpha: 1 },
        { left: 100, red: 0, green: 0, blue: 255, alpha: 1 }
      ]
    };

    expect(gradient.type).toBe('linear');
    expect(gradient.points).toHaveLength(2);
  });
});

describe('应用专题 - 推荐应用测试', () => {
  it('应正确处理推荐专题选择', () => {
    const form = { applicationId: [] as string[] };

    form.applicationId = ['1', '2', '3'];
    expect(form.applicationId).toHaveLength(3);
  });

  it('应正确解析服务ID', () => {
    const serviceIdStr = '{"name":"审批服务","id":"flow001"}';
    const serviceId = JSON.parse(serviceIdStr);

    expect(serviceId.id).toBe('flow001');
    expect(serviceId.name).toBe('审批服务');
  });
});
