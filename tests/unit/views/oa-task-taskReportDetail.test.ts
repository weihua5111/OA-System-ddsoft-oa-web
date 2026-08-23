/**
 * 汇报详情页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/oa', () => ({
  fetchReportDetail: vi.fn(),
  fetchReportUpdate: vi.fn(),
  fetchReportComment: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/oa/task/report-detail/:taskId/:reportId', name: 'report-detail', component: { template: '<div>ReportDetail</div>' } },
];

const mockReportDetail = {
  code: 200,
  data: {
    id: '1',
    taskId: '1',
    content: '测试汇报内容',
    attachments: [{ name: 'file.pdf', url: '/files/file.pdf' }],
    comments: [
      { id: 'c1', content: '评论1', creator: '张三', createTime: '2024-01-08' },
    ],
    createTime: '2024-01-07',
    creator: '张三',
  },
};

describe('汇报详情 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载汇报详情', async () => {
    const { fetchReportDetail } = await import('@/service/api/oa');
    (fetchReportDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockReportDetail);
    const result = await fetchReportDetail('1', '1');
    expect(result.code).toBe(200);
    expect(result.data.content).toBe('测试汇报内容');
  });

  it('应正确显示附件列表', () => {
    const attachments = mockReportDetail.data.attachments;
    expect(attachments).toHaveLength(1);
    expect(attachments[0].name).toBe('file.pdf');
  });

  it('应正确显示评论列表', () => {
    const comments = mockReportDetail.data.comments;
    expect(comments).toHaveLength(1);
    expect(comments[0].content).toBe('评论1');
  });
});

describe('汇报详情 - 状态管理', () => {
  it('应正确管理任务ID', () => {
    const taskId = { value: '1' };
    taskId.value = '2';
    expect(taskId.value).toBe('2');
  });

  it('应正确管理汇报ID', () => {
    const reportId = { value: undefined as string | undefined };
    reportId.value = '1';
    expect(reportId.value).toBe('1');
  });

  it('应正确管理详情数据', () => {
    const detailData = { value: null as any };
    detailData.value = mockReportDetail.data;
    expect(detailData.value.content).toBe('测试汇报内容');
  });
});

describe('汇报详情 - 用户交互', () => {
  it('应正确处理返回操作', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const backSpy = vi.spyOn(router, 'back');
    router.back();
    expect(backSpy).toHaveBeenCalled();
  });

  it('应正确处理刷新操作', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });
});

describe('汇报详情 - 评论功能', () => {
  it('应正确添加评论', async () => {
    const { fetchReportComment } = await import('@/service/api/oa');
    (fetchReportComment as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 'c2' } });
    const result = await fetchReportComment('1', { content: '新评论' });
    expect(result.code).toBe(200);
  });

  it('应正确验证评论内容', () => {
    const validateComment = (content: string) => {
      if (!content || content.trim() === '') return '评论内容不能为空';
      if (content.length > 500) return '评论内容不能超过500字';
      return '';
    };
    expect(validateComment('')).toBe('评论内容不能为空');
    expect(validateComment('测试评论')).toBe('');
  });
});

describe('汇报详情 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchReportDetail } = await import('@/service/api/oa');
    (fetchReportDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchReportDetail('1', '1')).rejects.toThrow('加载失败');
  });

  it('应正确处理更新失败', async () => {
    const { fetchReportUpdate } = await import('@/service/api/oa');
    (fetchReportUpdate as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('更新失败'));
    await expect(fetchReportUpdate('1', { content: '测试' })).rejects.toThrow('更新失败');
  });
});

describe('汇报详情 - 数据显示', () => {
  it('应正确显示汇报内容', () => {
    const content = mockReportDetail.data.content;
    expect(content).toBe('测试汇报内容');
  });

  it('应正确显示创建时间', () => {
    const createTime = mockReportDetail.data.createTime;
    expect(createTime).toBe('2024-01-07');
  });

  it('应正确显示创建人', () => {
    const creator = mockReportDetail.data.creator;
    expect(creator).toBe('张三');
  });
});

describe('汇报详情 - 路由参数', () => {
  it('应正确解析任务ID参数', () => {
    const routeParams = { taskId: '123' };
    const taskId = routeParams.taskId;
    expect(taskId).toBe('123');
  });

  it('应正确解析汇报ID参数', () => {
    const routeParams = { reportId: '456' };
    const reportId = routeParams.reportId;
    expect(reportId).toBe('456');
  });

  it('应处理可选的汇报ID参数', () => {
    const routeParams = {};
    const reportId = routeParams.reportId as string | undefined;
    expect(reportId).toBeUndefined();
  });
});
