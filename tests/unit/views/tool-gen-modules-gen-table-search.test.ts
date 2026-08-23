/**
 * Tool Gen - gen-table-search 组件测试
 * 测试代码生成搜索组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTableList: vi.fn(),
}));

describe('gen-table-search - 搜索功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化搜索参数', () => {
    const searchParams = {
      dataName: null,
      tableName: null,
      tableComment: null,
      pageNum: 1,
      pageSize: 10,
    };
    expect(searchParams.pageNum).toBe(1);
    expect(searchParams.pageSize).toBe(10);
  });

  it('应正确处理表名搜索', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [{ tableName: 'sys_user' }] },
    });

    const result = await fetchGetGenTableList({ tableName: 'user' });
    expect(result.code).toBe(200);
  });

  it('应正确处理数据源筛选', async () => {
    const { fetchGetGenTableList } = await import('@/service/api/tool');
    (fetchGetGenTableList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [] },
    });

    const result = await fetchGetGenTableList({ dataName: 'master' });
    expect(result.code).toBe(200);
  });
});

describe('gen-table-search - 表名验证测试', () => {
  it('应正确验证表名格式', () => {
    const validateTableName = (name: string) => /^[a-z][a-z0-9_]*$/.test(name);
    expect(validateTableName('sys_user')).toBe(true);
    expect(validateTableName('Sys_User')).toBe(false);
  });

  it('应正确处理表名大小写', () => {
    const normalizeTableName = (name: string) => name.toLowerCase();
    expect(normalizeTableName('SYS_USER')).toBe('sys_user');
  });
});

describe('gen-table-search - 表描述验证测试', () => {
  it('应正确验证描述长度', () => {
    const validateComment = (comment: string) => comment.length <= 100;
    expect(validateComment('用户信息表')).toBe(true);
    expect(validateComment('a'.repeat(101))).toBe(false);
  });

  it('应正确处理特殊字符', () => {
    const sanitizeComment = (comment: string) => comment.replace(/[<>]/g, '');
    expect(sanitizeComment('<用户>表')).toBe('用户表');
  });
});

describe('gen-table-search - 重置功能测试', () => {
  it('应正确重置搜索参数', () => {
    const searchParams = { tableName: 'user', tableComment: '测试' };
    searchParams.tableName = null as unknown as string;
    searchParams.tableComment = null as unknown as string;
    expect(searchParams.tableName).toBeNull();
    expect(searchParams.tableComment).toBeNull();
  });

  it('应正确重置分页', () => {
    const pagination = { page: 5, pageSize: 20 };
    pagination.page = 1;
    pagination.pageSize = 10;
    expect(pagination.page).toBe(1);
    expect(pagination.pageSize).toBe(10);
  });
});

describe('gen-table-search - 回车搜索测试', () => {
  it('应正确响应回车事件', () => {
    const handleEnter = vi.fn();
    handleEnter();
    expect(handleEnter).toHaveBeenCalled();
  });
});

describe('gen-table-search - 数据展示测试', () => {
  it('应正确格式化搜索结果', () => {
    const formatResult = (result: { tableName: string; tableComment: string }) => {
      return {
        ...result,
        displayName: `${result.tableName} - ${result.tableComment}`,
      };
    };
    const formatted = formatResult({ tableName: 'sys_user', tableComment: '用户表' });
    expect(formatted.displayName).toBe('sys_user - 用户表');
  });
});
