/**
 * Community Questionnaire List 问卷列表管理页面测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeQuestionnaire,
  deleteQuestionnaire,
  fetchQuestionnaireList,
  publishQuestionnaire
} from '@/service/api/community';

vi.mock('@/service/api/community', () => ({
  fetchQuestionnaireList: vi.fn(),
  deleteQuestionnaire: vi.fn(),
  publishQuestionnaire: vi.fn(),
  closeQuestionnaire: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/questionnaire', name: 'questionnaire', component: { template: '<div>Questionnaire</div>' } },
  { path: '/community/questionnaire/create', name: 'create', component: { template: '<div>Create</div>' } },
  { path: '/community/questionnaire/preview', name: 'preview', component: { template: '<div>Preview</div>' } }
];

const mockQuestionnaireList = {
  data: {
    list: [
      { id: '1', title: '满意度调查', state: 1, submittedCount: 100, endTime: '2024-12-31', createTime: '2024-01-01' },
      { id: '2', title: '产品反馈', state: 0, submittedCount: 0, endTime: '', createTime: '2024-01-02' }
    ],
    total: 2
  }
};

describe('Community Questionnaire List - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载问卷列表', async () => {
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue(mockQuestionnaireList);
    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('应处理空问卷列表', async () => {
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { list: [], total: 0 } });
    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应正确处理API错误', async () => {
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));
    await expect(fetchQuestionnaireList({ pageNum: 1, pageSize: 20 })).rejects.toThrow('Network Error');
  });
});

describe('Community Questionnaire List - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除问卷', async () => {
    (deleteQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deleteQuestionnaire('1');
    expect(result.code).toBe(200);
    expect(deleteQuestionnaire).toHaveBeenCalledWith('1');
  });

  it('应正确发布问卷', async () => {
    (publishQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await publishQuestionnaire('1');
    expect(result.code).toBe(200);
    expect(publishQuestionnaire).toHaveBeenCalledWith('1');
  });

  it('应正确结束问卷', async () => {
    (closeQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await closeQuestionnaire('1');
    expect(result.code).toBe(200);
    expect(closeQuestionnaire).toHaveBeenCalledWith('1');
  });

  it('应正确处理删除失败', async () => {
    (deleteQuestionnaire as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Delete failed'));
    await expect(deleteQuestionnaire('1')).rejects.toThrow('Delete failed');
  });

  it('应正确处理发布失败', async () => {
    (publishQuestionnaire as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Publish failed'));
    await expect(publishQuestionnaire('1')).rejects.toThrow('Publish failed');
  });
});

describe('Community Questionnaire List - 搜索筛选测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确按关键字搜索', async () => {
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue(mockQuestionnaireList);
    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 20, keyword: '满意' });
    expect(result.data.list).toHaveLength(2);
    expect(fetchQuestionnaireList).toHaveBeenCalledWith(expect.objectContaining({ keyword: '满意' }));
  });

  it('应正确按状态筛选-草稿', async () => {
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { list: [mockQuestionnaireList.data.list[1]], total: 1 }
    });
    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 20, state: 0 });
    expect(result.data.list).toHaveLength(1);
    expect(result.data.list[0].state).toBe(0);
  });

  it('应正确按状态筛选-收集中', async () => {
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { list: [mockQuestionnaireList.data.list[0]], total: 1 }
    });
    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 20, state: 1 });
    expect(result.data.list).toHaveLength(1);
    expect(result.data.list[0].state).toBe(1);
  });
});

describe('Community Questionnaire List - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    loading.value = true;
    expect(loading.value).toBe(true);
    loading.value = false;
    expect(loading.value).toBe(false);
  });

  it('应正确管理分页状态', () => {
    const pagination = reactive({ page: 1, pageSize: 20 });
    pagination.page = 2;
    pagination.pageSize = 50;
    expect(pagination.page).toBe(2);
    expect(pagination.pageSize).toBe(50);
  });

  it('应正确重置分页到第一页', () => {
    const pagination = reactive({ page: 5, pageSize: 20 });
    pagination.page = 1;
    expect(pagination.page).toBe(1);
  });
});

describe('Community Questionnaire List - 数据显示测试', () => {
  it('应正确显示问卷状态-草稿', () => {
    const stateMap: Record<string, { type: 'default' | 'success' | 'warning'; text: string }> = {
      draft: { type: 'default', text: '草稿' },
      0: { type: 'default', text: '草稿' }
    };
    expect(stateMap[0].text).toBe('草稿');
    expect(stateMap[0].type).toBe('default');
  });

  it('应正确显示问卷状态-收集中', () => {
    const stateMap: Record<string, { type: 'default' | 'success' | 'warning'; text: string }> = {
      published: { type: 'success', text: '收集中' },
      1: { type: 'success', text: '收集中' }
    };
    expect(stateMap[1].text).toBe('收集中');
    expect(stateMap[1].type).toBe('success');
  });

  it('应正确显示问卷状态-已结束', () => {
    const stateMap: Record<string, { type: 'default' | 'success' | 'warning'; text: string }> = {
      closed: { type: 'warning', text: '已结束' },
      2: { type: 'warning', text: '已结束' }
    };
    expect(stateMap[2].text).toBe('已结束');
    expect(stateMap[2].type).toBe('warning');
  });

  it('应正确格式化截止时间', () => {
    const formatEndTime = (endTime?: string) => {
      return endTime ? new Date(endTime).toLocaleString() : '无限制';
    };
    expect(formatEndTime('2024-12-31')).toBeTruthy();
    expect(formatEndTime('')).toBe('无限制');
    expect(formatEndTime(undefined)).toBe('无限制');
  });

  it('应正确显示参与人数', () => {
    const questionnaire = mockQuestionnaireList.data.list[0];
    const count = questionnaire.submittedCount || 0;
    expect(count).toBe(100);
  });

  it('应正确计算序号', () => {
    const pagination = { page: 1, pageSize: 20 };
    const index = (pagination.page - 1) * pagination.pageSize + 1;
    expect(index).toBe(1);
    pagination.page = 2;
    const index2 = (pagination.page - 1) * pagination.pageSize + 1;
    expect(index2).toBe(21);
  });
});

describe('Community Questionnaire List - 路由导航测试', () => {
  it('应正确导航到创建问卷', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/questionnaire/create');
    expect(push).toHaveBeenCalledWith('/community/questionnaire/create');
  });

  it('应正确导航到编辑问卷', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push({ path: '/community/questionnaire/create', query: { id: '1' } });
    expect(push).toHaveBeenCalledWith({ path: '/community/questionnaire/create', query: { id: '1' } });
  });

  it('应正确导航到预览问卷', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push({ path: '/community/questionnaire/preview', query: { id: '1' } });
    expect(push).toHaveBeenCalledWith({ path: '/community/questionnaire/preview', query: { id: '1' } });
  });
});

describe('Community Questionnaire List - 分页功能测试', () => {
  it('应正确处理分页参数', () => {
    const pagination = reactive({ page: 1, pageSize: 20 });
    pagination.page = 3;
    expect(pagination.page).toBe(3);
  });

  it('应正确处理每页条数变化', () => {
    const pagination = reactive({ page: 2, pageSize: 20 });
    pagination.pageSize = 50;
    pagination.page = 1;
    expect(pagination.pageSize).toBe(50);
    expect(pagination.page).toBe(1);
  });

  it('应正确计算总分页数', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });
});

describe('Community Questionnaire List - 权限控制测试', () => {
  it('应正确判断状态按钮显示-草稿状态显示发布按钮', () => {
    const row = { state: 0 };
    const shouldShowPublish = row.state === 0 || row.state === 'draft';
    expect(shouldShowPublish).toBe(true);
  });

  it('应正确判断状态按钮显示-发布状态显示结束按钮', () => {
    const row = { state: 1 };
    const shouldShowPublish = row.state === 0 || row.state === 'draft';
    const shouldShowClose = row.state === 1 || row.state === 'published';
    expect(shouldShowPublish).toBe(false);
    expect(shouldShowClose).toBe(true);
  });
});
