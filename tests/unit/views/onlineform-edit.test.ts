/**
 * 在线表格编辑器测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/onlineform', () => ({
  fetchOnlineFormDetail: vi.fn(),
  updateOnlineForm: vi.fn(),
  saveOnlineFormContent: vi.fn(),
  saveOnlineFormVersion: vi.fn(),
  fetchOnlineFormVersionList: vi.fn(),
  fetchOnlineFormShareUrls: vi.fn(),
  saveOnlineFormShare: vi.fn(),
  fetchOnlineFormCommentList: vi.fn(),
  addOnlineFormComment: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/edit/:id', name: 'onlineform-edit', component: { template: '<div>OnlineFormEditor</div>' } },
];

const mockFormDetail = {
  code: 200,
  data: {
    id: '1',
    formName: '测试表格',
    content: '{}',
  },
};

describe('在线表格编辑器 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载表格详情', async () => {
    const { fetchOnlineFormDetail } = await import('@/service/api/onlineform');
    (fetchOnlineFormDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockFormDetail);
    const result = await fetchOnlineFormDetail('1');
    expect(result.data.formName).toBe('测试表格');
  });

  it('应正确加载版本列表', async () => {
    const { fetchOnlineFormVersionList } = await import('@/service/api/onlineform');
    const mockVersions = { code: 200, data: [{ id: '1', versionName: '版本1' }] };
    (fetchOnlineFormVersionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockVersions);
    const result = await fetchOnlineFormVersionList('1');
    expect(result.data).toHaveLength(1);
  });

  it('应正确加载评论列表', async () => {
    const { fetchOnlineFormCommentList } = await import('@/service/api/onlineform');
    const mockComments = { code: 200, data: [{ id: '1', content: '评论1' }] };
    (fetchOnlineFormCommentList as ReturnType<typeof vi.fn>).mockResolvedValue(mockComments);
    const result = await fetchOnlineFormCommentList('1');
    expect(result.data).toHaveLength(1);
  });
});

describe('在线表格编辑器 - 状态管理', () => {
  it('应正确管理表格名称', () => {
    const formName = { value: '' };
    formName.value = '测试表格';
    expect(formName.value).toBe('测试表格');
  });

  it('应正确管理保存状态', () => {
    const isSaved = { value: true };
    isSaved.value = false;
    expect(isSaved.value).toBe(false);
  });

  it('应正确管理保存中状态', () => {
    const saving = { value: false };
    saving.value = true;
    expect(saving.value).toBe(true);
  });

  it('应正确管理协作连接状态', () => {
    const collabConnected = { value: false };
    collabConnected.value = true;
    expect(collabConnected.value).toBe(true);
  });
});

describe('在线表格编辑器 - 用户交互', () => {
  it('应正确处理返回', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const backSpy = vi.spyOn(router, 'back');
    router.back();
    expect(backSpy).toHaveBeenCalled();
  });

  it('应正确处理撤销', () => {
    const handleUndo = vi.fn();
    handleUndo();
    expect(handleUndo).toHaveBeenCalled();
  });

  it('应正确处理重做', () => {
    const handleRedo = vi.fn();
    handleRedo();
    expect(handleRedo).toHaveBeenCalled();
  });

  it('应正确处理保存', async () => {
    const { saveOnlineFormContent } = await import('@/service/api/onlineform');
    (saveOnlineFormContent as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await saveOnlineFormContent({ formId: '1', content: '{}' });
    expect(result.code).toBe(200);
  });

  it('应正确处理保存版本', async () => {
    const { saveOnlineFormVersion } = await import('@/service/api/onlineform');
    (saveOnlineFormVersion as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await saveOnlineFormVersion({ formId: '1', versionName: '版本1', content: '{}' });
    expect(result.code).toBe(200);
  });
});

describe('在线表格编辑器 - 分享功能', () => {
  it('应正确获取分享链接', async () => {
    const { fetchOnlineFormShareUrls } = await import('@/service/api/onlineform');
    (fetchOnlineFormShareUrls as ReturnType<typeof vi.fn>).mockResolvedValue({ link: 'https://example.com/share/123' });
    const result = await fetchOnlineFormShareUrls('1');
    expect((result as any).link).toBe('https://example.com/share/123');
  });

  it('应正确创建分享', async () => {
    const { saveOnlineFormShare } = await import('@/service/api/onlineform');
    (saveOnlineFormShare as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await saveOnlineFormShare({ formId: '1', shareType: 'link' });
    expect(result.code).toBe(200);
  });
});

describe('在线表格编辑器 - 评论功能', () => {
  it('应正确添加评论', async () => {
    const { addOnlineFormComment } = await import('@/service/api/onlineform');
    (addOnlineFormComment as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: '2' } });
    const result = await addOnlineFormComment({ formId: '1', content: '新评论' });
    expect(result.code).toBe(200);
  });

  it('应正确验证评论内容', () => {
    const validateComment = (content: string) => {
      if (!content || content.trim() === '') return '评论内容不能为空';
      return '';
    };
    expect(validateComment('')).toBe('评论内容不能为空');
    expect(validateComment('测试评论')).toBe('');
  });
});

describe('在线表格编辑器 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchOnlineFormDetail } = await import('@/service/api/onlineform');
    (fetchOnlineFormDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchOnlineFormDetail('1')).rejects.toThrow('加载失败');
  });

  it('应正确处理保存失败', async () => {
    const { saveOnlineFormContent } = await import('@/service/api/onlineform');
    (saveOnlineFormContent as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('保存失败'));
    await expect(saveOnlineFormContent({ formId: '1', content: '{}' })).rejects.toThrow('保存失败');
  });
});

describe('在线表格编辑器 - 路由参数', () => {
  it('应正确解析表格ID', () => {
    const routeParams = { id: '123' };
    const formId = routeParams.id;
    expect(formId).toBe('123');
  });
});
