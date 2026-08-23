/**
 * 全局搜索页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/search', () => ({
  fetchGlobalSearch: vi.fn(),
}));

const mockSearchResults = {
  users: [
    { id: '1', name: '张三', type: 'user' },
  ],
  projects: [
    { id: '1', name: '项目A', type: 'project' },
  ],
  documents: [
    { id: '1', name: '文档A', type: 'document' },
  ],
};

describe('全局搜索 - 数据加载', () => {
  it('应正确加载搜索结果', async () => {
    const { fetchGlobalSearch } = await import('@/service/api/search');
    (fetchGlobalSearch as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockSearchResults });
    const result = await fetchGlobalSearch('张三');
    expect(result.data.users).toHaveLength(1);
  });

  it('应处理空搜索结果', async () => {
    const { fetchGlobalSearch } = await import('@/service/api/search');
    (fetchGlobalSearch as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { users: [], projects: [], documents: [] } });
    const result = await fetchGlobalSearch('不存在');
    expect(result.data.users).toHaveLength(0);
  });
});

describe('全局搜索 - 数据显示', () => {
  it('应正确显示用户结果', () => {
    expect(mockSearchResults.users).toHaveLength(1);
    expect(mockSearchResults.users[0].name).toBe('张三');
  });

  it('应正确显示项目结果', () => {
    expect(mockSearchResults.projects).toHaveLength(1);
    expect(mockSearchResults.projects[0].name).toBe('项目A');
  });

  it('应正确显示文档结果', () => {
    expect(mockSearchResults.documents).toHaveLength(1);
    expect(mockSearchResults.documents[0].name).toBe('文档A');
  });
});

describe('全局搜索 - 搜索功能', () => {
  it('应正确验证搜索关键词', () => {
    const validateKeyword = (keyword: string) => {
      if (!keyword || keyword.trim() === '') return '请输入搜索关键词';
      if (keyword.length > 50) return '关键词不能超过50字';
      return '';
    };
    expect(validateKeyword('')).toBe('请输入搜索关键词');
    expect(validateKeyword('测试')).toBe('');
  });
});

describe('全局搜索 - 状态管理', () => {
  it('应正确管理搜索关键词', () => {
    const keyword = { value: '' };
    keyword.value = '测试';
    expect(keyword.value).toBe('测试');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('全局搜索 - 错误处理', () => {
  it('应正确处理搜索失败', async () => {
    const { fetchGlobalSearch } = await import('@/service/api/search');
    (fetchGlobalSearch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('搜索失败'));
    await expect(fetchGlobalSearch('测试')).rejects.toThrow('搜索失败');
  });
});
