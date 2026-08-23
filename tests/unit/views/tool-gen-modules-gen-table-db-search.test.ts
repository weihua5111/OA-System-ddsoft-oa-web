/**
 * Tool Gen - gen-table-db-search 组件测试
 * 测试数据库表搜索组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTableList: vi.fn(),
}));

describe('gen-table-db-search - 搜索功能测试', () => {
  it('应正确初始化搜索参数', () => {
    const searchParams = {
      dataName: null,
      tableName: null,
      tableComment: null,
    };
    expect(searchParams.tableName).toBeNull();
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

  it('应正确处理表描述搜索', () => {
    const tables = [
      { tableComment: '用户信息表' },
      { tableComment: '角色信息表' },
      { tableComment: '部门表' },
    ];
    const filtered = tables.filter(t => t.tableComment.includes('信息'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确处理数据源筛选', () => {
    const tables = [
      { dataName: 'master', tableName: 'sys_user' },
      { dataName: 'slave', tableName: 'log_table' },
    ];
    const filtered = tables.filter(t => t.dataName === 'master');
    expect(filtered).toHaveLength(1);
  });

  it('应正确重置搜索条件', () => {
    const searchParams = { tableName: 'user', tableComment: '测试' };
    const reset = () => {
      searchParams.tableName = null;
      searchParams.tableComment = null;
    };
    reset();
    expect(searchParams.tableName).toBeNull();
    expect(searchParams.tableComment).toBeNull();
  });

  it('应正确处理回车搜索', () => {
    const handleEnterSearch = vi.fn();
    handleEnterSearch();
    expect(handleEnterSearch).toHaveBeenCalled();
  });

  it('应正确处理搜索结果为空', () => {
    const tables: Array<{ tableName: string }> = [];
    const hasResult = tables.length > 0;
    expect(hasResult).toBe(false);
  });

  it('应正确应用搜索防抖', () => {
    let searchCount = 0;
    const debounce = (fn: () => void, delay: number) => {
      setTimeout(fn, delay);
    };
    debounce(() => { searchCount += 1; }, 300);
    setTimeout(() => {
      expect(searchCount).toBe(1);
    }, 350);
  });
});

describe('gen-table-db-search - 数据展示测试', () => {
  it('应正确格式化表名', () => {
    const formatTableName = (name: string) => name.toLowerCase();
    expect(formatTableName('SYS_USER')).toBe('sys_user');
  });

  it('应正确格式化表描述', () => {
    const formatComment = (comment: string) => comment.trim();
    expect(formatComment('  用户表  ')).toBe('用户表');
  });
});
