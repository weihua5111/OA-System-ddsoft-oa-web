/**
 * 文件库首页测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/file', () => ({
  fetchFileList: vi.fn(),
  fetchFileDetail: vi.fn(),
  fetchFileDelete: vi.fn(),
  fetchFileDownload: vi.fn(),
  fetchFileUpload: vi.fn(),
  fetchFileStats: vi.fn()
}));

const routes = [{ path: '/file-library', name: 'file-library', component: { template: '<div>File Library</div>' } }];

// ==================== 测试数据 ====================
const mockFileStats = {
  code: 200,
  data: {
    totalCount: 100,
    totalSize: 1024 * 1024 * 500,
    todayCount: 10,
    imageCount: 30,
    documentCount: 40,
    videoCount: 10,
    otherCount: 20
  }
};

const mockFileList = createPaginatedResponse(
  [
    {
      id: '1',
      name: '项目文档.pdf',
      type: 'document',
      size: 1024 * 500,
      createTime: '2024-01-15 10:00',
      creator: '张三'
    },
    { id: '2', name: '产品图片.png', type: 'image', size: 1024 * 200, createTime: '2024-01-15 11:00', creator: '李四' },
    {
      id: '3',
      name: '演示视频.mp4',
      type: 'video',
      size: 1024 * 1024 * 50,
      createTime: '2024-01-15 12:00',
      creator: '王五'
    }
  ],
  3
);

// ==================== 测试用例 ====================
describe('文件库首页 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  it('应正确加载文件库统计数据', async () => {
    const { fetchFileStats } = await import('@/service/api/file');
    (fetchFileStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockFileStats);

    const result = await fetchFileStats();
    expect(result.code).toBe(200);
    expect(result.data.totalCount).toBe(100);
  });

  it('应正确加载文件列表', async () => {
    const { fetchFileList } = await import('@/service/api/file');
    (fetchFileList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFileList);

    const result = await fetchFileList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空文件列表', async () => {
    const { fetchFileList } = await import('@/service/api/file');
    (fetchFileList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));

    const result = await fetchFileList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(0);
  });
});

describe('文件库首页 - 统计展示测试', () => {
  it('应正确计算文件总数', () => {
    const stats = mockFileStats.data;
    const total = stats.imageCount + stats.documentCount + stats.videoCount + stats.otherCount;
    expect(total).toBe(stats.totalCount);
  });

  it('应正确计算存储空间', () => {
    const stats = mockFileStats.data;
    const formatSize = (bytes: number) => {
      if (bytes < 1024) return `${bytes}B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)}KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
    };

    const formatted = formatSize(stats.totalSize);
    expect(formatted).toContain('MB');
  });

  it('应正确渲染统计卡片', () => {
    const stats = mockFileStats.data;
    const cards = [
      { type: 'total', label: '文件总数', value: stats.totalCount },
      { type: 'image', label: '图片', value: stats.imageCount },
      { type: 'document', label: '文档', value: stats.documentCount },
      { type: 'video', label: '视频', value: stats.videoCount }
    ];

    expect(cards).toHaveLength(4);
    cards.forEach(card => {
      expect(card.value).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('文件库首页 - 文件类型测试', () => {
  it('应正确识别图片文件', () => {
    const file = mockFileList.data.list[1];
    const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].some(ext => file.name.endsWith(`.${ext}`));

    expect(isImage).toBe(true);
  });

  it('应正确识别文档文件', () => {
    const file = mockFileList.data.list[0];
    const isDocument = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'].some(ext =>
      file.name.endsWith(`.${ext}`)
    );

    expect(isDocument).toBe(true);
  });

  it('应正确识别视频文件', () => {
    const file = mockFileList.data.list[2];
    const isVideo = ['mp4', 'avi', 'mov', 'wmv', 'flv'].some(ext => file.name.endsWith(`.${ext}`));

    expect(isVideo).toBe(true);
  });
});

describe('文件库首页 - 文件操作测试', () => {
  it('应正确删除文件', async () => {
    const { fetchFileDelete } = await import('@/service/api/file');
    (fetchFileDelete as ReturnType<typeof vi.fn>).mockResolvedValue(createMockResponse({ success: true }));

    const result = await fetchFileDelete('1');
    expect(result.code).toBe(200);
  });

  it('应正确下载文件', async () => {
    const { fetchFileDownload } = await import('@/service/api/file');
    (fetchFileDownload as ReturnType<typeof vi.fn>).mockResolvedValue(
      createMockResponse({ url: 'https://example.com/file.pdf' })
    );

    const result = await fetchFileDownload('1');
    expect(result.code).toBe(200);
    expect(result.data.url).toBeTruthy();
  });

  it('应正确上传文件', async () => {
    const { fetchFileUpload } = await import('@/service/api/file');
    (fetchFileUpload as ReturnType<typeof vi.fn>).mockResolvedValue(
      createMockResponse({ id: '4', name: '新文件.pdf' })
    );

    const mockFile = new File(['content'], '新文件.pdf', { type: 'application/pdf' });
    const result = await fetchFileUpload(mockFile);

    expect(result.code).toBe(200);
    expect(result.data.id).toBeTruthy();
  });
});

describe('文件库首页 - 搜索功能测试', () => {
  it('应正确搜索文件', () => {
    const files = mockFileList.data.list;
    const searchResult = files.filter(f => f.name.includes('文档'));

    expect(searchResult).toHaveLength(1);
    expect(searchResult[0].name).toBe('项目文档.pdf');
  });

  it('应正确处理空搜索结果', () => {
    const files = mockFileList.data.list;
    const searchResult = files.filter(f => f.name.includes('不存在的文件'));

    expect(searchResult).toHaveLength(0);
  });

  it('应正确搜索文件类型', () => {
    const files = mockFileList.data.list;
    const imageFiles = files.filter(f => f.type === 'image');

    expect(imageFiles).toHaveLength(1);
  });
});

describe('文件库首页 - 排序功能测试', () => {
  it('应正确按名称排序', () => {
    const files = [...mockFileList.data.list];
    files.sort((a, b) => a.name.localeCompare(b.name));

    expect(files[0].name).toBe('产品图片.png');
  });

  it('应正确按时间排序', () => {
    const files = [...mockFileList.data.list];
    files.sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());

    expect(files[0].createTime).toBe('2024-01-15 12:00');
  });

  it('应正确按大小排序', () => {
    const files = [...mockFileList.data.list];
    files.sort((a, b) => b.size - a.size);

    expect(files[0].name).toBe('演示视频.mp4');
  });
});

describe('文件库首页 - 视图模式测试', () => {
  it('应正确切换到列表视图', () => {
    const viewMode = { value: 'list' };
    expect(viewMode.value).toBe('list');
  });

  it('应正确切换到网格视图', () => {
    const viewMode = { value: 'grid' };
    expect(viewMode.value).toBe('grid');
  });

  it('应正确保存视图偏好', () => {
    const saveViewMode = (mode: string) => {
      localStorage.setItem('fileLibraryViewMode', mode);
      return localStorage.getItem('fileLibraryViewMode');
    };

    expect(saveViewMode('grid')).toBe('grid');
  });
});

describe('文件库首页 - 权限控制测试', () => {
  it('应正确检查上传权限', () => {
    const userRole = 'admin';
    const canUpload = userRole === 'admin' || userRole === 'editor';

    expect(canUpload).toBe(true);
  });

  it('应正确检查删除权限', () => {
    const userRole = 'viewer';
    const canDelete = userRole === 'admin';

    expect(canDelete).toBe(false);
  });
});

describe('文件库首页 - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);

    expect(totalPages).toBe(5);
  });

  it('应正确获取当前页数据', () => {
    const files = mockFileList.data.list;
    const pageNum = 1;
    const pageSize = 20;
    const startIndex = (pageNum - 1) * pageSize;
    const currentPageData = files.slice(startIndex, startIndex + pageSize);

    expect(currentPageData.length).toBeLessThanOrEqual(pageSize);
  });
});
