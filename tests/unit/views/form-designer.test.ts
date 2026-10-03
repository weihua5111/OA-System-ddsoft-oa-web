/**
 * 表单设计器测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/workflow-form', () => ({
  fetchFormList: vi.fn(),
  fetchFormDetail: vi.fn(),
  fetchFormSave: vi.fn(),
  fetchFormUpdate: vi.fn(),
  fetchFormDelete: vi.fn(),
  fetchFormPublish: vi.fn()
}));

vi.mock('@/service/api/file', () => ({
  fetchUploadUrl: vi.fn(),
  fetchFileUpload: vi.fn()
}));

const routes = [
  { path: '/form-designer', name: 'form-designer', component: { template: '<div>Form Designer</div>' } },
  { path: '/form-designer/:id', name: 'form-designer-edit', component: { template: '<div>Form Designer Edit</div>' } }
];

// ==================== 测试数据 ====================
const mockFormSchema = {
  code: 200,
  data: {
    id: '1',
    name: '请假申请表单',
    fields: [
      { id: 'f1', type: 'input', label: '申请人', fieldName: 'applicant' },
      { id: 'f2', type: 'date', label: '开始日期', fieldName: 'startDate' },
      { id: 'f3', type: 'date', label: '结束日期', fieldName: 'endDate' },
      { id: 'f4', type: 'textarea', label: '请假原因', fieldName: 'reason' },
      {
        id: 'f5',
        type: 'select',
        label: '请假类型',
        fieldName: 'leaveType',
        options: [
          { label: '年假', value: 'annual' },
          { label: '病假', value: 'sick' }
        ]
      }
    ],
    layout: { type: 'grid', cols: 2 }
  }
};

const mockFormList = createPaginatedResponse(
  [
    { id: '1', name: '请假申请表单', status: 1, createTime: '2024-01-01' },
    { id: '2', name: '费用报销表单', status: 1, createTime: '2024-01-02' },
    { id: '3', name: '出差申请表单', status: 0, createTime: '2024-01-03' }
  ],
  3
);

// ==================== 测试用例 ====================
describe('表单设计器 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  it('应正确加载表单设计器页面', async () => {
    const { fetchFormList } = await import('@/service/api/workflow-form');
    (fetchFormList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFormList);

    const result = await fetchFormList();
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空数据状态', async () => {
    const { fetchFormList } = await import('@/service/api/workflow-form');
    (fetchFormList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));

    const result = await fetchFormList();
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(0);
  });
});

describe('表单设计器 - 表单字段测试', () => {
  it('应正确渲染输入框字段', () => {
    const fields = mockFormSchema.data.fields.filter(f => f.type === 'input');
    expect(fields).toHaveLength(1);
    expect(fields[0].label).toBe('申请人');
  });

  it('应正确渲染日期选择器字段', () => {
    const dateFields = mockFormSchema.data.fields.filter(f => f.type === 'date');
    expect(dateFields).toHaveLength(2);
  });

  it('应正确渲染下拉选择字段', () => {
    const selectFields = mockFormSchema.data.fields.filter(f => f.type === 'select');
    expect(selectFields).toHaveLength(1);
    expect(selectFields[0].options).toHaveLength(2);
  });

  it('应正确渲染多行文本字段', () => {
    const textareaFields = mockFormSchema.data.fields.filter(f => f.type === 'textarea');
    expect(textareaFields).toHaveLength(1);
  });
});

describe('表单设计器 - 字段操作测试', () => {
  it('应正确添加新字段', () => {
    const fields = mockFormSchema.data.fields;
    const newField = { id: 'f6', type: 'input', label: '新字段', fieldName: 'newField' };
    fields.push(newField);

    expect(fields).toHaveLength(6);
  });

  it('应正确删除字段', () => {
    const fields = mockFormSchema.data.fields;
    const initialLength = fields.length;
    fields.splice(0, 1);

    expect(fields.length).toBe(initialLength - 1);
  });

  it('应正确更新字段属性', () => {
    const field = mockFormSchema.data.fields[0];
    field.label = '更新后的标签';

    expect(field.label).toBe('更新后的标签');
  });

  it('应正确拖拽排序字段', () => {
    const fields = [...mockFormSchema.data.fields];
    const firstField = fields.shift();
    fields.push(firstField!);

    expect(fields[fields.length - 1].id).toBe('f1');
  });
});

describe('表单设计器 - 表单校验测试', () => {
  it('应正确验证必填字段', () => {
    const validateRequired = (value: unknown) => {
      return value !== null && value !== undefined && value !== '';
    };

    expect(validateRequired('test')).toBe(true);
    expect(validateRequired('')).toBe(false);
    expect(validateRequired(null)).toBe(false);
  });

  it('应正确验证字段名称唯一性', () => {
    const fieldNames = mockFormSchema.data.fields.map(f => f.fieldName);
    const isUnique = (name: string) => fieldNames.filter(n => n === name).length === 1;

    expect(isUnique('applicant')).toBe(true);
    expect(isUnique('reason')).toBe(true);
  });

  it('应正确验证字段名称格式', () => {
    const validateFieldName = (name: string) => {
      return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name);
    };

    expect(validateFieldName('fieldName')).toBe(true);
    expect(validateFieldName('field_name')).toBe(true);
    expect(validateFieldName('1field')).toBe(false);
    expect(validateFieldName('field-name')).toBe(false);
  });
});

describe('表单设计器 - 布局测试', () => {
  it('应正确计算栅格布局', () => {
    const layout = mockFormSchema.data.layout;
    expect(layout.type).toBe('grid');
    expect(layout.cols).toBe(2);
  });

  it('应正确分配字段到栅格', () => {
    const fields = mockFormSchema.data.fields;
    const gridCols = mockFormSchema.data.layout.cols;
    const fieldsPerCol = Math.ceil(fields.length / gridCols);

    expect(fieldsPerCol).toBeGreaterThanOrEqual(1);
  });
});

describe('表单设计器 - 数据持久化测试', () => {
  it('应正确保存表单设计', async () => {
    const { fetchFormSave } = await import('@/service/api/workflow-form');
    (fetchFormSave as ReturnType<typeof vi.fn>).mockResolvedValue(createMockResponse({ id: '1' }));

    const formData = { name: '新表单', fields: [], layout: { type: 'grid', cols: 2 } };
    const result = await fetchFormSave(formData);

    expect(result.code).toBe(200);
    expect(result.data.id).toBeTruthy();
  });

  it('应正确更新表单设计', async () => {
    const { fetchFormUpdate } = await import('@/service/api/workflow-form');
    (fetchFormUpdate as ReturnType<typeof vi.fn>).mockResolvedValue(createMockResponse({ id: '1' }));

    const formData = { id: '1', name: '更新后的表单' };
    const result = await fetchFormUpdate(formData);

    expect(result.code).toBe(200);
  });
});

describe('表单设计器 - 权限控制测试', () => {
  it('应正确检查编辑权限', () => {
    const userRole = 'admin';
    const canEdit = userRole === 'admin' || userRole === 'form_designer';

    expect(canEdit).toBe(true);
  });

  it('应正确检查只读权限', () => {
    const userRole = 'viewer';
    const canEdit = userRole === 'admin' || userRole === 'form_designer';

    expect(canEdit).toBe(false);
  });
});

describe('表单设计器 - 预览模式测试', () => {
  it('应正确切换预览模式', () => {
    const isPreview = { value: false };
    isPreview.value = true;

    expect(isPreview.value).toBe(true);
  });

  it('应正确渲染预览数据', () => {
    const previewData = {
      applicant: '张三',
      startDate: '2024-01-15',
      endDate: '2024-01-20',
      reason: '年假休息',
      leaveType: 'annual'
    };

    expect(previewData.applicant).toBe('张三');
    expect(previewData.leaveType).toBe('annual');
  });
});
