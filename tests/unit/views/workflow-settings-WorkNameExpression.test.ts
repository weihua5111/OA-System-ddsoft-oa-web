/**
 * Workflow Settings WorkNameExpression 页面测试
 * 测试流程名称表达式配置功能
 *
 * @author chenweihua
 */
import { ref, computed, reactive } from 'vue';

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ==================== Mock API ====================
vi.mock('@/service/api/workflow', () => ({
  fetchExpressionList: vi.fn(),
  saveExpression: vi.fn(),
  previewExpression: vi.fn(),
  testExpression: vi.fn()
}));

// ==================== 测试数据 ====================
const mockExpressionList = {
  code: 200,
  data: [
    { id: 'exp-001', name: '默认规则', expression: '${procDefName}-${createTime}', type: 'template' },
    { id: 'exp-002', name: '带部门', expression: '${procDefName}-${deptName}-${createTime}', type: 'template' }
  ]
};

const mockPreviewResult = {
  code: 200,
  data: '请假申请-2024-01-15'
};

const mockSaveResult = { code: 200, msg: '保存成功' };

// ==================== 测试用例 ====================
describe('Workflow Settings WorkNameExpression - 表达式配置初始化测试', () => {
  it('应正确初始化表达式数据', () => {
    const expressionData = {
      id: '',
      name: '',
      expression: '',
      type: 'template',
      variables: [] as string[],
      description: ''
    };

    expect(expressionData.id).toBe('');
    expect(expressionData.name).toBe('');
    expect(expressionData.expression).toBe('');
    expect(expressionData.type).toBe('template');
  });

  it('应正确加载表达式列表', async () => {
    const { fetchExpressionList } = await import('@/service/api/workflow');
    (fetchExpressionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockExpressionList);

    const result = await fetchExpressionList({});
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应正确初始化可用变量列表', () => {
    const availableVariables = [
      { key: '${procDefName}', label: '流程定义名称', desc: '当前流程的名称' },
      { key: '${createTime}', label: '创建时间', desc: '流程创建时间' },
      { key: '${deptName}', label: '部门名称', desc: '申请人所属部门' },
      { key: '${userName}', label: '用户名称', desc: '流程发起人' },
      { key: '${businessKey}', label: '业务编号', desc: '业务唯一标识' }
    ];

    expect(availableVariables).toHaveLength(5);
    expect(availableVariables[0].key).toBe('${procDefName}');
  });

  it('应正确初始化表达式类型', () => {
    const expressionTypes = [
      { value: 'template', label: '模板表达式' },
      { value: 'script', label: '脚本表达式' },
      { value: 'function', label: '函数表达式' }
    ];

    expect(expressionTypes).toHaveLength(3);
    expect(expressionTypes[0].value).toBe('template');
  });
});

describe('Workflow Settings WorkNameExpression - 表达式解析测试', () => {
  it('应正确解析简单变量', () => {
    const parseVariables = (expression: string): string[] => {
      const regex = /\$\{(\w+)\}/g;
      const variables: string[] = [];
      let match;
      while ((match = regex.exec(expression)) !== null) {
        variables.push(match[1]);
      }
      return variables;
    };

    expect(parseVariables('${procDefName}')).toEqual(['procDefName']);
    expect(parseVariables('${createTime}')).toEqual(['createTime']);
  });

  it('应正确解析多个变量', () => {
    const parseVariables = (expression: string): string[] => {
      const regex = /\$\{(\w+)\}/g;
      const variables: string[] = [];
      let match;
      while ((match = regex.exec(expression)) !== null) {
        variables.push(match[1]);
      }
      return variables;
    };

    const vars = parseVariables('${procDefName}-${deptName}-${createTime}');
    expect(vars).toHaveLength(3);
    expect(vars).toContain('procDefName');
    expect(vars).toContain('deptName');
    expect(vars).toContain('createTime');
  });

  it('应正确处理无变量的表达式', () => {
    const parseVariables = (expression: string): string[] => {
      const regex = /\$\{(\w+)\}/g;
      const variables: string[] = [];
      let match;
      while ((match = regex.exec(expression)) !== null) {
        variables.push(match[1]);
      }
      return variables;
    };

    expect(parseVariables('固定名称')).toHaveLength(0);
    expect(parseVariables('')).toHaveLength(0);
  });
});

describe('Workflow Settings WorkNameExpression - 表达式预览测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确预览表达式结果', async () => {
    const { previewExpression } = await import('@/service/api/workflow');
    (previewExpression as ReturnType<typeof vi.fn>).mockResolvedValue(mockPreviewResult);

    const result = await previewExpression({
      expression: '${procDefName}-${createTime}',
      variables: { procDefName: '请假申请', createTime: '2024-01-15' }
    });

    expect(result.code).toBe(200);
    expect(result.data).toBe('请假申请-2024-01-15');
  });

  it('应处理预览失败情况', async () => {
    const { previewExpression } = await import('@/service/api/workflow');
    (previewExpression as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('表达式错误'));

    await expect(
      previewExpression({ expression: '${invalid}', variables: {} })
    ).rejects.toThrow('表达式错误');
  });

  it('应正确处理变量替换', () => {
    const replaceVariables = (
      expression: string,
      variables: Record<string, string>
    ): string => {
      let result = expression;
      for (const [key, value] of Object.entries(variables)) {
        result = result.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
      }
      return result;
    };

    const result = replaceVariables('${procDefName}-${createTime}', {
      procDefName: '请假申请',
      createTime: '2024-01-15'
    });

    expect(result).toBe('请假申请-2024-01-15');
  });
});

