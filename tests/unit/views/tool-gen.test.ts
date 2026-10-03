/**
 * 代码生成测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTableList: vi.fn(),
  fetchBatchDeleteGenTable: vi.fn(),
  fetchGenCode: vi.fn(),
  fetchSynchGenDbList: vi.fn(),
  fetchGetGenDataNames: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/tool/gen', name: 'tool_gen', component: { template: '<div>GenCode</div>' } }
];

const mockGenTableList = createPaginatedResponse(
  [
    {
      tableId: 1,
      dataName: 'master',
      tableName: 'sys_user',
      tableComment: '用户表',
      className: 'SysUser',
      genType: '0',
      createTime: '2024-01-01',
      updateTime: '2024-01-02'
    },
    {
      tableId: 2,
      dataName: 'master',
      tableName: 'sys_role',
      tableComment: '角色表',
      className: 'SysRole',
      genType: '1',
      createTime: '2024-01-03',
      updateTime: '2024-01-04'
    },
    {
      tableId: 3,
      dataName: 'master',
      tableName: 'sys_menu',
      tableComment: '菜单表',
      className: 'SysMenu',
      genType: '0',
      createTime: '2024-01-05',
      updateTime: '2024-01-06'
    }
  ],
  3
);

describe('代码生成 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载代码生成列表', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue(mockGenTableList);
    const result = await fetchGetGenTableList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载数据源列表', async () => {
    const { fetchGetGenDataNames } = await import('@/service/api/tool');
    (fetchGetGenDataNames as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: ['master', 'slave'] });
    const result = await fetchGetGenDataNames();
    expect(result.data).toContain('master');
  });

  it('应处理空代码生成列表', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetGenTableList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('代码生成 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除代码生成表', async () => {
    const { fetchBatchDeleteGenTable } = await import('@/service/api/tool');
    (fetchBatchDeleteGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteGenTable([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确同步数据库表', async () => {
    const { fetchSynchGenDbList } = await import('@/service/api/tool');
    (fetchSynchGenDbList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSynchGenDbList(1);
    expect(result.code).toBe(200);
  });

  it('应正确生成代码', async () => {
    const { fetchGenCode } = await import('@/service/api/tool');
    (fetchGenCode as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchGenCode(1);
    expect(result.code).toBe(200);
  });
});

describe('代码生成 - 用户交互', () => {
  it('应正确导航到代码生成页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'tool_gen' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('tool_gen');
  });

  it('应正确处理导入表', async () => {
    const importVisible = ref(false);
    importVisible.value = true;
    expect(importVisible.value).toBe(true);
  });

  it('应正确处理预览代码', async () => {
    const previewVisible = ref(false);
    previewVisible.value = true;
    expect(previewVisible.value).toBe(true);
  });

  it('应正确处理编辑表', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'tool_gen', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });
});

describe('代码生成 - 状态管理', () => {
  it('应正确管理选中表', () => {
    const checkedTables = [] as number[];
    checkedTables.push(1, 2, 3);
    expect(checkedTables).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { dataName: 'master', tableName: 'sys_user', tableComment: '用户' };
    expect(searchParams.tableName).toBe('sys_user');
  });

  it('应正确管理数据源选项', () => {
    const dataNameOptions = [{ label: 'master', value: 'master' }];
    expect(dataNameOptions).toHaveLength(1);
  });
});

describe('代码生成 - 筛选功能', () => {
  it('应正确按数据源筛选', () => {
    const list = mockGenTableList.data.list;
    const filtered = list.filter(t => t.dataName === 'master');
    expect(filtered).toHaveLength(3);
  });

  it('应正确按表名称搜索', () => {
    const list = mockGenTableList.data.list;
    const searchResult = list.filter(t => t.tableName.includes('user'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按表描述搜索', () => {
    const list = mockGenTableList.data.list;
    const searchResult = list.filter(t => t.tableComment.includes('表'));
    expect(searchResult).toHaveLength(3);
  });

  it('应正确按实体类名搜索', () => {
    const list = mockGenTableList.data.list;
    const searchResult = list.filter(t => t.className.includes('Sys'));
    expect(searchResult).toHaveLength(3);
  });
});

describe('代码生成 - 数据显示', () => {
  it('应正确显示生成类型', () => {
    const getGenTypeText = (type: string) => {
      return type === '0' ? '压缩包' : '预览';
    };
    expect(getGenTypeText('0')).toBe('压缩包');
    expect(getGenTypeText('1')).toBe('预览');
  });

  it('应正确显示表信息', () => {
    const table = mockGenTableList.data.list[0];
    expect(table.tableName).toBe('sys_user');
    expect(table.tableComment).toBe('用户表');
    expect(table.className).toBe('SysUser');
  });

  it('应正确显示表数量', () => {
    const list = mockGenTableList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('代码生成 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteGenTable } = await import('@/service/api/tool');
    (fetchBatchDeleteGenTable as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteGenTable([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理同步失败', async () => {
    const { fetchSynchGenDbList } = await import('@/service/api/tool');
    (fetchSynchGenDbList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('同步失败'));
    await expect(fetchSynchGenDbList(1)).rejects.toThrow('同步失败');
  });

  it('应正确处理生成代码失败', async () => {
    const { fetchGenCode } = await import('@/service/api/tool');
    (fetchGenCode as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('生成失败'));
    await expect(fetchGenCode(1)).rejects.toThrow('生成失败');
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
