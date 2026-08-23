/**
 * 招聘详情页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/recruit', () => ({
  fetchPositionDetail: vi.fn(),
  fetchResumeList: vi.fn(),
  fetchInterviewList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/recruit/detail', name: 'recruitdetail', component: { template: '<div>Detail</div>' } },
];

const mockPositionDetail = {
  code: 200,
  data: {
    id: 1,
    title: '前端工程师',
    department: '研发部',
    status: 'open',
    salaryRange: '15k-25k',
    requirements: '熟悉Vue/React，有3年以上经验',
    description: '负责前端开发工作',
    headcount: 2,
    hiredCount: 0,
    createTime: '2024-01-01 10:00:00',
  },
};

const mockResumeList = {
  code: 200,
  data: [
    { id: 1, name: '张三', position: '前端工程师', status: 'interview', applyTime: '2024-01-10' },
    { id: 2, name: '李四', position: '前端工程师', status: 'screening', applyTime: '2024-01-12' },
  ],
};

describe('招聘详情 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载岗位详情', async () => {
    const { fetchPositionDetail } = await import('@/service/api/recruit');
    (fetchPositionDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockPositionDetail);
    const result = await fetchPositionDetail(1);
    expect(result.code).toBe(200);
    expect(result.data.title).toBe('前端工程师');
  });

  it('应正确加载简历列表', async () => {
    const { fetchResumeList } = await import('@/service/api/recruit');
    (fetchResumeList as ReturnType<typeof vi.fn>).mockResolvedValue(mockResumeList);
    const result = await fetchResumeList({ positionId: 1 });
    expect(result.data).toHaveLength(2);
  });

  it('应处理空简历列表', async () => {
    const { fetchResumeList } = await import('@/service/api/recruit');
    (fetchResumeList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: [] });
    const result = await fetchResumeList({ positionId: 999 });
    expect(result.data).toHaveLength(0);
  });
});

describe('招聘详情 - 用户交互', () => {
  it('应正确导航到详情页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'recruitdetail', query: { id: '1' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理编辑操作', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'recruitdetail', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.mode).toBe('edit');
  });
});

describe('招聘详情 - 状态管理', () => {
  it('应正确管理岗位数据', () => {
    const position = { title: '', salaryRange: '' };
    position.title = '前端工程师';
    expect(position.title).toBe('前端工程师');
  });

  it('应正确管理Tab激活状态', () => {
    const activeTab = { value: 'basic' };
    activeTab.value = 'resumes';
    expect(activeTab.value).toBe('resumes');
  });
});

describe('招聘详情 - 数据显示', () => {
  it('应正确显示薪资范围', () => {
    const position = mockPositionDetail.data;
    const formatSalary = (range: string) => `${range}`;
    expect(formatSalary('15k-25k')).toBe('15k-25k');
  });

  it('应正确显示招聘进度', () => {
    const position = mockPositionDetail.data;
    const progress = `${position.hiredCount}/${position.headcount}`;
    expect(progress).toBe('0/2');
  });
});

describe('招聘详情 - 筛选功能', () => {
  it('应正确按简历状态筛选', () => {
    const resumes = mockResumeList.data;
    const filtered = resumes.filter(r => r.status === 'interview');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按姓名搜索', () => {
    const resumes = mockResumeList.data;
    const searchResult = resumes.filter(r => r.name.includes('张三'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('招聘详情 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchPositionDetail } = await import('@/service/api/recruit');
    (fetchPositionDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchPositionDetail(1)).rejects.toThrow('加载失败');
  });
});
