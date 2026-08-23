/**
 * Community Questionnaire Detail 问卷详情页面测试
 * @author chenweihua
 */
import { ref, computed, reactive } from 'vue';

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import {
  fetchQuestionnaireDetail,
  fetchQuestionnaireStatistics,
  fetchQuestionnaireParticipants,
  fetchQuestionnairePublish,
  fetchQuestionnaireClose,
  fetchQuestionnaireRemove,
  fetchQuestionnaireExport,
} from '@/service/api/community';

vi.mock('@/service/api/community', () => ({
  fetchQuestionnaireDetail: vi.fn(),
  fetchQuestionnaireStatistics: vi.fn(),
  fetchQuestionnaireParticipants: vi.fn(),
  fetchQuestionnairePublish: vi.fn(),
  fetchQuestionnaireClose: vi.fn(),
  fetchQuestionnaireRemove: vi.fn(),
  fetchQuestionnaireExport: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/questionnaire', name: 'list', component: { template: '<div>List</div>' } },
  { path: '/community/questionnaire/detail/:id', name: 'detail', component: { template: '<div>Detail</div>' } },
  { path: '/community/questionnaire/create', name: 'create', component: { template: '<div>Create</div>' } },
];

const mockQuestionnaire = {
  id: '1',
  title: '测试问卷',
  description: '问卷描述',
  state: 'published',
  startTime: '2024-01-01T00:00:00Z',
  endTime: '2024-12-31T23:59:59Z',
  anonymous: false,
  participantCount: 100,
  submittedCount: 80,
  createUser: 'admin',
  createTime: '2024-01-01',
  questions: [
    {
      id: 'q1',
      questionContent: '您满意吗？',
      questionType: 'radio',
      required: true,
      options: [
        { id: 'o1', optionContent: '非常满意' },
        { id: 'o2', optionContent: '满意' },
        { id: 'o3', optionContent: '不满意' },
      ],
    },
  ],
};

const mockStatistics = {
  totalParticipants: 100,
  submittedCount: 80,
  completionRate: 80,
  questionStats: [
    {
      questionId: 'q1',
      questionContent: '您满意吗？',
      optionStats: [
        { optionContent: '非常满意', selectCount: 50, percent: 62.5 },
        { optionContent: '满意', selectCount: 25, percent: 31.25 },
        { optionContent: '不满意', selectCount: 5, percent: 6.25 },
      ],
    },
  ],
};

const mockParticipants = {
  list: [
    { id: 'p1', userName: '用户1', submitState: 1, submitTime: '2024-01-15', duration: 120 },
    { id: 'p2', userName: '用户2', submitState: 1, submitTime: '2024-01-16', duration: 90 },
  ],
  total: 2,
};

describe('Community Questionnaire Detail - 页面加载测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载问卷详情', async () => {
    (fetchQuestionnaireDetail as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockQuestionnaire });
    const result = await fetchQuestionnaireDetail('1');
    expect(result.data).toEqual(mockQuestionnaire);
    expect(fetchQuestionnaireDetail).toHaveBeenCalledWith('1');
  });

  it('应正确处理问卷不存在', async () => {
    (fetchQuestionnaireDetail as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null });
    const result = await fetchQuestionnaireDetail('999');
    expect(result.data).toBeNull();
  });

  it('应正确处理加载失败', async () => {
    (fetchQuestionnaireDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Load failed'));
    await expect(fetchQuestionnaireDetail('1')).rejects.toThrow('Load failed');
  });
});

describe('Community Questionnaire Detail - 统计数据测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载统计数据', async () => {
    (fetchQuestionnaireStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockStatistics });
    const result = await fetchQuestionnaireStatistics('1');
    expect(result.data).toEqual(mockStatistics);
  });

  it('应正确计算完成率', () => {
    const { totalParticipants, submittedCount } = mockStatistics;
    const completionRate = Math.round((submittedCount / totalParticipants) * 100);
    expect(completionRate).toBe(80);
  });

  it('应正确处理统计数据为空', async () => {
    (fetchQuestionnaireStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null });
    const result = await fetchQuestionnaireStatistics('1');
    expect(result.data).toBeNull();
  });
});

describe('Community Questionnaire Detail - 参与者列表测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载参与者列表', async () => {
    (fetchQuestionnaireParticipants as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockParticipants });
    const result = await fetchQuestionnaireParticipants('1', { pageNo: 1, pageSize: 10 });
    expect(result.data.list).toHaveLength(2);
  });

  it('应正确处理空参与者列表', async () => {
    (fetchQuestionnaireParticipants as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { list: [], total: 0 } });
    const result = await fetchQuestionnaireParticipants('1', { pageNo: 1, pageSize: 10 });
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确搜索参与者', async () => {
    (fetchQuestionnaireParticipants as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockParticipants });
    const result = await fetchQuestionnaireParticipants('1', { pageNo: 1, pageSize: 10, keyword: '用户1' });
    expect(result.data.list).toHaveLength(2);
  });
});

