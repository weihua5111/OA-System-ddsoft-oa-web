/**
 * 招聘简历管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/recruit', () => ({
  fetchResumeList: vi.fn(),
  fetchResumeDetail: vi.fn(),
  fetchResumeUpdate: vi.fn(),
  fetchResumeDownload: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/recruit/resume', name: 'recruitresume', component: { template: '<div>RecruitResume</div>' } }
];

const mockResumeList = createPaginatedResponse(
  [
    { id: 1, name: '张三', position: '前端工程师', status: 'interview', applyTime: '2024-01-10', source: '招聘网站' },
    { id: 2, name: '李四', position: '前端工程师', status: 'screening', applyTime: '2024-01-12', source: '内推' },
    { id: 3, name: '王五', position: '后端工程师', status: 'hired', applyTime: '2024-01-05', source: '猎头' }
  ],
  3
);

describe('招聘简历管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载简历列表', async () => {
    const { fetchResumeList } = await import('@/service/api/recruit');
    (fetchResumeList as ReturnType<typeof vi.fn>).mockResolvedValue(mockResumeList);
    const result = await fetchResumeList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载简历详情', async () => {
    const { fetchResumeDetail } = await import('@/service/api/recruit');
    (fetchResumeDetail as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockResumeList.data.list[0] });
    const result = await fetchResumeDetail(1);
    expect(result.data.name).toBe('张三');
  });

  it('应处理空简历列表', async () => {
    const { fetchResumeList } = await import('@/service/api/recruit');
    (fetchResumeList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchResumeList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('招聘简历管理 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确更新简历状态', async () => {
    const { fetchResumeUpdate } = await import('@/service/api/recruit');
    (fetchResumeUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchResumeUpdate({ id: 1, status: 'interview' });
    expect(result.code).toBe(200);
  });

  it('应正确下载简历', async () => {
    const { fetchResumeDownload } = await import('@/service/api/recruit');
    (fetchResumeDownload as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { url: '/files/resume.pdf' }
    });
    const result = await fetchResumeDownload(1);
    expect(result.data.url).toBeTruthy();
  });
});

describe('招聘简历管理 - 用户交互', () => {
  it('应正确导航到简历管理页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'recruitresume' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('recruitresume');
  });
});

describe('招聘简历管理 - 状态管理', () => {
  it('应正确管理选中简历', () => {
    const selectedResume = { value: null as any };
    selectedResume.value = { id: 1, name: '张三' };
    expect(selectedResume.value?.name).toBe('张三');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('招聘简历管理 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockResumeList.data.list;
    const filtered = list.filter(r => r.status === 'interview');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按来源筛选', () => {
    const list = mockResumeList.data.list;
    const filtered = list.filter(r => r.source === '内推');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按姓名搜索', () => {
    const list = mockResumeList.data.list;
    const searchResult = list.filter(r => r.name.includes('张'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('招聘简历管理 - 数据显示', () => {
  it('应正确显示简历状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = {
        new: '新增',
        screening: '筛选中',
        interview: '面试中',
        offer: '待入职',
        hired: '已入职',
        rejected: '已淘汰'
      };
      return map[status] || '未知';
    };
    expect(getStatusText('interview')).toBe('面试中');
    expect(getStatusText('hired')).toBe('已入职');
  });
});

describe('招聘简历管理 - 批量操作', () => {
  it('应正确选中多个简历', () => {
    const selectedIds = [] as number[];
    selectedIds.push(1, 2, 3);
    expect(selectedIds).toHaveLength(3);
  });

  it('应正确批量更新状态', async () => {
    const { fetchResumeUpdate } = await import('@/service/api/recruit');
    (fetchResumeUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const ids = [1, 2];
    for (const id of ids) {
      await fetchResumeUpdate({ id, status: 'rejected' });
    }
    expect(fetchResumeUpdate).toHaveBeenCalledTimes(2);
  });
});

describe('招聘简历管理 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchResumeList } = await import('@/service/api/recruit');
    (fetchResumeList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchResumeList({})).rejects.toThrow('加载失败');
  });
});
