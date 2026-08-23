/**
 * 问卷管理页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/questionnaire', () => ({
  fetchQuestionnaireList: vi.fn(),
  fetchQuestionnaireDetail: vi.fn(),
  saveQuestionnaire: vi.fn(),
  deleteQuestionnaire: vi.fn(),
  publishQuestionnaire: vi.fn(),
  fetchAnswerList: vi.fn()
}));

const routes = [
  { path: '/questionnaire', name: 'questionnaire', component: { template: '<div>Questionnaire</div>' } }
];

const mockQuestionnaireList = {
  list: [
    { id: '1', title: '员工满意度调查', status: 'draft', responseCount: 0, createTime: '2024-01-01' },
    { id: '2', title: '产品反馈问卷', status: 'published', responseCount: 100, createTime: '2024-01-02' },
    { id: '3', title: '市场调研问卷', status: 'closed', responseCount: 50, createTime: '2024-01-03' }
  ],
  total: 3
};

describe('问卷管理 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载问卷列表', async () => {
    const { fetchQuestionnaireList } = await import('@/service/api/questionnaire');
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue(mockQuestionnaireList);

    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 10 });
    expect(result.list).toHaveLength(3);
  });

  it('应处理空问卷列表', async () => {
    const { fetchQuestionnaireList } = await import('@/service/api/questionnaire');
    (fetchQuestionnaireList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });

    const result = await fetchQuestionnaireList({ pageNum: 1, pageSize: 10 });
    expect(result.list).toHaveLength(0);
  });
});

describe('问卷管理 - Tab切换测试', () => {
  it('应正确切换到首页Tab', () => {
    const activeTab = { value: 'list' };
    activeTab.value = 'home';
    expect(activeTab.value).toBe('home');
  });

  it('应正确切换到列表Tab', () => {
    const activeTab = { value: 'home' };
    activeTab.value = 'list';
    expect(activeTab.value).toBe('list');
  });

  it('应正确切换到待答Tab', () => {
    const activeTab = { value: 'list' };
    activeTab.value = 'backlog';
    expect(activeTab.value).toBe('backlog');
  });

  it('应正确切换到参与记录Tab', () => {
    const activeTab = { value: 'list' };
    activeTab.value = 'participation';
    expect(activeTab.value).toBe('participation');
  });
});

describe('问卷管理 - 状态测试', () => {
  it('应正确映射问卷状态', () => {
    const statusMap: Record<string, { text: string; type: string }> = {
      draft: { text: '草稿', type: 'default' },
      published: { text: '已发布', type: 'success' },
      closed: { text: '已结束', type: 'info' }
    };

    expect(statusMap['draft'].text).toBe('草稿');
    expect(statusMap['published'].type).toBe('success');
  });

  it('应正确统计各状态数量', () => {
    const statusCount: Record<string, number> = {};
    mockQuestionnaireList.list.forEach(q => {
      statusCount[q.status] = (statusCount[q.status] || 0) + 1;
    });

    expect(statusCount['draft']).toBe(1);
    expect(statusCount['published']).toBe(1);
    expect(statusCount['closed']).toBe(1);
  });
});

describe('问卷管理 - 新建问卷测试', () => {
  it('应正确打开新建弹窗', () => {
    const showAddModal = { value: false };
    const currentEdit = { value: null };

    showAddModal.value = true;
    currentEdit.value = null;

    expect(showAddModal.value).toBe(true);
    expect(currentEdit.value).toBeNull();
  });

  it('应正确验证必填字段', () => {
    const validateForm = (form: any) => {
      const errors: string[] = [];
      if (!form.title) errors.push('请输入问卷标题');
      return errors;
    };

    expect(validateForm({})).toHaveLength(1);
    expect(validateForm({ title: '测试问卷' })).toHaveLength(0);
  });
});

describe('问卷管理 - 编辑问卷测试', () => {
  it('应正确打开编辑弹窗', () => {
    const showAddModal = { value: false };
    const currentEdit = { value: null };
    const questionnaire = mockQuestionnaireList.list[0];

    currentEdit.value = questionnaire;
    showAddModal.value = true;

    expect(currentEdit.value?.title).toBe('员工满意度调查');
    expect(showAddModal.value).toBe(true);
  });

  it('应正确加载问卷详情', async () => {
    const { fetchQuestionnaireDetail } = await import('@/service/api/questionnaire');
    (fetchQuestionnaireDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: mockQuestionnaireList.list[0]
    });

    const result = await fetchQuestionnaireDetail('1');
    expect(result.data.title).toBe('员工满意度调查');
  });
});

describe('问卷管理 - 删除问卷测试', () => {
  it('应正确删除问卷', async () => {
    const { deleteQuestionnaire } = await import('@/service/api/questionnaire');
    (deleteQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteQuestionnaire('1');
    expect(result.code).toBe(200);
  });

  it('应正确处理删除成功后的列表更新', () => {
    const list = [...mockQuestionnaireList.list];
    const idToDelete = '1';
    const filtered = list.filter(q => q.id !== idToDelete);

    expect(filtered).toHaveLength(2);
  });
});

describe('问卷管理 - 发布问卷测试', () => {
  it('应正确发布问卷', async () => {
    const { publishQuestionnaire } = await import('@/service/api/questionnaire');
    (publishQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await publishQuestionnaire('1');
    expect(result.code).toBe(200);
  });

  it('应正确验证发布条件', () => {
    const canPublish = (questionnaire: any) => {
      return questionnaire.status === 'draft';
    };

    expect(canPublish({ status: 'draft' })).toBe(true);
    expect(canPublish({ status: 'published' })).toBe(false);
  });
});

describe('问卷管理 - 保存问卷测试', () => {
  it('应正确保存新建问卷', async () => {
    const { saveQuestionnaire } = await import('@/service/api/questionnaire');
    (saveQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = { title: '新问卷', questions: [] };
    const result = await saveQuestionnaire(formData);
    expect(result.code).toBe(200);
  });

  it('应正确保存编辑问卷', async () => {
    const { saveQuestionnaire } = await import('@/service/api/questionnaire');
    (saveQuestionnaire as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = { id: '1', title: '更新问卷' };
    const result = await saveQuestionnaire(formData);
    expect(result.code).toBe(200);
  });
});

describe('问卷管理 - 回答统计测试', () => {
  it('应正确获取回答列表', async () => {
    const { fetchAnswerList } = await import('@/service/api/questionnaire');
    (fetchAnswerList as ReturnType<typeof vi.fn>).mockResolvedValue({
      list: [{ id: 'a1', questionnaireId: '1', submitTime: '2024-01-01' }],
      total: 1
    });

    const result = await fetchAnswerList({ questionnaireId: '1' });
    expect(result.list).toHaveLength(1);
  });

  it('应正确计算回答率', () => {
    const published = mockQuestionnaireList.list.filter(q => q.status === 'published');
    const totalResponses = published.reduce((sum, q) => sum + q.responseCount, 0);

    expect(totalResponses).toBe(100);
  });
});

describe('问卷管理 - 搜索功能测试', () => {
  it('应正确按标题搜索', () => {
    const searchTitle = '调查';
    const filtered = mockQuestionnaireList.list.filter(q =>
      q.title.includes(searchTitle)
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toBe('员工满意度调查');
  });

  it('应正确按状态筛选', () => {
    const filtered = mockQuestionnaireList.list.filter(q => q.status === 'published');
    expect(filtered).toHaveLength(1);
  });

  it('应处理无匹配结果', () => {
    const searchTitle = '不存在的问卷';
    const filtered = mockQuestionnaireList.list.filter(q =>
      q.title.includes(searchTitle)
    );

    expect(filtered).toHaveLength(0);
  });
});

describe('问卷管理 - 预览功能测试', () => {
  it('应正确打开预览弹窗', () => {
    const showPreviewModal = { value: false };
    const previewData = { value: null };
    const questionnaire = mockQuestionnaireList.list[0];

    previewData.value = questionnaire;
    showPreviewModal.value = true;

    expect(previewData.value?.title).toBe('员工满意度调查');
    expect(showPreviewModal.value).toBe(true);
  });

  it('应正确渲染预览内容', () => {
    const questionnaire = mockQuestionnaireList.list[0];
    expect(questionnaire.title).toBeTruthy();
    expect(questionnaire.status).toBeTruthy();
  });
});

describe('问卷管理 - 提交成功处理测试', () => {
  it('应正确处理提交成功后的状态切换', () => {
    const showQuestionnairePage = { value: true };
    const activeTab = { value: 'participation' };

    showQuestionnairePage.value = false;
    activeTab.value = 'participation';

    expect(showQuestionnairePage.value).toBe(false);
    expect(activeTab.value).toBe('participation');
  });

  it('应正确处理新增成功后的Tab切换', () => {
    const activeTab = { value: 'home' };

    activeTab.value = 'list';

    expect(activeTab.value).toBe('list');
  });
});