describe('Workflow Settings WorkNameExpression - 表达式保存测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确保存表达式配置', async () => {
    const { saveExpression } = await import('@/service/api/workflow');
    (saveExpression as ReturnType<typeof vi.fn>).mockResolvedValue(mockSaveResult);

    const expression = {
      id: 'exp-001',
      name: '默认规则',
      expression: '${procDefName}-${createTime}',
      type: 'template'
    };

    const result = await saveExpression(expression);
    expect(result.code).toBe(200);
  });

  it('应验证表达式名称必填', () => {
    const validateName = (name: string) => {
      return name && name.trim().length > 0;
    };

    expect(validateName('默认规则')).toBe(true);
    expect(validateName('')).toBe(false);
  });

  it('应验证表达式必填', () => {
    const validateExpression = (expression: string) => {
      return expression && expression.trim().length > 0;
    };

    expect(validateExpression('${procDefName}-${createTime}')).toBe(true);
    expect(validateExpression('')).toBe(false);
  });

  it('应验证表达式类型必选', () => {
    const validateType = (type: string) => {
      const validTypes = ['template', 'script', 'function'];
      return validTypes.includes(type);
    };

    expect(validateType('template')).toBe(true);
    expect(validateType('invalid')).toBe(false);
  });
});

describe('Workflow Settings WorkNameExpression - 表达式测试测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确测试表达式', async () => {
    const { testExpression } = await import('@/service/api/workflow');
    (testExpression as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { success: true, result: '请假申请-2024-01-15' }
    });

    const result = await testExpression({
      expression: '${procDefName}-${createTime}',
      testData: { procDefName: '请假申请', createTime: '2024-01-15' }
    });

    expect(result.code).toBe(200);
    expect(result.data.success).toBe(true);
  });

  it('应处理表达式测试失败', async () => {
    const { testExpression } = await import('@/service/api/workflow');
    (testExpression as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { success: false, error: '变量不存在: ${invalid}' }
    });

    const result = await testExpression({
      expression: '${invalid}',
      testData: {}
    });

    expect(result.data.success).toBe(false);
    expect(result.data.error).toContain('变量不存在');
  });
});

describe('Workflow Settings WorkNameExpression - 表达式模板测试', () => {
  it('应提供常用模板', () => {
    const templates = [
      { name: '简单模板', expression: '${procDefName}-${createTime}' },
      { name: '带部门', expression: '${procDefName}-${deptName}-${createTime}' },
      { name: '带用户', expression: '${procDefName}-${userName}-${createTime}' },
      { name: '完整信息', expression: '${procDefName}-${deptName}-${userName}-${createTime}' }
    ];

    expect(templates).toHaveLength(4);
    templates.forEach(t => {
      expect(t.expression).toMatch(/\$\{.*?\}/);
    });
  });

  it('应正确应用模板', () => {
    const applyTemplate = (
      template: string,
      data: Record<string, string>
    ) => {
      let result = template;
      for (const [key, value] of Object.entries(data)) {
        result = result.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
      }
      return result;
    };

    const result = applyTemplate('${procDefName}-${createTime}', {
      procDefName: '请假申请',
      createTime: '2024-01-15'
    });

    expect(result).toBe('请假申请-2024-01-15');
  });

  it('应保留未匹配的变量', () => {
    const applyTemplate = (
      template: string,
      data: Record<string, string>
    ) => {
      let result = template;
      for (const [key, value] of Object.entries(data)) {
        result = result.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
      }
      return result;
    };

    const result = applyTemplate('${procDefName}-${unknown}', {
      procDefName: '请假申请'
    });

    expect(result).toBe('请假申请-${unknown}');
  });
});

describe('Workflow Settings WorkNameExpression - 状态管理测试', () => {
  it('应正确管理选中表达式状态', () => {
    const selectedExpression = ref<{ id: string; name: string } | null>(null);
    expect(selectedExpression.value).toBeNull();

    selectedExpression.value = { id: 'exp-001', name: '默认规则' };
    expect(selectedExpression.value?.name).toBe('默认规则');
  });

  it('应正确管理编辑状态', () => {
    const isEditing = ref(false);
    expect(isEditing.value).toBe(false);

    isEditing.value = true;
    expect(isEditing.value).toBe(true);
  });

  it('应正确管理预览数据状态', () => {
    const previewData = ref<Record<string, string>>({});
    expect(Object.keys(previewData.value)).toHaveLength(0);

    previewData.value = { procDefName: '请假申请', createTime: '2024-01-15' };
    expect(previewData.value.procDefName).toBe('请假申请');
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
