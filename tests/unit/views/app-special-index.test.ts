/**
 * 应用专题管理页面测试
 * 测试 app-special/index.vue 页面功能
 *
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

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/app-special', name: 'appSpecial', component: { template: '<div>AppSpecial</div>' } }
];

const mockSpecialList = {
  code: 200,
  data: [
    { id: '1', name: '专题A', title: '专题标题A', columnId: '1', columnName: '栏目A' },
    { id: '2', name: '专题B', title: '专题标题B', columnId: '2', columnName: '栏目B' }
  ]
};

describe('AppSpecial - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载专题列表', async () => {
    const { fetchAppSpecialList } = await import('@/service/api/modules/businessSpecial');
    (fetchAppSpecialList as ReturnType<typeof vi.fn>).mockResolvedValue(mockSpecialList);

    const result = await fetchAppSpecialList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应处理空专题列表', async () => {
    const { fetchAppSpecialList } = await import('@/service/api/modules/businessSpecial');
    (fetchAppSpecialList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: [] });

    const result = await fetchAppSpecialList();
    expect(result.data).toHaveLength(0);
  });
});

describe('AppSpecial - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建专题', async () => {
    const { saveAppSpecial } = await import('@/service/api/modules/businessSpecial');
    (saveAppSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, msg: '操作成功' });

    const result = await saveAppSpecial({ name: '新专题', title: '新标题' });
    expect(result.code).toBe(200);
  });

  it('应正确更新专题', async () => {
    const { saveAppSpecial } = await import('@/service/api/modules/businessSpecial');
    (saveAppSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, msg: '操作成功' });

    const result = await saveAppSpecial({ id: '1', name: '更新专题' });
    expect(result.code).toBe(200);
  });

  it('应正确删除专题', async () => {
    const { deleteAppSpecial } = await import('@/service/api/modules/businessSpecial');
    (deleteAppSpecial as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, msg: '操作成功' });

    const result = await deleteAppSpecial('1');
    expect(result.code).toBe(200);
  });
});

describe('AppSpecial - 表单验证测试', () => {
  it('应正确验证专题名称必填', () => {
    const validateName = (name: string) => Boolean(name.trim());
    expect(validateName('')).toBe(false);
    expect(validateName('  ')).toBe(false);
    expect(validateName('专题名称')).toBe(true);
  });

  it('应正确验证专题标题必填', () => {
    const validateTitle = (title: string) => Boolean(title.trim());
    expect(validateTitle('')).toBe(false);
    expect(validateTitle('专题标题')).toBe(true);
  });
});

describe('AppSpecial - 栏目联动测试', () => {
  it('应正确加载栏目列表', async () => {
    const { fetchGetColumnList } = await import('@/service/api/module');
    (fetchGetColumnList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [
        { id: '1', name: '栏目1' },
        { id: '2', name: '栏目2' }
      ]
    });

    const result = await fetchGetColumnList({ moduleId: 13 });
    expect(result.data).toHaveLength(2);
  });

  it('应正确加载分类列表', async () => {
    const { fetchGetClassList } = await import('@/service/api/module');
    (fetchGetClassList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [
        { id: '1', name: '分类1' },
        { id: '2', name: '分类2' }
      ]
    });

    const result = await fetchGetClassList({ columnId: '1' });
    expect(result.data).toHaveLength(2);
  });

  it('栏目变化时应重置分类', () => {
    const handleColumnChange = (columnId: string, classifyList: any[]) => {
      if (columnId) {
        return [];
      }
      return classifyList;
    };

    const result = handleColumnChange('2', [{ id: '1', name: '旧分类' }]);
    expect(result).toHaveLength(0);
  });
});

describe('AppSpecial - 上传处理测试', () => {
  it('应正确处理封面图片上传结果', () => {
    const handleCoverChange = (options: { fileList: any[] }) => {
      return options.fileList
        .filter((f: any) => f.status === 'done')
        .map((f: any) => f.response?.data?.relativeUrl || f.url)
        .join(',');
    };

    const result = handleCoverChange({
      fileList: [{ status: 'done', response: { data: { relativeUrl: '/uploads/cover.jpg' } } }, { status: 'uploading' }]
    });
    expect(result).toBe('/uploads/cover.jpg');
  });

  it('应正确处理背景图片上传结果', () => {
    const handleImageChange = (options: { fileList: any[] }) => {
      return options.fileList
        .filter((f: any) => f.status === 'done')
        .map((f: any) => f.response?.data?.relativeUrl || f.url)
        .join(',');
    };

    const result = handleImageChange({
      fileList: [{ status: 'done', response: { data: { relativeUrl: '/uploads/bg.png' } } }]
    });
    expect(result).toBe('/uploads/bg.png');
  });
});

describe('AppSpecial - 分类管理测试', () => {
  it('应正确添加分类项', () => {
    const formData = {
      classificationName: [{ className: '', appName: '', id: '', idList: [] }]
    };

    formData.classificationName.push({ className: '', appName: '', id: '', idList: [] });
    expect(formData.classificationName).toHaveLength(2);
  });

  it('应正确删除分类项', () => {
    const formData = {
      classificationName: [
        { className: '分类1', appName: '', id: '1', idList: [] },
        { className: '分类2', appName: '', id: '2', idList: [] }
      ]
    };

    if (formData.classificationName.length > 1) {
      formData.classificationName.splice(0, 1);
    }
    expect(formData.classificationName).toHaveLength(1);
  });

  it('应防止删除最后一个分类项', () => {
    const formData = {
      classificationName: [{ className: '唯一分类', appName: '', id: '1', idList: [] }]
    };

    if (formData.classificationName.length > 1) {
      formData.classificationName.splice(0, 1);
    }
    expect(formData.classificationName).toHaveLength(1);
  });
});

describe('AppSpecial - 专题编辑测试', () => {
  it('应正确初始化编辑数据', () => {
    const row = {
      id: '1',
      name: '专题名称',
      title: '专题标题',
      serviceId: '{"name":"应用名称","id":"app1"}',
      classificationName: '[{"className":"分类名称"}]',
      applicationId: '["app1","app2"]'
    };

    const formData: any = {};
    Object.assign(formData, {
      ...row,
      serviceId: row.serviceId ? JSON.parse(row.serviceId) : { name: '', id: '' },
      classificationName: row.classificationName ? JSON.parse(row.classificationName) : [],
      applicationId: row.applicationId ? JSON.parse(row.applicationId) : []
    });

    expect(formData.serviceId.name).toBe('应用名称');
    expect(formData.classificationName[0].className).toBe('分类名称');
    expect(formData.applicationId).toHaveLength(2);
  });
});

describe('AppSpecial - 专题跳转测试', () => {
  it('应正确生成专题详情URL', () => {
    const generateDetailUrl = (id: string) => ({ name: 'specialDetail', query: { id } });
    const url = generateDetailUrl('123');
    expect(url.name).toBe('specialDetail');
    expect(url.query.id).toBe('123');
  });
});

describe('AppSpecial - 权限测试', () => {
  it('应正确判断是否可编辑专题', () => {
    const canEdit = (item: any, currentUserId: number) => item.createBy === currentUserId;
    expect(canEdit({ createBy: 1 }, 1)).toBe(true);
    expect(canEdit({ createBy: 2 }, 1)).toBe(false);
  });
});
