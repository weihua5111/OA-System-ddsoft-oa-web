/**
 * useDownload Hook 测试
 * 测试文件下载功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock StreamSaver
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

// Mock 依赖
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(key => {
      if (key === 'token') return 'mock-token';
      return null;
    })
  }
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: vi.fn(() => ({ baseURL: 'https://api.example.com' }))
}));

vi.mock('@/utils/common', () => ({
  transformToURLSearchParams: vi.fn(params => new URLSearchParams(params).toString())
}));

vi.mock('@/constants/common', () => ({
  errorCodeRecord: {
    200: 'Success',
    500: 'Server error',
    default: 'Unknown error'
  }
}));

describe('useDownload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('$loading', {
      startLoading: vi.fn(),
      endLoading: vi.fn()
    });
    vi.stubGlobal('$message', {
      success: vi.fn(),
      error: vi.fn()
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该正确初始化 download hook', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      expect(download).toBeDefined();
      expect(download.download).toBeDefined();
      expect(download.oss).toBeDefined();
      expect(download.zip).toBeDefined();
    });
  });

  describe('downloadByData', () => {
    it('应该创建 blob 并触发下载', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click', 'get');
      vi.spyOn(document, 'createElement').mockReturnValue({
        style: {},
        href: '',
        download: '',
        setAttribute: vi.fn(),
        click: clickSpy
      } as any);

      download.downloadByData('test content', 'test.txt', 'text/plain');

      expect(clickSpy).toHaveBeenCalled();
    });
  });

  describe('downloadByStream', () => {
    it('应该使用 StreamSaver 流式下载', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockStream = {
        pipeTo: vi.fn().mockResolvedValue(undefined),
        getReader: vi.fn()
      };

      const mockWriter = {
        write: vi.fn(),
        close: vi.fn()
      };

      vi.stubGlobal(
        'WritableStream',
        class {
          constructor() {
            return {
              getWriter: () => mockWriter
            };
          }
        }
      );

      await download.downloadByStream(mockStream as any, 'test.pdf', 1024);

      expect(mockStream.pipeTo).toHaveBeenCalled();
    });

    it('应该处理降级情况', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockReader = {
        read: vi
          .fn()
          .mockResolvedValueOnce({ done: false, value: new Uint8Array([1, 2, 3]) })
          .mockResolvedValueOnce({ done: true })
      };

      const mockStream = {
        pipeTo: null,
        getReader: () => mockReader
      };

      const mockWriter = {
        write: vi.fn(),
        close: vi.fn()
      };

      vi.stubGlobal('WritableStream', undefined);

      await download.downloadByStream(mockStream as any, 'test.pdf', 1024);
    });
  });

  describe('handleResponse', () => {
    it('应该处理 JSON 错误响应', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockResponse = {
        headers: {
          get: vi.fn(name => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        }
      };

      await expect(download.handleResponse(mockResponse as any)).rejects.toThrow('Success');
    });
  });

  describe('download', () => {
    it('应该调用 executeDownload', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockFetch = vi.fn().mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn(name => {
            if (name === 'Content-Type') return 'application/json';
            if (name === 'Download-Filename') return 'test.xlsx';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 }),
        body: null
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.download('/api/download', { id: 1 }, 'test.xlsx');

      expect(mockFetch).toHaveBeenCalled();
    });

    it('POST 请求应该正确设置 body', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      let capturedBody: any;
      const mockFetch = vi.fn().mockImplementation((url, options) => {
        capturedBody = options?.body;
        return Promise.resolve({
          status: 200,
          headers: {
            get: vi.fn(name => {
              if (name === 'Content-Type') return 'application/json';
              return null;
            })
          },
          json: vi.fn().mockResolvedValue({ code: 200 }),
          body: null
        });
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.download('/api/download', { id: 1, name: 'test' }, 'test.xlsx');

      expect(capturedBody).toBeDefined();
    });
  });

  describe('oss', () => {
    it('应该下载 OSS 文件', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockFetch = vi.fn().mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn(name => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 }),
        body: null
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.oss(123);

      expect(mockFetch).toHaveBeenCalled();
    });
  });

  describe('zip', () => {
    it('应该下载 ZIP 文件', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockFetch = vi.fn().mockResolvedValue({
        status: 200,
        headers: {
          get: vi.fn(name => {
            if (name === 'Content-Type') return 'application/json';
            return null;
          })
        },
        json: vi.fn().mockResolvedValue({ code: 200 }),
        body: null
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.zip('/api/download/file.zip', 'archive.zip');

      expect(mockFetch).toHaveBeenCalled();
    });
  });

  describe('错误处理', () => {
    it('应该处理非 200 响应', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockFetch = vi.fn().mockResolvedValue({
        status: 404,
        headers: {
          get: vi.fn(() => null)
        }
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.download('/api/download', {}, 'test.xlsx');

      expect(vi.mocked(window.$message?.error)).toHaveBeenCalled();
    });

    it('应该处理网络错误', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const mockFetch = vi.fn().mockRejectedValue(new Error('Network error'));
      vi.stubGlobal('fetch', mockFetch);

      await download.download('/api/download', {}, 'test.xlsx');

      expect(vi.mocked(window.$message?.error)).toHaveBeenCalled();
    });
  });

  describe('executeDownload', () => {
    it('应该生成带时间戳的 URL', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      let capturedUrl = '';
      const mockFetch = vi.fn().mockImplementation(url => {
        capturedUrl = url;
        return Promise.resolve({
          status: 200,
          headers: {
            get: vi.fn(name => {
              if (name === 'Content-Type') return 'application/json';
              return null;
            })
          },
          json: vi.fn().mockResolvedValue({ code: 200 }),
          body: null
        });
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.download('/api/download', {}, 'test.xlsx');

      expect(capturedUrl).toContain('t=');
    });

    it('应该正确拼接查询参数', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      let capturedUrl = '';
      const mockFetch = vi.fn().mockImplementation(url => {
        capturedUrl = url;
        return Promise.resolve({
          status: 200,
          headers: {
            get: vi.fn(name => {
              if (name === 'Content-Type') return 'application/json';
              return null;
            })
          },
          json: vi.fn().mockResolvedValue({ code: 200 }),
          body: null
        });
      });
      vi.stubGlobal('fetch', mockFetch);

      await download.download('/api/download?existing=param', {}, 'test.xlsx');

      expect(capturedUrl).toContain('&t=');
    });
  });

  describe('getCommonHeaders', () => {
    it('应该包含正确的请求头', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const headers = download.getCommonHeaders();

      expect(headers).toHaveProperty('Authorization');
      expect(headers).toHaveProperty('clientid');
      expect(headers).toHaveProperty('Content-Type');
      expect(headers.Authorization).toBe('Bearer mock-token');
    });

    it('应该支持自定义 Content-Type', async () => {
      const { useDownload } = await import('@/hooks/business/download');
      const download = useDownload();

      const headers = download.getCommonHeaders('application/json');

      expect(headers['Content-Type']).toBe('application/json');
    });
  });
});
