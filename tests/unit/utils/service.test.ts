/**
 * Service 服务配置测试
 * 测试 src/utils/service.ts 中所有导出函数
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock console.error to suppress noise
const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

import { createServiceConfig, getServiceBaseURL, SSO_PROXY_PATTERN } from '@/utils/service';

describe('SSO_PROXY_PATTERN', () => {
  it('应等于 /sso', () => {
    expect(SSO_PROXY_PATTERN).toBe('/sso');
  });
});

describe('createServiceConfig', () => {
  beforeEach(() => {
    consoleErrorSpy.mockClear();
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  it('应正确解析基础环境变量', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    expect(config.baseURL).toBe('http://localhost:8080');
    expect(config.proxyPattern).toBe('/api');
    expect(config.ws).toBe(false);
  });

  it('WebSocket 为 Y 时 ws 应为 true', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'Y'
    };
    const config = createServiceConfig(env);
    expect(config.ws).toBe(true);
  });

  it('VITE_APP_BASE_API 为空时应使用空字符串', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    expect(config.proxyPattern).toBe('');
  });

  it('VITE_SERVICE_BASE_URL 为空字符串时 baseURL 应为空', () => {
    const env = {
      VITE_SERVICE_BASE_URL: '',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    expect(config.baseURL).toBe('');
  });

  it('应使用 json5 解析 VITE_OTHER_SERVICE_BASE_URL', () => {
    // json5 支持无引号键、单行注释等 JSON 格式
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: `{
        ruoyi: "http://ruoyi-server:8080",
        // 这是注释
        other: "http://other:8080"
      }`,
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ruoyiConfig = config.other.find(item => item.key === 'ruoyi');
    expect(ruoyiConfig?.baseURL).toBe('http://ruoyi-server:8080');
  });

  it('无效的 VITE_OTHER_SERVICE_BASE_URL 应静默忽略并打印错误', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: 'not valid json5 {',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'VITE_OTHER_SERVICE_BASE_URL is not a valid json5 string'
    );
    // other 为空（只有 SSO 配置）
    const nonSSOItems = config.other.filter(item => item.key !== 'sso');
    expect(nonSSOItems).toHaveLength(0);
  });

  it('VITE_OTHER_SERVICE_BASE_URL 为空时 other 应为空', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const nonSSOItems = config.other.filter(item => item.key !== 'sso');
    expect(nonSSOItems).toHaveLength(0);
  });

  it('其他服务应生成正确的 proxyPattern (/proxy-{key})', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '{"ruoyi":"http://ruoyi-server:8080","custom":"http://custom:8080"}',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ruoyiConfig = config.other.find(item => item.key === 'ruoyi');
    const customConfig = config.other.find(item => item.key === 'custom');
    expect(ruoyiConfig?.proxyPattern).toBe('/proxy-ruoyi');
    expect(customConfig?.proxyPattern).toBe('/proxy-custom');
  });

  it('sso 服务应使用 SSO_PROXY_PATTERN (/sso)', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ssoConfig = config.other.find(item => item.key === 'sso');
    expect(ssoConfig?.proxyPattern).toBe('/sso');
  });

  it('SSO 配置 ws 应为 false', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_SSO_URL: 'http://sso-server:9000',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ssoConfig = config.other.find(item => item.key === 'sso');
    expect(ssoConfig?.ws).toBe(false);
  });

  it('VITE_SSO_URL 有值时 SSO baseURL 应为该值', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_SSO_URL: 'http://sso-server:9000',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ssoConfig = config.other.find(item => item.key === 'sso');
    expect(ssoConfig?.baseURL).toBe('http://sso-server:9000');
  });

  it('VITE_SSO_URL 为空字符串时 SSO baseURL 应为空字符串', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_SSO_URL: '',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ssoConfig = config.other.find(item => item.key === 'sso');
    expect(ssoConfig?.baseURL).toBe('');
  });

  it('VITE_SSO_URL 未定义时 SSO baseURL 应为空字符串', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    } as any;
    const config = createServiceConfig(env);
    const ssoConfig = config.other.find(item => item.key === 'sso');
    expect(ssoConfig?.baseURL).toBe('');
  });

  it('SSO 配置 key 应为 sso', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ssoConfig = config.other.find(item => item.key === 'sso');
    expect(ssoConfig?.key).toBe('sso');
  });

  it('other 数组应包含其他服务和 SSO 配置', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '{"ruoyi":"http://ruoyi:8080"}',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    expect(config.other.length).toBeGreaterThanOrEqual(1);
    expect(config.other.some(item => item.key === 'ruoyi')).toBe(true);
    expect(config.other.some(item => item.key === 'sso')).toBe(true);
  });

  it('空环境变量应返回默认值配置', () => {
    const env = {
      VITE_APP_BASE_API: '',
      VITE_APP_WEBSOCKET: 'N'
    } as any;
    const config = createServiceConfig(env);
    // baseURL 未配置时为 undefined
    expect(config.baseURL).toBeUndefined();
    // proxyPattern 保持原值（空字符串）
    expect(config.proxyPattern).toBe('');
    expect(config.ws).toBe(false);
  });

  it('其他服务的 ws 属性应默认为 false', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '{"ruoyi":"http://ruoyi:8080"}',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N'
    };
    const config = createServiceConfig(env);
    const ruoyiConfig = config.other.find(item => item.key === 'ruoyi');
    expect(ruoyiConfig?.ws).toBe(false);
  });
});

describe('getServiceBaseURL', () => {
  it('isProxy=true 时应返回代理路径', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/dev-api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: true,
      VITE_HTTP_PROXY: 'Y'
    };
    const result = getServiceBaseURL(env, true);
    expect(result.baseURL).toBe('/dev-api');
  });

  it('isProxy=false 时应返回 baseURL + proxyPattern', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: true,
      VITE_HTTP_PROXY: 'Y'
    };
    const result = getServiceBaseURL(env, false);
    expect(result.baseURL).toBe('http://localhost:8080/api');
  });

  it('baseURL 为空且 isProxy=false 时应只返回 proxyPattern', () => {
    const env = {
      VITE_SERVICE_BASE_URL: '',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: false
    } as any;
    const result = getServiceBaseURL(env, false);
    expect(result.baseURL).toBe('/api');
  });

  it('默认 isProxy 由 DEV && VITE_HTTP_PROXY=Y 决定', () => {
    const devProxyEnv = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/dev-api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: true,
      VITE_HTTP_PROXY: 'Y'
    };
    const devNoProxyEnv = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/dev-api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: true,
      VITE_HTTP_PROXY: 'N'
    };
    const prodEnv = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: false
    };

    const proxyResult = getServiceBaseURL(devProxyEnv);
    expect(proxyResult.baseURL).toBe('/dev-api');

    const noProxyResult = getServiceBaseURL(devNoProxyEnv);
    expect(noProxyResult.baseURL).toBe('http://localhost:8080/dev-api');

    const prodResult = getServiceBaseURL(prodEnv);
    expect(prodResult.baseURL).toBe('http://localhost:8080/api');
  });

  it('其他服务在 isProxy=true 时应返回代理路径', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '{"ruoyi":"http://ruoyi:8080","sso":"http://sso:9000"}',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      VITE_SSO_URL: 'http://sso:9000',
      DEV: true,
      VITE_HTTP_PROXY: 'Y'
    };
    const result = getServiceBaseURL(env, true);
    expect(result.otherBaseURL['ruoyi']).toBe('/proxy-ruoyi');
    expect(result.otherBaseURL['sso']).toBe('/sso');
  });

  it('其他服务在 isProxy=false 时应返回真实 baseURL', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '{"ruoyi":"http://ruoyi:8080","sso":"http://sso:9000"}',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      VITE_SSO_URL: 'http://sso:9000',
      DEV: false
    };
    const result = getServiceBaseURL(env, false);
    expect(result.otherBaseURL['ruoyi']).toBe('http://ruoyi:8080');
    expect(result.otherBaseURL['sso']).toBe('http://sso:9000');
  });

  it('无其他服务配置时 otherBaseURL 应只包含 SSO', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      VITE_SSO_URL: 'http://sso:9000',
      DEV: false
    };
    const result = getServiceBaseURL(env, false);
    expect('sso' in result.otherBaseURL).toBe(true);
  });

  it('otherBaseURL 中 SSO key 应始终存在', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      VITE_SSO_URL: '',
      DEV: false
    };
    const result = getServiceBaseURL(env, false);
    expect('sso' in result.otherBaseURL).toBe(true);
  });

  it('应返回包含 baseURL 和 otherBaseURL 的对象', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: false
    };
    const result = getServiceBaseURL(env);
    expect(result).toHaveProperty('baseURL');
    expect(result).toHaveProperty('otherBaseURL');
  });

  it('isProxy=false 且 baseURL 为空时', () => {
    const env = {
      VITE_SERVICE_BASE_URL: '',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      DEV: false
    } as any;
    const result = getServiceBaseURL(env, false);
    expect(result.baseURL).toBe('/api');
  });

  it('复杂代理路径应正确处理', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_APP_BASE_API: '/api/v2/proxy',
      VITE_APP_WEBSOCKET: 'N',
      DEV: true,
      VITE_HTTP_PROXY: 'Y'
    };
    const result = getServiceBaseURL(env, true);
    expect(result.baseURL).toBe('/api/v2/proxy');
  });

  it('多个其他服务应全部包含在 otherBaseURL 中', () => {
    const env = {
      VITE_SERVICE_BASE_URL: 'http://localhost:8080',
      VITE_OTHER_SERVICE_BASE_URL: '{"svc1":"http://svc1:8080","svc2":"http://svc2:8080","svc3":"http://svc3:8080"}',
      VITE_APP_BASE_API: '/api',
      VITE_APP_WEBSOCKET: 'N',
      VITE_SSO_URL: 'http://sso:9000',
      DEV: false
    };
    const result = getServiceBaseURL(env, false);
    expect(result.otherBaseURL['svc1']).toBe('http://svc1:8080');
    expect(result.otherBaseURL['svc2']).toBe('http://svc2:8080');
    expect(result.otherBaseURL['svc3']).toBe('http://svc3:8080');
  });
});
