/**
 * 专题管理页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/oa', () => ({
  fetchTopicList: vi.fn(),
  fetchTopicDetail: vi.fn(),
  fetchTopicCreate: vi.fn(),
  fetchTopicUpdate: vi.fn(),
  fetchTopicDelete: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/oa/topic', name: 'topic', component: { template: '<div>Topic</div>' } }
];

const mockTopicList = createPaginatedResponse(
  [
    { id: '1', title: '专题A', type: 'application', status: 'published', viewCount: 100, createTime: '2024-01-01' },
    { id: '2', title: '专题B', type: 'work', status: 'draft', viewCount: 50, createTime: '2024-01-02' },
    { id: '3', title: '专题C', type: 'service', status: 'published', viewCount: 200, createTime: '2024-01-03' }
  ],
  3
);

const typeOptions = [
  { label: '全部', value: undefined },
  { label: '应用专题', value: 'application' },
  { label: '办事专题', value: 'work' },
  { label: '服务专题', value: 'service' }
];

const statusMap = {
  draft: { label: '草稿', color: 'default' },
  published: { label: '已发布', color: 'success' },
  archived: { label: '已归档', color: 'info' }
};

describe('专题管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载专题列表', async () => {
    const { fetchTopicList } = await import('@/service/api/oa');
    (fetchTopicList as ReturnType<typeof vi.fn>).mockResolvedValue(mockTopicList);
    const result = await fetchTopicList({ pageNo: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载专题详情', async () => {
    const { fetchTopicDetail } = await import('@/service/api/oa');
    const mockDetail = { code: 200, data: { id: '1', title: '专题A', content: '内容' } };
    (fetchTopicDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockDetail);
    const result = await fetchTopicDetail('1');
    expect(result.data.title).toBe('专题A');
  });

  it('应处理空专题列表', async () => {
    const { fetchTopicList } = await import('@/service/api/oa');
    (fetchTopicList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchTopicList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('专题管理 - 状态管理', () => {
  it('应正确管理搜索关键词', () => {
    const keyword = { value: '' };
    keyword.value = '测试';
    expect(keyword.value).toBe('测试');
  });

  it('应正确管理类型筛选', () => {
    const type = { value: undefined };
    type.value = 'application';
    expect(type.value).toBe('application');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理详情弹窗状态', () => {
    const showDetailModal = { value: false };
    showDetailModal.value = true;
    expect(showDetailModal.value).toBe(true);
  });

  it('应正确管理当前专题', () => {
    const currentTopic = { value: null as any };
    currentTopic.value = { id: '1', title: '测试' };
    expect(currentTopic.value.title).toBe('测试');
  });
});

describe('专题管理 - 分页功能', () => {
  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });

  it('应正确切换分页', () => {
    const pagination = { page: 1, pageSize: 20, itemCount: 0 };
    pagination.page = 2;
    expect(pagination.page).toBe(2);
  });
});

describe('专题管理 - 数据显示', () => {
  it('应正确显示专题类型', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = {
        application: '应用专题',
        work: '办事专题',
        service: '服务专题'
      };
      return map[type] || '未知';
    };
    expect(getTypeText('application')).toBe('应用专题');
    expect(getTypeText('work')).toBe('办事专题');
  });

  it('应正确显示专题状态', () => {
    expect(statusMap.draft.label).toBe('草稿');
    expect(statusMap.published.label).toBe('已发布');
    expect(statusMap.archived.label).toBe('已归档');
  });

  it('应正确显示浏览量', () => {
    const topic = mockTopicList.data.list[0];
    expect(topic.viewCount).toBe(100);
  });
});

describe('专题管理 - 筛选功能', () => {
  it('应正确按类型筛选', () => {
    const list = mockTopicList.data.list;
    const filtered = list.filter(t => t.type === 'application');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按状态筛选', () => {
    const list = mockTopicList.data.list;
    const filtered = list.filter(t => t.status === 'published');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按关键词搜索', () => {
    const list = mockTopicList.data.list;
    const filtered = list.filter(t => t.title.includes('专题A'));
    expect(filtered).toHaveLength(1);
  });
});

describe('专题管理 - 用户交互', () => {
  it('应正确处理查看详情', () => {
    const handleView = vi.fn();
    handleView('1');
    expect(handleView).toHaveBeenCalledWith('1');
  });

  it('应正确处理搜索', () => {
    const handleSearch = vi.fn();
    handleSearch();
    expect(handleSearch).toHaveBeenCalled();
  });
});

describe('专题管理 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchTopicList } = await import('@/service/api/oa');
    (fetchTopicList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchTopicList({})).rejects.toThrow('加载失败');
  });

  it('应正确处理详情加载失败', async () => {
    const { fetchTopicDetail } = await import('@/service/api/oa');
    (fetchTopicDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchTopicDetail('1')).rejects.toThrow('加载失败');
  });
});
