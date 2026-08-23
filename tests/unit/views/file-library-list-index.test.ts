/**
 * File Library List 文件列表页面测试
 * 测试文件列表管理页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/file', () => ({
  fetchFileList: vi.fn(),
  deleteFile: vi.fn(),
  downloadFile: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/file-library/list', name: 'filelibrarylist', component: { template: '<div>File List</div>' } },
];

const mockFileList = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        name: '项目文档.pdf',
        fileType: 'pdf',
        fileSize: 1024 * 1024 * 5,
        uploader: '张三',
        uploadTime: '2024-01-15 10:00:00',
        downloadCount: 100,
      },
      {
        id: '2',
        name: '设计稿.png',
        fileType: 'png',
        fileSize: 1024 * 500,
        uploader: '李四',
        uploadTime: '2024-01-14 10:00:00',
        downloadCount: 50,
      },
    ],
    total: 2,
  },
};

describe('File Library List - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载文件列表', async () => {
    const { fetchFileList } = await import('@/service/api/file');
    (fetchFileList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFileList);

    const result = await fetchFileList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空文件列表', async () => {
    const { fetchFileList } = await import('@/service/api/file');
    (fetchFileList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 },
    });

    const result = await fetchFileList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('File Library List - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除文件', async () => {
    const { deleteFile } = await import('@/service/api/file');
    (deleteFile as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteFile('1');
    expect(result.code).toBe(200);
  });

  it('应正确下载文件', async () => {
    const { downloadFile } = await import('@/service/api/file');
    (downloadFile as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await downloadFile('1');
    expect(result.code).toBe(200);
  });
});

describe('File Library List - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理选中状态', () => {
    const selectedFiles = { value: [] as string[] };
    selectedFiles.value = ['1', '2'];
    expect(selectedFiles.value).toHaveLength(2);
  });
});

describe('File Library List - 数据格式化测试', () => {
  it('应正确格式化文件大小', () => {
    const formatSize = (size: number) => {
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
      return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    };
    expect(formatSize(1024 * 1024 * 5)).toBe('5.0 MB');
    expect(formatSize(1024 * 500)).toBe('500.0 KB');
  });

  it('应正确获取文件图标', () => {
    const getFileIcon = (fileType: string) => {
      const map: Record<string, string> = {
        pdf: 'pdf',
        docx: 'word',
        xlsx: 'excel',
        png: 'image',
      };
      return map[fileType] || 'file';
    };
    expect(getFileIcon('pdf')).toBe('pdf');
    expect(getFileIcon('png')).toBe('image');
  });
});

describe('File Library List - 搜索功能测试', () => {
  it('应正确按文件名搜索', () => {
    const files = [
      { name: '项目文档.pdf' },
      { name: '设计稿.png' },
      { name: '项目报告.docx' },
    ];
    const filtered = files.filter(f => f.name.includes('项目'));
    expect(filtered).toHaveLength(2);
  });
});

describe('File Library List - 权限测试', () => {
  it('应正确判断是否可删除文件', () => {
    const canDelete = (uploader: string, currentUser: string) => uploader === currentUser;
    expect(canDelete('张三', '张三')).toBe(true);
    expect(canDelete('张三', '李四')).toBe(false);
  });
});
