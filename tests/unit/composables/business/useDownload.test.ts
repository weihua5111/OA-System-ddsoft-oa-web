/**
 * useDownload Hook 测试
 * 测试文件下载功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
vi.mock('streamsaver', () => ({
  default: {
    mitm: '/streamsaver/mitm.html?version=2.0.0',
    createWriteStream: vi.fn(() => ({
      getWriter: vi.fn(() => ({
        write: vi.fn(),
        close: vi.fn()
      }))
    }))
  }
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => 'mock-token')
  }
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: vi.fn(() => ({
    baseURL: 'https://api.example.com'
  }))
}));

vi.mock('@/utils/common', () => ({
  transformToURLSearchParams: vi.fn(params => new URLSearchParams(params).toString()),
  isNull: vi.fn(val => val === null || val === undefined)
}));

vi.mock('@/constants/common', () => ({
  errorCodeRecord: {
    401: '未授权',
    403: '禁止访问',
    500: '服务器错误',
    default: '下载失败'
  }
}));

// Mock window 对象
Object.defineProperty(window, '$loading', {
  value: {
    startLoading: vi.fn(),
    endLoading: vi.fn()
  },
  writable: true
});

Object.defineProperty(window, '$message', {
  value: {
    error: vi.fn(),
    success: vi.fn()
  },
  writable: true
});

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('useDownload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', mockFetch);
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:http://localhost/mock'),
      revokeObjectURL: vi.fn()
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useDownload hook', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      expect(download).toBeDefined();
      expect(download.oss).toBeDefined();
      expect(download.zip).toBeDefined();
      expect(download.download).toBeDefined();
    });
  });

  describe('download 方法', () => {
    it('应该使用 POST 方法调用 download', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn((name: string) => {
            if (name === 'Content-Type') return 'application/json';
            if (name === 'Download-Filename') return 'test.xlsx';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 })
      });

      await download.download('/api/export', { id: 1 }, 'test.xlsx');

      expect(mockFetch).toHaveBeenCalled();
      const fetchCall = mockFetch.mock.calls[0];
      expect(fetchCall[1].method).toBe('POST');
    });

    it('应该包含正确的请求头', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn((name: string) => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 })
      });

      await download.download('/api/export', { id: 1 }, 'test.xlsx');

      const fetchCall = mockFetch.mock.calls[0];
      expect(fetchCall[1].headers['Authorization']).toBe('Bearer mock-token');
    });

    it('响应状态非 200 时应该抛出错误', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 404,
        headers: {
          get: vi.fn(() => null)
        }
      });

      await download.download('/api/export', { id: 1 }, 'test.xlsx');

      expect(window.$message.error).toHaveBeenCalled();
    });
  });

  describe('oss 方法', () => {
    it('应该使用 GET 方法下载 OSS 文件', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn((name: string) => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 })
      });

      await download.oss(123);

      expect(mockFetch).toHaveBeenCalled();
      const fetchCall = mockFetch.mock.calls[0];
      expect(fetchCall[0]).toContain('/resource/oss/download/123');
      expect(fetchCall[1].method).toBe('GET');
    });
  });

  describe('zip 方法', () => {
    it('应该使用 GET 方法下载 ZIP 文件', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn((name: string) => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 })
      });

      await download.zip('/api/download/file.zip', 'file.zip');

      expect(mockFetch).toHaveBeenCalled();
      const fetchCall = mockFetch.mock.calls[0];
      expect(fetchCall[0]).toContain('/api/download/file.zip');
      expect(fetchCall[1].method).toBe('GET');
      expect(fetchCall[1].headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    });
  });

  describe('错误处理', () => {
    it('应该处理 JSON 错误响应', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn((name: string) => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({
          code: 401,
          msg: 'Unauthorized'
        })
      });

      await download.download('/api/export', { id: 1 }, 'test.xlsx');

      expect(window.$message.error).toHaveBeenCalled();
    });

    it('应该处理网络错误', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockRejectedValue(new Error('Network error'));

      await download.download('/api/export', { id: 1 }, 'test.xlsx');

      expect(window.$message.error).toHaveBeenCalled();
    });

    it('finally 块应该关闭加载状态', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      mockFetch.mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn((name: string) => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 })
      });

      await download.download('/api/export', { id: 1 }, 'test.xlsx');

      expect(window.$loading.endLoading).toHaveBeenCalled();
    });
  });

  describe('downloadByData', () => {
    it('应该创建 Blob 并触发下载', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockData = new ArrayBuffer(10);
      download.downloadByData(mockData, 'test.txt', 'text/plain');

      expect(window.URL.createObjectURL).toHaveBeenCalled();
    });
  });
});