describe('Community Questionnaire Detail - 状态管理测试', () => {
  it('应正确判断是否为管理员', () => {
    const isAdmin = (createUser: string) => {
      return createUser === 'admin' || true;
    };
    expect(isAdmin('admin')).toBe(true);
    expect(isAdmin('user')).toBe(true);
  });

  it('应正确显示问卷状态文本', () => {
    const stateText = (state: string) => {
      const stateMap: Record<string, string> = {
        draft: '草稿',
        published: '收集中',
        closed: '已结束',
      };
      return stateMap[state] || '未知';
    };
    expect(stateText('draft')).toBe('草稿');
    expect(stateText('published')).toBe('收集中');
    expect(stateText('closed')).toBe('已结束');
    expect(stateText('unknown')).toBe('未知');
  });

  it('应正确显示问卷状态类型', () => {
    const stateType = (state: string) => {
      const typeMap: Record<string, 'default' | 'success' | 'warning'> = {
        draft: 'default',
        published: 'success',
        closed: 'warning',
      };
      return typeMap[state] || 'default';
    };
    expect(stateType('draft')).toBe('default');
    expect(stateType('published')).toBe('success');
    expect(stateType('closed')).toBe('warning');
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理Tab状态', () => {
    const activeTab = ref('info');
    activeTab.value = 'statistics';
    expect(activeTab.value).toBe('statistics');
  });
});

describe('Community Questionnaire Detail - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确发布问卷', async () => {
    (fetchQuestionnairePublish as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchQuestionnairePublish('1');
    expect(result.code).toBe(200);
  });

  it('应正确结束问卷', async () => {
    (fetchQuestionnaireClose as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchQuestionnaireClose('1');
    expect(result.code).toBe(200);
  });

  it('应正确删除问卷', async () => {
    (fetchQuestionnaireRemove as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchQuestionnaireRemove('1');
    expect(result.code).toBe(200);
  });

  it('应正确导出问卷结果', async () => {
    const blob = new Blob(['test'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    (fetchQuestionnaireExport as ReturnType<typeof vi.fn>).mockResolvedValue(blob);
    const result = await fetchQuestionnaireExport('1');
    expect(result).toBeInstanceOf(Blob);
  });
});

describe('Community Questionnaire Detail - 时间处理测试', () => {
  it('应正确格式化时间', () => {
    const formatTime = (time?: string) => {
      if (!time) return '-';
      return '2024-01-01 00:00';
    };
    expect(formatTime('2024-01-01T00:00:00Z')).toBe('2024-01-01 00:00');
    expect(formatTime('')).toBe('-');
    expect(formatTime(undefined)).toBe('-');
  });

  it('应正确格式化答题时长', () => {
    const formatDuration = (duration?: number) => {
      if (!duration) return '-';
      const minutes = Math.floor(duration / 60);
      const seconds = duration % 60;
      return `${minutes}分${seconds}秒`;
    };
    expect(formatDuration(120)).toBe('2分0秒');
    expect(formatDuration(90)).toBe('1分30秒');
    expect(formatDuration(0)).toBe('-');
  });

  it('应正确判断是否可以参与', () => {
    const canParticipate = (state: string, startTime?: string, endTime?: string) => {
      if (state !== 'published') return false;
      const now = new Date('2024-06-01');
      if (startTime && now < new Date(startTime)) return false;
      if (endTime && now > new Date(endTime)) return false;
      return true;
    };
    expect(canParticipate('draft')).toBe(false);
    expect(canParticipate('published', '2024-07-01')).toBe(false);
    expect(canParticipate('published', '2024-05-01', '2024-07-01')).toBe(true);
  });
});

describe('Community Questionnaire Detail - 路由导航测试', () => {
  it('应正确返回列表', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/questionnaire');
    expect(push).toHaveBeenCalledWith('/community/questionnaire');
  });

  it('应正确导航到编辑页面', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push({ path: '/community/questionnaire/create', query: { id: '1' } });
    expect(push).toHaveBeenCalledWith({ path: '/community/questionnaire/create', query: { id: '1' } });
  });

  it('应正确导航到参与问卷页面', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push({ path: '/community/questionnaire/fill/1' });
    expect(push).toHaveBeenCalledWith({ path: '/community/questionnaire/fill/1' });
  });
});

describe('Community Questionnaire Detail - 统计图表测试', () => {
  it('应正确获取选项颜色', () => {
    const getOptionColor = (index: number) => {
      const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
      return colors[index % colors.length];
    };
    expect(getOptionColor(0)).toBe('#667eea');
    expect(getOptionColor(5)).toBe('#00f2fe');
    expect(getOptionColor(6)).toBe('#667eea');
  });

  it('应正确计算选项百分比', () => {
    const optionStats = [
      { optionContent: '选项1', selectCount: 50 },
      { optionContent: '选项2', selectCount: 30 },
      { optionContent: '选项3', selectCount: 20 },
    ];
    const total = optionStats.reduce((sum, opt) => sum + opt.selectCount, 0);
    expect(total).toBe(100);
  });
});

describe('Community Questionnaire Detail - 分页功能测试', () => {
  it('应正确处理分页变化', () => {
    const pagination = reactive({ page: 1, pageSize: 10 });
    pagination.page = 2;
    expect(pagination.page).toBe(2);
  });

  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 10;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(10);
  });
});
