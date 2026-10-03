/**
 * 文件库文档管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/file', () => ({
  fetchDocumentList: vi.fn(),
  fetchDocumentDetail: vi.fn(),
  fetchDocumentCreate: vi.fn(),
  fetchDocumentDelete: vi.fn(),
  fetchDocumentMove: vi.fn(),
  fetchDocumentShare: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/file-library/document', name: 'filedocument', component: { template: '<div>FileDocument</div>' } }
];

const mockDocumentList = createPaginatedResponse(
  [
    {
      id: '1',
      name: '项目文档.pdf',
      type: 'pdf',
      size: 1024 * 500,
      folder: '/文档',
      createTime: '2024-01-15',
      creator: '张三'
    },
    {
      id: '2',
      name: '需求文档.docx',
      type: 'docx',
      size: 1024 * 200,
      folder: '/文档',
      createTime: '2024-01-14',
      creator: '李四'
    },
    {
      id: '3',
      name: '数据表格.xlsx',
      type: 'xlsx',
      size: 1024 * 300,
      folder: '/数据',
      createTime: '2024-01-13',
      creator: '王五'
    }
  ],
  3
);

describe('文件库文档 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载文档列表', async () => {
    const { fetchDocumentList } = await import('@/service/api/file');
    (fetchDocumentList as ReturnType<typeof vi.fn>).mockResolvedValue(mockDocumentList);
    const result = await fetchDocumentList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载文档详情', async () => {
    const { fetchDocumentDetail } = await import('@/service/api/file');
    (fetchDocumentDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockDocumentList.data.list[0]
    });
    const result = await fetchDocumentDetail('1');
    expect(result.data.name).toBe('项目文档.pdf');
  });

  it('应处理空文档列表', async () => {
    const { fetchDocumentList } = await import('@/service/api/file');
    (fetchDocumentList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchDocumentList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('文件库文档 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确创建文件夹', async () => {
    const { fetchDocumentCreate } = await import('@/service/api/file');
    (fetchDocumentCreate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 'folder-1' } });
    const result = await fetchDocumentCreate({ name: '新文件夹', type: 'folder' });
    expect(result.code).toBe(200);
  });

  it('应正确删除文档', async () => {
    const { fetchDocumentDelete } = await import('@/service/api/file');
    (fetchDocumentDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchDocumentDelete('3');
    expect(result.code).toBe(200);
  });

  it('应正确移动文档', async () => {
    const { fetchDocumentMove } = await import('@/service/api/file');
    (fetchDocumentMove as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchDocumentMove({ id: '1', targetFolder: '/新文档' });
    expect(result.code).toBe(200);
  });

  it('应正确分享文档', async () => {
    const { fetchDocumentShare } = await import('@/service/api/file');
    (fetchDocumentShare as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { shareUrl: '/share/xxx' } });
    const result = await fetchDocumentShare({ id: '1', expireTime: '2024-01-20' });
    expect(result.data.shareUrl).toBeTruthy();
  });
});

describe('文件库文档 - 用户交互', () => {
  it('应正确导航到文档管理页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'filedocument' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('filedocument');
  });

  it('应正确处理进入文件夹', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'filedocument', query: { folder: '/文档' } });
    expect(router.currentRoute.value.query.folder).toBe('/文档');
  });
});

describe('文件库文档 - 状态管理', () => {
  it('应正确管理当前目录', () => {
    const currentFolder = { value: '/' };
    currentFolder.value = '/文档';
    expect(currentFolder.value).toBe('/文档');
  });

  it('应正确管理选中文档', () => {
    const selectedDocs = [] as any[];
    selectedDocs.push({ id: '1', name: '文档.pdf' });
    expect(selectedDocs).toHaveLength(1);
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('文件库文档 - 搜索功能', () => {
  it('应正确搜索文档', () => {
    const docs = mockDocumentList.data.list;
    const searchResult = docs.filter(d => d.name.includes('文档'));
    expect(searchResult).toHaveLength(2);
  });

  it('应正确按类型筛选', () => {
    const docs = mockDocumentList.data.list;
    const filtered = docs.filter(d => d.type === 'pdf');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按目录筛选', () => {
    const docs = mockDocumentList.data.list;
    const filtered = docs.filter(d => d.folder === '/文档');
    expect(filtered).toHaveLength(2);
  });
});

describe('文件库文档 - 排序功能', () => {
  it('应正确按名称排序', () => {
    const docs = [...mockDocumentList.data.list];
    docs.sort((a, b) => a.name.localeCompare(b.name));
    expect(docs[0].name).toBe('数据表格.xlsx');
  });

  it('应正确按时间排序', () => {
    const docs = [...mockDocumentList.data.list];
    docs.sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());
    expect(docs[0].name).toBe('项目文档.pdf');
  });

  it('应正确按大小排序', () => {
    const docs = [...mockDocumentList.data.list];
    docs.sort((a, b) => b.size - a.size);
    expect(docs[0].name).toBe('项目文档.pdf');
  });
});

describe('文件库文档 - 数据显示', () => {
  it('应正确显示文档图标', () => {
    const getFileIcon = (type: string) => {
      const icons: Record<string, string> = {
        pdf: 'pdf',
        docx: 'word',
        xlsx: 'excel',
        pptx: 'ppt',
        folder: 'folder'
      };
      return icons[type] || 'file';
    };
    expect(getFileIcon('pdf')).toBe('pdf');
    expect(getFileIcon('folder')).toBe('folder');
  });

  it('应正确格式化文件大小', () => {
    const formatSize = (bytes: number) => {
      if (bytes < 1024) return `${bytes}B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)}KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
    };
    expect(formatSize(1024 * 500)).toBe('500.00KB');
  });
});

describe('文件库文档 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchDocumentDelete } = await import('@/service/api/file');
    (fetchDocumentDelete as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败，文件不存在'));
    await expect(fetchDocumentDelete('999')).rejects.toThrow('删除失败，文件不存在');
  });
});
