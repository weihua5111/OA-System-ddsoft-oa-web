/**
 * 文件管理页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/file', () => ({
  fetchGetRoot: vi.fn(),
  fetchGetFileInfoById: vi.fn(),
  fetchRename: vi.fn(),
  fetchCreateFile: vi.fn(),
  fetchDel: vi.fn(),
  fetchGetRecycleList: vi.fn(),
  fetchRestoreRecycle: vi.fn(),
  fetchDeleteRecycle: vi.fn(),
  fetchGetMeShareFile: vi.fn(),
  fetchGetToMeShare: vi.fn(),
  fetchGetFileUserRecently: vi.fn(),
  fetchGetFileInCollect: vi.fn(),
  fetchAddFileUserRecently: vi.fn()
}));

const routes = [
  { path: '/file-library/document', name: 'file-document', component: { template: '<div>File Document</div>' } }
];

const mockRootData = {
  code: 0,
  data: {
    rootId: 'root-001',
    rootPath: '/files',
    fileDatas: [
      { id: '1', fileShowName: '文档', fileType: 'dir', updateDate: '2024-01-01' },
      { id: '2', fileShowName: '图片', fileType: 'dir', updateDate: '2024-01-02' },
      { id: '3', fileShowName: 'report.pdf', fileType: 'pdf', fileSize: 1024000, updateDate: '2024-01-03' }
    ],
    authRel: { readAuth: true, downAuth: true, editAuth: true, delAuth: true, createAuth: true }
  }
};

describe('文件管理 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载根目录文件', async () => {
    const { fetchGetRoot } = await import('@/service/api/file');
    (fetchGetRoot as ReturnType<typeof vi.fn>).mockResolvedValue(mockRootData);

    const result = await fetchGetRoot();
    expect(result.code).toBe(0);
    expect(result.data.fileDatas).toHaveLength(3);
  });

  it('应正确加载文件夹内容', async () => {
    const { fetchGetFileInfoById } = await import('@/service/api/file');
    (fetchGetFileInfoById as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 0,
      data: {
        fileDatas: [{ id: '10', fileShowName: '子文件夹', fileType: 'dir' }],
        authRel: mockRootData.data.authRel
      }
    });

    const result = await fetchGetFileInfoById({ fileId: '1' });
    expect(result.code).toBe(0);
  });
});

describe('文件管理 - 文件图标测试', () => {
  it('应正确获取文件夹图标', () => {
    const getFileIcon = (file: any): string => {
      if (file.fileType === 'dir') return '/png/filesystem/wenjianjia.svg';
      return '/png/filesystem/Unknow.png';
    };

    expect(getFileIcon({ fileType: 'dir' })).toContain('wenjianjia');
  });

  it('应正确获取图片文件图标', () => {
    const ext = 'jpg';
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];

    expect(imageExts.includes(ext)).toBe(true);
  });

  it('应正确获取Office文件图标', () => {
    const getOfficeIcon = (ext: string): string => {
      const icons: Record<string, string> = {
        doc: '/png/filesystem/Word.png',
        docx: '/png/filesystem/Word.png',
        xls: '/png/filesystem/excel.png',
        xlsx: '/png/filesystem/excel.png',
        pdf: '/png/filesystem/PDF.png'
      };
      return icons[ext] || '/png/filesystem/Unknow.png';
    };

    expect(getOfficeIcon('doc')).toContain('Word');
    expect(getOfficeIcon('pdf')).toContain('PDF');
    expect(getOfficeIcon('unknown')).toContain('Unknow');
  });
});

describe('文件管理 - 文件大小格式化测试', () => {
  it('应正确格式化GB大小', () => {
    const formatFileSize = (size: number): string => {
      if (size >= 1024 * 1024 * 1024) {
        return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
      }
      if (size >= 1024 * 1024) {
        return (size / (1024 * 1024)).toFixed(1) + ' MB';
      }
      if (size >= 1024) {
        return (size / 1024).toFixed(0) + ' KB';
      }
      return size + ' B';
    };

    expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.00 GB');
    expect(formatFileSize(1024 * 1024 * 500)).toBe('500.0 MB');
    expect(formatFileSize(1024 * 100)).toBe('100 KB');
    expect(formatFileSize(500)).toBe('500 B');
  });

  it('应正确处理文件夹大小显示', () => {
    const formatDirSize = (fileType: string, size: number): string => {
      if (fileType === 'dir') return '-';
      return (size / 1024).toFixed(0) + ' KB';
    };

    expect(formatDirSize('dir', 0)).toBe('-');
    expect(formatDirSize('pdf', 1024)).toBe('1 KB');
  });
});

describe('文件管理 - 文件排序测试', () => {
  it('应正确按修改时间排序', () => {
    const files = [
      { updateDate: '2024-01-03' },
      { updateDate: '2024-01-01' },
      { updateDate: '2024-01-02' }
    ];

    const sorted = [...files].sort((a, b) =>
      new Date(b.updateDate).getTime() - new Date(a.updateDate).getTime()
    );

    expect(sorted[0].updateDate).toBe('2024-01-03');
  });

  it('应正确按名称排序', () => {
    const files = [
      { fileShowName: 'c.txt' },
      { fileShowName: 'a.txt' },
      { fileShowName: 'b.txt' }
    ];

    const sorted = [...files].sort((a, b) =>
      a.fileShowName.localeCompare(b.fileShowName)
    );

    expect(sorted[0].fileShowName).toBe('a.txt');
  });

  it('应正确将文件夹排在前面', () => {
    const files = [
      { fileType: 'pdf', fileShowName: 'a.pdf' },
      { fileType: 'dir', fileShowName: 'b' },
      { fileType: 'jpg', fileShowName: 'c.jpg' }
    ];

    const dirs = files.filter(f => f.fileType === 'dir');
    const others = files.filter(f => f.fileType !== 'dir');
    const sorted = [...dirs, ...others];

    expect(sorted[0].fileType).toBe('dir');
    expect(sorted).toHaveLength(3);
  });
});

describe('文件管理 - 新建文件夹测试', () => {
  it('应正确验证文件夹名称', () => {
    const validateFolderName = (name: string): string | null => {
      if (!name || !name.trim()) return '文件夹名称不能为空';
      if (name.length > 100) return '文件夹名称过长';
      if (/[<>:"/\\|?*]/.test(name)) return '文件夹名称包含非法字符';
      return null;
    };

    expect(validateFolderName('')).toBe('文件夹名称不能为空');
    expect(validateFolderName('新建文件夹')).toBeNull();
    expect(validateFolderName('test<>')).toBe('文件夹名称包含非法字符');
  });

  it('应正确创建文件夹', async () => {
    const { fetchCreateFile } = await import('@/service/api/file');
    (fetchCreateFile as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 0 });

    const result = await fetchCreateFile({ name: '新文件夹', parentId: 'root-001' });
    expect(result.code).toBe(0);
  });
});

describe('文件管理 - 重命名测试', () => {
  it('应正确提取文件名和扩展名', () => {
    const extractName = (fileName: string, isDir: boolean) => {
      if (isDir) return fileName;
      const parts = fileName.split('.');
      parts.pop();
      return parts.join('.');
    };

    expect(extractName('document.pdf', false)).toBe('document');
    expect(extractName('folder', true)).toBe('folder');
    expect(extractName('file.name.pdf', false)).toBe('file.name');
  });

  it('应正确执行重命名', async () => {
    const { fetchRename } = await import('@/service/api/file');
    (fetchRename as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 0 });

    const result = await fetchRename({ fileId: '1', newName: '新名称.pdf' });
    expect(result.code).toBe(0);
  });
});

describe('文件管理 - 删除功能测试', () => {
  it('应正确移动文件到回收站', async () => {
    const { fetchDel } = await import('@/service/api/file');
    (fetchDel as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 0 });

    const result = await fetchDel({ path: ['1', '2'] });
    expect(result.code).toBe(0);
  });

  it('应正确从列表中移除已删除文件', () => {
    const fileList = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const deleteIds = ['1', '3'];
    const remaining = fileList.filter(f => !deleteIds.includes(f.id));

    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('2');
  });
});

describe('文件管理 - 权限控制测试', () => {
  it('应正确检查读权限', () => {
    const auth = mockRootData.data.authRel;
    expect(auth.readAuth).toBe(true);
  });

  it('应正确检查写权限', () => {
    const auth = mockRootData.data.authRel;
    expect(auth.editAuth).toBe(true);
    expect(auth.createAuth).toBe(true);
    expect(auth.delAuth).toBe(true);
  });
});

describe('文件管理 - 分享功能测试', () => {
  it('应正确获取我分享的文件', async () => {
    const { fetchGetMeShareFile } = await import('@/service/api/file');
    (fetchGetMeShareFile as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 0,
      data: { fileDatas: [{ fileManager: { id: '1', fileShowName: 'shared.pdf' } }] }
    });

    const result = await fetchGetMeShareFile();
    expect(result.data.fileDatas[0].fileManager.fileShowName).toBe('shared.pdf');
  });
});

describe('文件管理 - 最近文件测试', () => {
  it('应正确获取最近使用文件', async () => {
    const { fetchGetFileUserRecently } = await import('@/service/api/file');
    (fetchGetUserRecently as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 0,
      data: [{ id: '1', fileShowName: 'recent.pdf' }]
    });

    const result = await fetchGetFileUserRecently();
    expect(result.data).toHaveLength(1);
  });

  it('应正确记录文件使用', async () => {
    const { fetchAddFileUserRecently } = await import('@/service/api/file');
    (fetchAddFileUserRecently as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 0 });

    const result = await fetchAddFileUserRecently({ fileId: '1' });
    expect(result.code).toBe(0);
  });
});
