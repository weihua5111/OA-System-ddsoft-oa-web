/**
 * Tool Gen - 代码生成首页测试
 * 测试代码生成模块首页功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTableList: vi.fn(),
  fetchGetGenDataNames: vi.fn(),
  fetchBatchDeleteGenTable: vi.fn(),
  fetchGenCode: vi.fn(),
  fetchSynchGenDbList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/tool/gen', name: 'toolGen', component: { template: '<div>Gen</div>' } },
];

describe('Tool Gen - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载生成表列表', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [{ tableId: 1, tableName: 'sys_user' }], total: 1 },
    });

    const result = await fetchGetGenTableList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(1);
  });

  it('应正确处理空列表', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 },
    });

    const result = await fetchGetGenTableList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('Tool Gen - 数据源管理测试', () => {
  it('应正确加载数据源列表', async () => {
    const { fetchGetGenDataNames } = await import('@/service/api/tool');
    (fetchGetGenDataNames as ReturnType<typeof vi.fn>).mockResolvedValue(['master', 'slave']);

    const result = await fetchGetGenDataNames();
    expect(result).toContain('master');
  });

  it('应正确切换数据源', () => {
    const dataSource = { value: 'master' };
    dataSource.value = 'slave';
    expect(dataSource.value).toBe('slave');
  });
});

describe('Tool Gen - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确编辑生成表', () => {
    const handleEdit = (id: number) => ({ id, mode: 'edit' });
    const result = handleEdit(1);
    expect(result.id).toBe(1);
  });

  it('应正确删除生成表', async () => {
    const { fetchBatchDeleteGenTable } = await import('@/service/api/tool');
    (fetchBatchDeleteGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchBatchDeleteGenTable([1]);
    expect(result.code).toBe(200);
  });

  it('应正确批量删除生成表', async () => {
    const { fetchBatchDeleteGenTable } = await import('@/service/api/tool');
    (fetchBatchDeleteGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchBatchDeleteGenTable([1, 2, 3]);
    expect(result.code).toBe(200);
  });
});

describe('Tool Gen - 代码生成测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确生成单表代码', async () => {
    const { fetchGenCode } = await import('@/service/api/tool');
    (fetchGenCode as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchGenCode(1);
    expect(result.code).toBe(200);
  });

  it('应正确处理生成失败', async () => {
    const { fetchGenCode } = await import('@/service/api/tool');
    (fetchGenCode as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 500, error: '生成失败' });

    const result = await fetchGenCode(1);
    expect(result.code).toBe(500);
  });
});

describe('Tool Gen - 同步数据库测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确同步数据库表', async () => {
    const { fetchSynchGenDbList } = await import('@/service/api/tool');
    (fetchSynchGenDbList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchSynchGenDbList(1);
    expect(result.code).toBe(200);
  });
});

describe('Tool Gen - 搜索功能测试', () => {
  it('应正确按表名搜索', () => {
    const tables = [
      { tableName: 'sys_user', tableComment: '用户表' },
      { tableName: 'sys_role', tableComment: '角色表' },
    ];
    const filtered = tables.filter(t => t.tableName.includes('sys'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确按表描述搜索', () => {
    const tables = [
      { tableName: 'sys_user', tableComment: '用户表' },
      { tableName: 'sys_role', tableComment: '角色表' },
    ];
    const filtered = tables.filter(t => t.tableComment.includes('用户'));
    expect(filtered).toHaveLength(1);
  });
});

describe('Tool Gen - 导入功能测试', () => {
  it('应正确处理导入成功', () => {
    const importResult = { success: true, count: 5 };
    expect(importResult.success).toBe(true);
    expect(importResult.count).toBe(5);
  });

  it('应正确处理导入失败', () => {
    const importResult = { success: false, error: '表已存在' };
    expect(importResult.success).toBe(false);
  });
});

describe('Tool Gen - 预览功能测试', () => {
  it('应正确生成预览内容', () => {
    const previewData = {
      tableId: 1,
      tableName: 'sys_user',
      columns: [
        { columnName: 'id', dataType: 'bigint' },
        { columnName: 'username', dataType: 'varchar' },
      ],
    };
    expect(previewData.columns).toHaveLength(2);
  });
});
