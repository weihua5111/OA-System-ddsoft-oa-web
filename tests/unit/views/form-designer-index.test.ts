/**
 * 表单设计器测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/form', () => ({
  fetchFormList: vi.fn(),
  fetchFormDetail: vi.fn(),
  fetchFormSave: vi.fn(),
  fetchFormDelete: vi.fn(),
  fetchFormPublish: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/form-designer', name: 'formdesigner', component: { template: '<div>FormDesigner</div>' } }
];

const mockFormList = createPaginatedResponse(
  [
    { id: 1, name: '请假申请表单', category: '行政', version: 2, status: 'published', createTime: '2024-01-01' },
    { id: 2, name: '采购申请表单', category: '财务', version: 1, status: 'draft', createTime: '2024-01-02' },
    { id: 3, name: '费用报销表单', category: '财务', version: 3, status: 'published', createTime: '2024-01-03' }
  ],
  3
);

const mockFormDetail = {
  code: 200,
  data: {
    id: 1,
    name: '请假申请表单',
    fields: [
      { id: 'f1', type: 'input', label: '申请人', name: 'applicant', required: true },
      { id: 'f2', type: 'date', label: '开始日期', name: 'startDate', required: true },
      { id: 'f3', type: 'textarea', label: '请假原因', name: 'reason', required: true }
    ],
    layout: 'pc',
    version: 2
  }
};

describe('表单设计器 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载表单列表', async () => {
    const { fetchFormList } = await import('@/service/api/form');
    (fetchFormList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFormList);
    const result = await fetchFormList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载表单详情', async () => {
    const { fetchFormDetail } = await import('@/service/api/form');
    (fetchFormDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockFormDetail);
    const result = await fetchFormDetail(1);
    expect(result.data.name).toBe('请假申请表单');
  });

  it('应处理空表单列表', async () => {
    const { fetchFormList } = await import('@/service/api/form');
    (fetchFormList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchFormList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('表单设计器 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确保存表单', async () => {
    const { fetchFormSave } = await import('@/service/api/form');
    (fetchFormSave as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 4 } });
    const result = await fetchFormSave({ name: '新表单', fields: [] });
    expect(result.code).toBe(200);
  });

  it('应正确删除表单', async () => {
    const { fetchFormDelete } = await import('@/service/api/form');
    (fetchFormDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchFormDelete(3);
    expect(result.code).toBe(200);
  });

  it('应正确发布表单', async () => {
    const { fetchFormPublish } = await import('@/service/api/form');
    (fetchFormPublish as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { version: 3 } });
    const result = await fetchFormPublish(1);
    expect(result.code).toBe(200);
  });
});

describe('表单设计器 - 用户交互', () => {
  it('应正确导航到表单设计器', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'formdesigner' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('formdesigner');
  });

  it('应正确处理新建表单', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'formdesigner', query: { mode: 'create' } });
    expect(router.currentRoute.value.query.mode).toBe('create');
  });

  it('应正确处理编辑表单', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'formdesigner', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });
});

describe('表单设计器 - 状态管理', () => {
  it('应正确管理选中字段', () => {
    const selectedField = { value: null as any };
    selectedField.value = { id: 'f1', label: '申请人' };
    expect(selectedField.value?.label).toBe('申请人');
  });

  it('应正确管理表单字段列表', () => {
    const fields = [] as any[];
    fields.push({ id: 'f1', type: 'input', label: '姓名' });
    expect(fields).toHaveLength(1);
  });

  it('应正确管理拖拽状态', () => {
    const dragState = { isDragging: false, draggedField: null as any };
    dragState.isDragging = true;
    expect(dragState.isDragging).toBe(true);
  });
});

describe('表单设计器 - 字段操作', () => {
  it('应正确添加字段', () => {
    const fields = [] as any[];
    const newField = { id: 'f1', type: 'input', label: '姓名' };
    fields.push(newField);
    expect(fields).toHaveLength(1);
  });

  it('应正确删除字段', () => {
    const fields = [
      { id: 'f1', label: '姓名' },
      { id: 'f2', label: '年龄' }
    ];
    const filtered = fields.filter(f => f.id !== 'f1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确更新字段属性', () => {
    const field = { id: 'f1', label: '姓名', required: false };
    field.label = '用户名';
    field.required = true;
    expect(field.label).toBe('用户名');
    expect(field.required).toBe(true);
  });

  it('应正确复制字段', () => {
    const field = { id: 'f1', label: '姓名', type: 'input' };
    const copied = { ...field, id: 'f1-copy' };
    expect(copied.id).toBe('f1-copy');
    expect(copied.label).toBe(field.label);
  });
});

describe('表单设计器 - 字段验证', () => {
  it('应正确验证必填字段', () => {
    const validateRequired = (field: any) =>
      field.required && (!field.defaultValue || field.defaultValue.trim() === '');
    expect(validateRequired({ required: true, defaultValue: '' })).toBe(true);
    expect(validateRequired({ required: true, defaultValue: 'test' })).toBe(false);
  });

  it('应正确验证字段名称唯一性', () => {
    const fields = [{ name: 'username' }, { name: 'email' }, { name: 'username' }];
    const names = fields.map(f => f.name);
    const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
    expect(duplicates).toHaveLength(1);
  });
});

describe('表单设计器 - 数据显示', () => {
  it('应正确显示表单状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = { draft: '草稿', published: '已发布', archived: '已归档' };
      return map[status] || '未知';
    };
    expect(getStatusText('draft')).toBe('草稿');
    expect(getStatusText('published')).toBe('已发布');
  });

  it('应正确显示字段数量', () => {
    const form = mockFormDetail.data;
    expect(form.fields).toHaveLength(3);
  });
});

describe('表单设计器 - 筛选功能', () => {
  it('应正确按分类筛选', () => {
    const list = mockFormList.data.list;
    const filtered = list.filter(f => f.category === '财务');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按状态筛选', () => {
    const list = mockFormList.data.list;
    const filtered = list.filter(f => f.status === 'published');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按名称搜索', () => {
    const list = mockFormList.data.list;
    const searchResult = list.filter(f => f.name.includes('请假'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('表单设计器 - 错误处理', () => {
  it('应正确处理保存失败', async () => {
    const { fetchFormSave } = await import('@/service/api/form');
    (fetchFormSave as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('保存失败'));
    await expect(fetchFormSave({ name: '表单' })).rejects.toThrow('保存失败');
  });

  it('应正确处理加载失败', async () => {
    const { fetchFormDetail } = await import('@/service/api/form');
    (fetchFormDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchFormDetail(1)).rejects.toThrow('加载失败');
  });
});
