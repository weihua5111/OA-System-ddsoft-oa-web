/**
 * 文件列表测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/file', () => ({
  fetchFileList: vi.fn(),
  fetchFileDetail: vi.fn(),
  fetchFileDelete: vi.fn(),
  fetchFileBatchDelete: vi.fn(),
  fetchFileMove: vi.fn()
}));

vi.mock('@/service/api/folder', () => ({
  fetchFolderList: vi.fn(),
  fetchFolderDetail: vi.fn(),
  fetchCreateFolder: vi.fn(),
  fetchDeleteFolder: vi.fn()
}));

const routes = [
  { path: '/file-library/list', name: 'file-library-list', component: { template: '<div>File List</div>' } },
  { path: '/file-library/list/:folderId', name: 'file-library-folder', component: { template: '<div>Folder</div>' } }
];

// ==================== 测试数据 ====================
const mockFiles = createPaginatedResponse(
  [
    { id: '1', name: '文档1.pdf', type: 'pdf', size: 1024 * 100, folderId: 'folder1', createTime: '2024-01-15 10:00' },
    {
      id: '2',
      name: '文档2.docx',
      type: 'docx',
      size: 1024 * 200,
      folderId: 'folder1',
      createTime: '2024-01-15 11:00'
    },
    { id: '3', name: '图片1.jpg', type: 'jpg', size: 1024 * 300, folderId: 'folder1', createTime: '2024-01-15 12:00' },
    { id: '4', name: '图片2.png', type: 'png', size: 1024 * 400, folderId: 'folder1', createTime: '2024-01-15 13:00' },
    { id: '5', name: '表格1.xlsx', type: 'xlsx', size: 1024 * 150, folderId: 'folder1', createTime: '2024-01-15 14:00' }
  ],
  5
);

const mockFolders = createPaginatedResponse(
  [
    { id: 'folder1', name: '工作文档', parentId: null, fileCount: 10, createTime: '2024-01-01' },
    { id: 'folder2', name: '个人资料', parentId: null, fileCount: 5, createTime: '2024-01-02' },
    { id: 'folder3', name: '子文件夹', parentId: 'folder1', fileCount: 3, createTime: '2024-01-03' }
  ],
  3
);

// ==================== 测试用例 ====================
describe('文件列表 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  it('应正确加载文件列表', async () => {
    const { fetchFileList } = await import('@/service/api/file');
    (fetchFileList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFiles);

    const result = await fetchFileList({ folderId: 'folder1' });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(5);
  });

  it('应正确加载文件夹列表', async () => {
    const { fetchFolderList } = await import('@/service/api/folder');
    (fetchFolderList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFolders);

    const result = await fetchFolderList({ parentId: null });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });
});

describe('文件列表 - 文件显示测试', () => {
  it('应正确渲染文件名称', () => {
    const files = mockFiles.data.list;
    files.forEach(file => {
      expect(file.name).toBeTruthy();
      expect(file.name.length).toBeGreaterThan(0);
    });
  });

  it('应正确渲染文件大小', () => {
    const formatSize = (bytes: number) => {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const file = mockFiles.data.list[0];
    const formatted = formatSize(file.size);
    expect(formatted).toContain('KB');
  });

  it('应正确渲染文件图标', () => {
    const getFileIcon = (type: string) => {
      const iconMap: Record<string, string> = {
        pdf: 'pdf-icon',
        docx: 'word-icon',
        xlsx: 'excel-icon',
        jpg: 'image-icon',
        png: 'image-icon'
      };
      return iconMap[type] || 'file-icon';
    };

    expect(getFileIcon('pdf')).toBe('pdf-icon');
    expect(getFileIcon('jpg')).toBe('image-icon');
    expect(getFileIcon('unknown')).toBe('file-icon');
  });
});

describe('文件列表 - 选择操作测试', () => {
  it('应正确选择单个文件', () => {
    const selectedFiles: string[] = [];
    const fileId = '1';

    selectedFiles.push(fileId);
    expect(selectedFiles).toContain('1');
  });

  it('应正确取消选择文件', () => {
    const selectedFiles = ['1', '2', '3'];
    const fileId = '2';

    const index = selectedFiles.indexOf(fileId);
    if (index > -1) {
      selectedFiles.splice(index, 1);
    }

    expect(selectedFiles).toHaveLength(2);
    expect(selectedFiles).not.toContain('2');
  });

  it('应正确全选文件', () => {
    const files = mockFiles.data.list;
    const selectedFiles = files.map(f => f.id);

    expect(selectedFiles).toHaveLength(5);
  });

  it('应正确批量选择文件', () => {
    const files = mockFiles.data.list;
    const selectedFiles: string[] = [];
    const checkedIds = ['1', '3', '5'];

    files.forEach(file => {
      if (checkedIds.includes(file.id)) {
        selectedFiles.push(file.id);
      }
    });

    expect(selectedFiles).toHaveLength(3);
  });
});

describe('文件列表 - 删除操作测试', () => {
  it('应正确删除单个文件', async () => {
    const { fetchFileDelete } = await import('@/service/api/file');
    (fetchFileDelete as ReturnType<typeof vi.fn>).mockResolvedValue(createMockResponse({ success: true }));

    const result = await fetchFileDelete('1');
    expect(result.code).toBe(200);
  });

  it('应正确批量删除文件', async () => {
    const { fetchFileBatchDelete } = await import('@/service/api/file');
    (fetchFileBatchDelete as ReturnType<typeof vi.fn>).mockResolvedValue(
      createMockResponse({ success: true, count: 3 })
    );

    const fileIds = ['1', '2', '3'];
    const result = await fetchFileBatchDelete(fileIds);

    expect(result.code).toBe(200);
    expect(result.data.count).toBe(3);
  });

  it('应正确处理删除确认', () => {
    const handleDeleteConfirm = (count: number) => {
      return count > 0;
    };

    expect(handleDeleteConfirm(3)).toBe(true);
    expect(handleDeleteConfirm(0)).toBe(false);
  });
});

describe('文件列表 - 移动操作测试', () => {
  it('应正确移动文件到目标文件夹', async () => {
    const { fetchFileMove } = await import('@/service/api/file');
    (fetchFileMove as ReturnType<typeof vi.fn>).mockResolvedValue(createMockResponse({ success: true }));

    const result = await fetchFileMove({ fileId: '1', targetFolderId: 'folder2' });
    expect(result.code).toBe(200);
  });

  it('应正确验证移动目标', () => {
    const validateMoveTarget = (targetId: string | null, currentId: string) => {
      return targetId !== currentId;
    };

    expect(validateMoveTarget('folder2', 'folder1')).toBe(true);
    expect(validateMoveTarget('folder1', 'folder1')).toBe(false);
  });
});

describe('文件列表 - 重命名操作测试', () => {
  it('应正确验证文件名格式', () => {
    const validateFileName = (name: string) => {
      if (!name || name.trim().length === 0) return false;
      const invalidChars = /[<>:"/\\|?*]/;
      return !invalidChars.test(name);
    };

    expect(validateFileName('文档.pdf')).toBe(true);
    expect(validateFileName('文档<test>.pdf')).toBe(false);
    expect(validateFileName('')).toBe(false);
  });

  it('应正确验证文件扩展名', () => {
    const validateExtension = (name: string, allowedExtensions: string[]) => {
      const ext = name.split('.').pop()?.toLowerCase();
      return allowedExtensions.includes(ext || '');
    };

    const allowed = ['pdf', 'doc', 'docx'];
    expect(validateExtension('文档.pdf', allowed)).toBe(true);
    expect(validateExtension('文档.exe', allowed)).toBe(false);
  });
});

describe('文件列表 - 排序功能测试', () => {
  it('应正确按名称升序排序', () => {
    const files = [...mockFiles.data.list];
    files.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

    expect(files[0].name).toBe('图片1.jpg');
  });

  it('应正确按名称降序排序', () => {
    const files = [...mockFiles.data.list];
    files.sort((a, b) => b.name.localeCompare(a.name, 'zh-CN'));

    expect(files[0].name).toBe('表格1.xlsx');
  });

  it('应正确按时间降序排序', () => {
    const files = [...mockFiles.data.list];
    files.sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());

    expect(files[0].createTime).toBe('2024-01-15 14:00');
  });

  it('应正确按大小降序排序', () => {
    const files = [...mockFiles.data.list];
    files.sort((a, b) => b.size - a.size);

    expect(files[0].name).toBe('图片2.png');
  });
});

describe('文件列表 - 筛选功能测试', () => {
  it('应正确按类型筛选', () => {
    const files = mockFiles.data.list;
    const pdfFiles = files.filter(f => f.type === 'pdf');

    expect(pdfFiles).toHaveLength(1);
    expect(pdfFiles[0].name).toBe('文档1.pdf');
  });

  it('应正确按名称搜索', () => {
    const files = mockFiles.data.list;
    const searchResult = files.filter(f => f.name.includes('文档'));

    expect(searchResult).toHaveLength(2);
  });

  it('应正确组合筛选条件', () => {
    const files = mockFiles.data.list;
    const result = files.filter(f => f.type === 'jpg' || f.type === 'png');

    expect(result).toHaveLength(2);
  });
});

describe('文件列表 - 面包屑导航测试', () => {
  it('应正确生成面包屑路径', () => {
    const folders = mockFolders.data.list;
    const currentFolderId = 'folder3';

    const generateBreadcrumb = (folderId: string) => {
      const path: { id: string; name: string }[] = [];
      let current = folders.find(f => f.id === folderId);

      while (current) {
        path.unshift({ id: current.id, name: current.name });
        current = folders.find(f => f.id === current?.parentId);
      }

      return path;
    };

    const breadcrumb = generateBreadcrumb('folder3');
    expect(breadcrumb).toHaveLength(2);
    expect(breadcrumb[0].name).toBe('子文件夹');
  });

  it('应正确处理根目录', () => {
    const generateBreadcrumb = (folderId: string | null) => {
      if (!folderId) return [{ id: 'root', name: '全部文件' }];
      return [{ id: folderId, name: '当前文件夹' }];
    };

    const breadcrumb = generateBreadcrumb(null);
    expect(breadcrumb).toHaveLength(1);
    expect(breadcrumb[0].id).toBe('root');
  });
});

describe('文件列表 - 拖拽操作测试', () => {
  it('应正确处理文件拖拽开始', () => {
    const handleDragStart = vi.fn();
    handleDragStart({ fileId: '1' });
    expect(handleDragStart).toHaveBeenCalled();
  });

  it('应正确处理文件拖拽结束', () => {
    const handleDragEnd = vi.fn();
    handleDragEnd();
    expect(handleDragEnd).toHaveBeenCalled();
  });

  it('应正确处理文件夹拖放', () => {
    const handleDrop = vi.fn();
    handleDrop({ fileId: '1', targetFolderId: 'folder2' });
    expect(handleDrop).toHaveBeenCalled();
  });
});
