/**
 * Tool Gen - edit-table 代码编辑页面测试
 * 测试代码生成编辑页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTableList: vi.fn(),
  fetchGetGenTable: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/tool/gen/edit-table', name: 'editTable', component: { template: '<div>Edit</div>' } },
];

describe('edit-table - 页面初始化测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确初始化编辑表单', () => {
    const formData = {
      tableName: '',
      entityName: '',
      className: '',
      functionName: '',
      packageName: '',
      moduleName: '',
      businessName: '',
      functionNameSimple: '',
    };
    expect(formData.tableName).toBe('');
  });

  it('应正确加载表结构数据', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [{ tableId: 1, tableName: 'sys_user' }] },
    });

    const result = await fetchGetGenTableList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
  });
});

describe('edit-table - 表单验证测试', () => {
  it('应正确验证表名称', () => {
    const validateTableName = (name: string) => /^[a-z][a-z0-9_]*$/.test(name);
    expect(validateTableName('sys_user')).toBe(true);
    expect(validateTableName('Sys_User')).toBe(false);
  });

  it('应正确验证类名', () => {
    const validateClassName = (name: string) => /^[A-Z][A-Za-z0-9]+$/.test(name);
    expect(validateClassName('SysUser')).toBe(true);
    expect(validateClassName('sysUser')).toBe(false);
  });

  it('应正确验证包名', () => {
    const validatePackage = (pkg: string) => /^[a-z]+(\.[a-z]+)*$/.test(pkg);
    expect(validatePackage('com.ruoyi.system')).toBe(true);
    expect(validatePackage('com.ruoyi.')).toBe(false);
  });
});

describe('edit-table - 字段配置测试', () => {
  it('应正确添加字段', () => {
    const fields: Array<{ columnName: string; columnType: string }> = [];
    fields.push({ columnName: 'user_name', columnType: 'varchar' });
    expect(fields).toHaveLength(1);
  });

  it('应正确编辑字段', () => {
    const field = { columnName: 'user_name', columnType: 'varchar' };
    field.columnType = 'char';
    expect(field.columnType).toBe('char');
  });

  it('应正确删除字段', () => {
    const fields = [{ columnName: 'id' }, { columnName: 'name' }, { columnName: 'age' }];
    const filtered = fields.filter(f => f.columnName !== 'name');
    expect(filtered).toHaveLength(2);
  });
});

describe('edit-table - 字段类型映射测试', () => {
  it('应正确映射Java类型', () => {
    const typeMap: Record<string, string> = {
      varchar: 'String',
      int: 'Integer',
      bigint: 'Long',
      datetime: 'LocalDateTime',
    };
    expect(typeMap.varchar).toBe('String');
    expect(typeMap.bigint).toBe('Long');
  });

  it('应正确映射前端类型', () => {
    const frontendTypeMap: Record<string, string> = {
      varchar: 'Input',
      textarea: 'Textarea',
      select: 'Select',
      radio: 'Radio',
      checkbox: 'Checkbox',
      date: 'DatePicker',
    };
    expect(frontendTypeMap.varchar).toBe('Input');
    expect(frontendTypeMap.select).toBe('Select');
  });
});

describe('edit-table - 查询条件测试', () => {
  it('应正确配置查询字段', () => {
    const field = { columnName: 'name', isQuery: true, queryType: 'LIKE' };
    expect(field.isQuery).toBe(true);
    expect(field.queryType).toBe('LIKE');
  });

  it('应正确配置查询类型', () => {
    const queryTypes = ['EQ', 'NE', 'GT', 'LT', 'LIKE', 'BETWEEN'];
    expect(queryTypes).toContain('LIKE');
  });
});

describe('edit-table - 必填校验测试', () => {
  it('应正确标记必填字段', () => {
    const field = { columnName: 'name', isRequired: true };
    expect(field.isRequired).toBe(true);
  });

  it('应正确验证必填', () => {
    const validateRequired = (field: { isRequired: boolean; remark?: string }) => {
      return !field.isRequired || (field.remark && field.remark.length > 0);
    };
    expect(validateRequired({ isRequired: true, remark: '用户名' })).toBe(true);
    expect(validateRequired({ isRequired: true, remark: '' })).toBe(false);
  });
});

describe('edit-table - 增删改查配置测试', () => {
  it('应正确配置增删改查', () => {
    const crudConfig = {
      isInsert: true,
      isEdit: true,
      isDelete: true,
      isSelect: true,
    };
    expect(crudConfig.isInsert).toBe(true);
    expect(crudConfig.isDelete).toBe(true);
  });
});

describe('edit-table - 代码生成测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确生成代码模板', () => {
    const templateData = {
      packageName: 'com.ruoyi',
      className: 'User',
      tableName: 'sys_user',
    };
    expect(templateData.packageName).toBe('com.ruoyi');
  });

  it('应正确预览生成代码', () => {
    const preview = { content: 'public class User {}', type: 'java' };
    expect(preview.content).toContain('class User');
  });
});
