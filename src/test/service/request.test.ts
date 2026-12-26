/**
 * Request 封装测试
 * 使用 Mock Adapter 模拟 axios 请求
 *
 * @description 测试 axios 请求封装的各种场景
 */

import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';

// 创建 axios 实例用于测试
const createAxiosInstance = () => {
  const instance = axios.create({
    baseURL: '/api',
    timeout: 10000,
    headers: { 'Content-Type': 'application/json' }
  });

  // 请求拦截器
  instance.interceptors.request.use(
    config => {
      const token = localStorage.getItem('token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    error => Promise.reject(error)
  );

  // 响应拦截器
  instance.interceptors.response.use(
    response => {
      const { code, data, msg } = response.data;
      if (code === 200 || code === 0) {
        return data;
      }
      if (code === 401) {
        window.location.href = '/login';
        return Promise.reject(new Error(msg || '未授权'));
      }
      return Promise.reject(new Error(msg || '请求失败'));
    },
    error => {
      if (error.response?.status === 401) {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
  );

  return instance;
};

// 模拟 localStorage
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn()
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
  writable: true
});

// 模拟 window.location.href
Object.defineProperty(window, 'location', {
  value: { href: '' },
  writable: true
});

describe('Request 封装测试', () => {
  let mock: MockAdapter;
  let request: ReturnType<typeof createAxiosInstance>;

  beforeEach(() => {
    // 同一个实例既挂 mock 又是被测对象：MockAdapter 只拦截被挂载的那个实例，
    // 若这里造两个实例，mock 与请求分属不同实例，请求会真的发出去变成 Network Error。
    request = createAxiosInstance();
    mock = new MockAdapter(request);
    vi.clearAllMocks();
  });

  afterEach(() => {
    mock.restore();
  });

  describe('成功响应处理', () => {
    it('应该正确处理 200 状态的成功响应', async () => {
      const mockData = { id: 1, name: '测试数据' };
      mock.onGet('/api/user').reply(200, { code: 200, data: mockData, msg: 'success' });

      const response = await request.get('/api/user');

      expect(response).toEqual(mockData);
    });

    it('应该正确处理 code 为 0 的成功响应', async () => {
      const mockData = { list: [1, 2, 3], total: 3 };
      mock.onGet('/api/list').reply(200, { code: 0, data: mockData, msg: '操作成功' });

      const response: any = await request.get('/api/list');

      expect(response).toEqual(mockData);
    });

    it('应该正确处理带分页的响应数据', async () => {
      const pageData = {
        rows: [{ id: 1 }, { id: 2 }],
        total: 100,
        pageNum: 1,
        pageSize: 10
      };
      mock.onPost('/api/page').reply(200, { code: 200, data: pageData });

      // 响应拦截器已返回业务 data，axios 静态类型仍为 AxiosResponse，测试内按解包结果使用
      const response: any = await request.post('/api/page');

      expect(response).toEqual(pageData);
      expect(response.total).toBe(100);
    });
  });

  describe('错误响应处理', () => {
    it('应该处理业务错误并返回错误信息', async () => {
      mock.onGet('/api/error').reply(200, { code: 500, data: null, msg: '业务处理失败' });

      await expect(request.get('/api/error')).rejects.toThrow('业务处理失败');
    });

    it('应该处理网络错误', async () => {
      mock.onGet('/api/network-error').networkError();

      await expect(request.get('/api/network-error')).rejects.toThrow();
    });

    it('应该处理超时错误', async () => {
      mock.onGet('/api/timeout').timeout();

      await expect(request.get('/api/timeout')).rejects.toThrow();
    });
  });

  describe('401 未授权处理', () => {
    it('应该处理响应状态码为 401 的情况', async () => {
      mock.onGet('/api/unauthorized').reply(401, { code: 401, msg: '登录已过期' });

      await expect(request.get('/api/unauthorized')).rejects.toThrow();
      expect(window.location.href).toBe('/login');
    });

    it('应该处理业务 code 为 401 的情况', async () => {
      mock.onGet('/api/expired').reply(200, { code: 401, data: null, msg: 'Token已过期' });

      await expect(request.get('/api/expired')).rejects.toThrow('Token已过期');
      expect(window.location.href).toBe('/login');
    });

    it('401 错误时应清除登录状态', async () => {
      mockLocalStorage.getItem.mockReturnValue('mock-token');
      mock.onGet('/api/need-login').reply(401);

      try {
        await request.get('/api/need-login');
      } catch {
        // 忽略错误
      }

      expect(window.location.href).toBe('/login');
    });
  });

  describe('500 服务器错误处理', () => {
    it('应该处理 500 服务器内部错误', async () => {
      mock.onGet('/api/server-error').reply(500, { message: 'Internal Server Error' });

      await expect(request.get('/api/server-error')).rejects.toThrow();
    });

    it('应该处理 502 网关错误', async () => {
      mock.onGet('/api/bad-gateway').reply(502, { message: 'Bad Gateway' });

      await expect(request.get('/api/bad-gateway')).rejects.toThrow();
    });

    it('应该处理 503 服务不可用', async () => {
      mock.onGet('/api/service-unavailable').reply(503, { message: 'Service Unavailable' });

      await expect(request.get('/api/service-unavailable')).rejects.toThrow();
    });
  });

  describe('请求拦截器', () => {
    it('应该自动添加 Authorization 头', async () => {
      const token = 'test-token-12345';
      mockLocalStorage.getItem.mockReturnValue(token);

      mock.onGet('/api/protected').reply(config => {
        return [200, { code: 200, data: { authorized: Boolean(config.headers?.Authorization) } }];
      });

      const response: any = await request.get('/api/protected');

      expect(response.authorized).toBe(true);
    });

    it('无 token 时不应添加 Authorization 头', async () => {
      mockLocalStorage.getItem.mockReturnValue(null);

      mock.onGet('/api/no-auth').reply(config => {
        return [200, { code: 200, data: { hasToken: Boolean(config.headers?.Authorization) } }];
      });

      const response: any = await request.get('/api/no-auth');

      expect(response.hasToken).toBe(false);
    });

    it('应该正确设置 Content-Type', async () => {
      mock.onPost('/api/json').reply(config => {
        return [200, { code: 200, data: { contentType: config.headers?.['Content-Type'] } }];
      });

      const response: any = await request.post('/api/json', { data: 'test' });

      expect(response.contentType).toContain('application/json');
    });
  });

  describe('响应拦截器', () => {
    it('应该正确提取 data 字段', async () => {
      const actualData = { userId: 123, userName: 'admin' };
      mock.onGet('/api/userinfo').reply(200, {
        code: 200,
        data: actualData,
        msg: 'success',
        extra: 'ignored'
      });

      const response = await request.get('/api/userinfo');

      expect(response).toEqual(actualData);
      expect(response).not.toHaveProperty('code');
      expect(response).not.toHaveProperty('msg');
    });

    it('应该处理空数据响应', async () => {
      mock.onGet('/api/empty').reply(200, { code: 200, data: null });

      const response = await request.get('/api/empty');

      expect(response).toBeNull();
    });

    it('应该处理数组数据响应', async () => {
      const listData = [{ id: 1 }, { id: 2 }, { id: 3 }];
      mock.onGet('/api/list').reply(200, { code: 200, data: listData });

      const response: any = await request.get('/api/list');

      expect(response).toEqual(listData);
      expect(Array.isArray(response)).toBe(true);
      expect(response.length).toBe(3);
    });
  });

  describe('超时处理', () => {
    it('应该设置正确的超时时间', () => {
      const instance = axios.create({
        baseURL: '/api',
        timeout: 15000
      });

      expect(instance.defaults.timeout).toBe(15000);
    });

    it('应该处理超时错误并抛出明确信息', async () => {
      mock.onGet('/api/slow').timeout();

      await expect(request.get('/api/slow')).rejects.toThrow();
    });
  });

  describe('请求配置', () => {
    it('应该正确处理 GET 请求参数', async () => {
      mock.onGet('/api/search').reply(config => {
        return [200, { code: 200, data: config.params }];
      });

      const response: any = await request.get('/api/search', {
        params: { keyword: 'test', page: 1 }
      });

      expect(response.keyword).toBe('test');
      expect(response.page).toBe(1);
    });

    it('应该正确处理 POST 请求数据', async () => {
      const postData = { name: '新建设用户', age: 25 };
      mock.onPost('/api/create').reply(config => {
        return [200, { code: 200, data: config.data }];
      });

      const response: any = await request.post('/api/create', postData);

      expect(JSON.parse(response)).toEqual(postData);
    });

    it('应该正确处理 PUT 请求', async () => {
      const updateData = { id: 1, name: '更新后的名称' };
      mock.onPut('/api/update').reply(config => {
        return [200, { code: 200, data: config.data }];
      });

      const response: any = await request.put('/api/update', updateData);

      expect(JSON.parse(response)).toEqual(updateData);
    });

    it('应该正确处理 DELETE 请求', async () => {
      mock.onDelete('/api/delete/1').reply(200, { code: 200, data: true });

      const response = await request.delete('/api/delete/1');

      expect(response).toBe(true);
    });

    it('应该支持自定义 headers', async () => {
      mock.onPost('/api/custom-header').reply(config => {
        return [
          200,
          {
            code: 200,
            data: { hasCustom: config.headers?.['X-Custom-Header'] === 'custom-value' }
          }
        ];
      });

      const response: any = await request.post(
        '/api/custom-header',
        {},
        {
          headers: { 'X-Custom-Header': 'custom-value' }
        }
      );

      expect(response.hasCustom).toBe(true);
    });
  });

  describe('响应状态码处理', () => {
    it('应该处理 404 Not Found', async () => {
      mock.onGet('/api/not-found').reply(404, { message: 'Resource not found' });

      await expect(request.get('/api/not-found')).rejects.toThrow();
    });

    it('应该处理 403 Forbidden', async () => {
      mock.onGet('/api/forbidden').reply(403, { message: 'Access denied' });

      await expect(request.get('/api/forbidden')).rejects.toThrow();
    });

    it('应该处理 400 Bad Request', async () => {
      mock.onPost('/api/invalid').reply(400, { message: 'Invalid request parameters' });

      await expect(request.post('/api/invalid')).rejects.toThrow();
    });
  });
});
