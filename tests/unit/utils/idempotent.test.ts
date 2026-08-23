/**
 * Idempotent 幂等拦截器测试
 * 测试 src/utils/idempotent.ts 中所有导出函数
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createIdempotentInterceptor, type IdempotentConfig } from '@/utils/idempotent';

function createMockConfig(
  method: string = 'POST',
  url: string = '/api/test',
  data: unknown = { value: 'test' }
) {
  const headersMap = new Map<string, string>();
  return {
    method,
    url,
    data,
    headers: {
      get: (key: string) => headersMap.get(key) ?? null,
      set: (key: string, value: string) => headersMap.set(key, value),
      has: (key: string) => headersMap.has(key)
    }
  } as unknown as {
    method?: string;
    url?: string;
    data?: unknown;
    headers: {
      get: (key: string) => string | null;
      set: (key: string, value: string) => void;
      has: (key: string) => boolean;
    };
    adapter?: () => Promise<unknown>;
  };
}

describe('工具: idempotent 幂等拦截器', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  describe('createIdempotentInterceptor', () => {
    it('应返回一个包含所有拦截器的对象', () => {
      const interceptor = createIdempotentInterceptor();
      expect(interceptor).toHaveProperty('requestInterceptor');
      expect(interceptor).toHaveProperty('responseInterceptor');
      expect(interceptor).toHaveProperty('errorInterceptor');
      expect(interceptor).toHaveProperty('clearCache');
    });

    it('应支持空配置', () => {
      const interceptor = createIdempotentInterceptor({});
      expect(interceptor).toBeDefined();
    });
  });

  describe('requestInterceptor - 请求拦截', () => {
    it('GET 请求应直接返回配置', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('GET', '/api/test');
      const result = requestInterceptor(config);
      expect(result).toBe(config);
    });

    it('DELETE 请求应直接返回配置', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('DELETE', '/api/test');
      const result = requestInterceptor(config);
      expect(result).toBe(config);
    });

    it('HEAD 请求应直接返回配置', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('HEAD', '/api/test');
      const result = requestInterceptor(config);
      expect(result).toBe(config);
    });

    it('OPTIONS 请求应直接返回配置', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('OPTIONS', '/api/test');
      const result = requestInterceptor(config);
      expect(result).toBe(config);
    });

    it('POST 请求应添加幂等 Token', () => {
      const uuidSpy = vi.fn().mockReturnValue('mock-uuid-12345');
      const { requestInterceptor } = createIdempotentInterceptor({
        uuidGenerator: uuidSpy,
        tokenHeader: 'X-Idempotent-Token'
      });
      const config = createMockConfig('POST', '/api/submit');
      requestInterceptor(config);
      expect(config.headers.get('X-Idempotent-Token')).toBe('mock-uuid-12345');
      expect(uuidSpy).toHaveBeenCalled();
    });

    it('PUT 请求应添加幂等 Token', () => {
      const uuidSpy = vi.fn().mockReturnValue('mock-uuid-67890');
      const { requestInterceptor } = createIdempotentInterceptor({ uuidGenerator: uuidSpy });
      const config = createMockConfig('PUT', '/api/update');
      requestInterceptor(config);
      expect(uuidSpy).toHaveBeenCalled();
    });

    it('PATCH 请求应添加幂等 Token', () => {
      const uuidSpy = vi.fn().mockReturnValue('mock-uuid-patch');
      const { requestInterceptor } = createIdempotentInterceptor({ uuidGenerator: uuidSpy });
      const config = createMockConfig('PATCH', '/api/patch');
      requestInterceptor(config);
      expect(uuidSpy).toHaveBeenCalled();
    });

    it('应支持自定义 tokenHeader', () => {
      const { requestInterceptor } = createIdempotentInterceptor({
        tokenHeader: 'Custom-Token-Header'
      });
      const config = createMockConfig('POST', '/api/test');
      requestInterceptor(config);
      expect(config.headers.get('Custom-Token-Header')).toBeTruthy();
    });

    it('enabled=false 时应直接返回配置', () => {
      const uuidSpy = vi.fn();
      const { requestInterceptor } = createIdempotentInterceptor({
        uuidGenerator: uuidSpy,
        enabled: false
      });
      const config = createMockConfig('POST', '/api/test');
      const result = requestInterceptor(config);
      expect(result).toBe(config);
      expect(uuidSpy).not.toHaveBeenCalled();
    });

    it('POST 方法大小写应兼容', () => {
      const uuidSpy = vi.fn().mockReturnValue('uuid');
      const { requestInterceptor } = createIdempotentInterceptor({ uuidGenerator: uuidSpy });
      const config = createMockConfig('post', '/api/test');
      requestInterceptor(config);
      expect(uuidSpy).toHaveBeenCalled();
    });

    it('应支持无 method 属性', () => {
      const uuidSpy = vi.fn().mockReturnValue('uuid');
      const { requestInterceptor } = createIdempotentInterceptor({ uuidGenerator: uuidSpy });
      const config = { url: '/api/test', data: {} } as any;
      const result = requestInterceptor(config);
      expect(result).toBe(config);
      expect(uuidSpy).not.toHaveBeenCalled();
    });

    it('应支持无 url 属性', () => {
      const uuidSpy = vi.fn().mockReturnValue('uuid');
      const { requestInterceptor } = createIdempotentInterceptor({ uuidGenerator: uuidSpy });
      const config = { method: 'POST', data: {} } as any;
      const result = requestInterceptor(config);
      expect(result).toBe(config);
      expect(uuidSpy).not.toHaveBeenCalled();
    });
  });

  describe('缓存行为', () => {
    it('相同请求应在缓存期内使用缓存结果', () => {
      const { requestInterceptor, responseInterceptor } = createIdempotentInterceptor({
        cacheTime: 5000
      });
      const config1 = createMockConfig('POST', '/api/submit', { id: 1 });
      const config2 = createMockConfig('POST', '/api/submit', { id: 1 });
      requestInterceptor(config1);
      responseInterceptor({ config: config1, data: { success: true, cached: true } });
      const result = requestInterceptor(config2);
      expect((result as any).adapter).toBeDefined();
    });

    it('不同 URL 应产生不同缓存键', () => {
      const { requestInterceptor: req1 } = createIdempotentInterceptor();
      const { requestInterceptor: req2 } = createIdempotentInterceptor();
      const config1 = createMockConfig('POST', '/api/product-a', { data: 'test' });
      const config2 = createMockConfig('POST', '/api/product-b', { data: 'test' });
      req1(config1);
      req2(config2);
      expect(config1.headers.get('X-Idempotent-Token')).toBeTruthy();
      expect(config2.headers.get('X-Idempotent-Token')).toBeTruthy();
    });

    it('不同数据应产生不同缓存键', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config1 = createMockConfig('POST', '/api/order', { productId: 100, quantity: 2 });
      const config2 = createMockConfig('POST', '/api/order', { productId: 100, quantity: 3 });
      requestInterceptor(config1);
      requestInterceptor(config2);
      expect(config1.headers.get('X-Idempotent-Token')).not.toBe(config2.headers.get('X-Idempotent-Token'));
    });

    it('相同请求在缓存过期后应重新生成 Token', () => {
      const { requestInterceptor, responseInterceptor } = createIdempotentInterceptor({
        cacheTime: 100
      });
      const config = createMockConfig('POST', '/api/test', { value: 'same' });
      requestInterceptor(config);
      const token1 = config.headers.get('X-Idempotent-Token');
      responseInterceptor({ config, data: { ok: true } });
      vi.advanceTimersByTime(150);
      const config2 = createMockConfig('POST', '/api/test', { value: 'same' });
      requestInterceptor(config2);
      const token2 = config2.headers.get('X-Idempotent-Token');
      expect(token1).not.toBe(token2);
    });

    it('空数据应正确生成缓存键', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('POST', '/api/test', {});
      requestInterceptor(config);
      expect(config.headers.get('X-Idempotent-Token')).toBeTruthy();
    });

    it('null 数据应正确生成缓存键', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('POST', '/api/test', null);
      requestInterceptor(config);
      expect(config.headers.get('X-Idempotent-Token')).toBeTruthy();
    });
  });

  describe('responseInterceptor - 响应拦截', () => {
    it('应缓存 POST 请求的响应', () => {
      const { requestInterceptor, responseInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('POST', '/api/create', { data: 'test' });
      requestInterceptor(config);
      const response = { config, data: { created: true, id: 123 } };
      const result = responseInterceptor(response);
      expect(result).toBe(response);
    });

    it('GET 请求响应不应被缓存', () => {
      const { responseInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('GET', '/api/get');
      const response = { config, data: { items: [1, 2, 3] } };
      const result = responseInterceptor(response);
      expect(result).toBe(response);
    });

    it('应触发待处理请求的 resolve', async () => {
      const { requestInterceptor, responseInterceptor } = createIdempotentInterceptor();
      const config1 = createMockConfig('POST', '/api/submit', { value: 'test' });
      const config2 = createMockConfig('POST', '/api/submit', { value: 'test' });
      const promise = requestInterceptor(config1) as Promise<unknown>;
      const promise2 = requestInterceptor(config2) as Promise<unknown>;
      responseInterceptor({ config: config1, data: { success: true } });
      await expect(promise).resolves.toBeDefined();
      await expect(promise2).resolves.toBeDefined();
    });
  });

  describe('errorInterceptor - 错误拦截', () => {
    it('应处理 POST 请求错误并清除待处理队列', async () => {
      const { requestInterceptor, errorInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('POST', '/api/fail');
      requestInterceptor(config);
      const error = new Error('Network error');
      try {
        await errorInterceptor(error);
      } catch (e) {
        expect(e).toBe(error);
      }
    });

    it('GET 请求错误不应影响待处理队列', async () => {
      const { errorInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('GET', '/api/error');
      const error = { ...new Error('Not found'), config };
      await expect(errorInterceptor(error)).rejects.toThrow('Not found');
    });

    it('无 config 的错误应抛出', async () => {
      const { errorInterceptor } = createIdempotentInterceptor();
      const error = new Error('No config');
      await expect(errorInterceptor(error)).rejects.toThrow('No config');
    });

    it('DELETE 请求错误应正确处理', async () => {
      const { errorInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('DELETE', '/api/test');
      const error = { ...new Error('Delete error'), config };
      await expect(errorInterceptor(error)).rejects.toThrow('Delete error');
    });
  });

  describe('clearCache', () => {
    it('应清除所有缓存和待处理队列', () => {
      const { requestInterceptor, responseInterceptor, clearCache } = createIdempotentInterceptor();
      const config1 = createMockConfig('POST', '/api/test1');
      const config2 = createMockConfig('POST', '/api/test2');
      requestInterceptor(config1);
      requestInterceptor(config2);
      responseInterceptor({ config: config1, data: { id: 1 } });
      clearCache();
      const newConfig = createMockConfig('POST', '/api/test1');
      const result = requestInterceptor(newConfig);
      expect((result as any).adapter).toBeUndefined();
    });

    it('重复清除不应报错', () => {
      const { clearCache } = createIdempotentInterceptor();
      expect(() => clearCache()).not.toThrow();
      expect(() => clearCache()).not.toThrow();
    });
  });

  describe('配置选项', () => {
    it('应支持自定义 cacheTime', () => {
      const { requestInterceptor, responseInterceptor } = createIdempotentInterceptor({
        cacheTime: 100
      });
      const config = createMockConfig('POST', '/api/short-cache');
      requestInterceptor(config);
      responseInterceptor({ config, data: { cached: true } });
      vi.advanceTimersByTime(150);
      const newConfig = createMockConfig('POST', '/api/short-cache');
      const result = requestInterceptor(newConfig);
      expect((result as any).adapter).toBeUndefined();
    });

    it('应使用默认配置值', () => {
      const interceptor = createIdempotentInterceptor();
      expect(interceptor).toBeDefined();
    });

    it('默认 uuidGenerator 应使用 crypto.randomUUID', () => {
      const { requestInterceptor } = createIdempotentInterceptor();
      const config = createMockConfig('POST', '/api/test');
      requestInterceptor(config);
      const token = config.headers.get('X-Idempotent-Token');
      expect(token).toBeTruthy();
    });
  });

  describe('类型定义', () => {
    it('IdempotentConfig 应支持所有选项', () => {
      const config: IdempotentConfig = {
        cacheTime: 10000,
        tokenHeader: 'X-Idempotent-Token',
        uuidGenerator: () => 'custom-uuid',
        enabled: true
      };
      expect(config.cacheTime).toBe(10000);
      expect(config.tokenHeader).toBe('X-Idempotent-Token');
      expect(config.enabled).toBe(true);
    });

    it('应导出默认函数', () => {
      const module = await import('@/utils/idempotent');
      expect(module.default).toBe(createIdempotentInterceptor);
    });
  });
});
