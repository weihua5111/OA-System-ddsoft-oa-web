import json5 from 'json5';

/**
 * 20260325-陈伟华-创建服务配置
 * 说明：从环境变量读取所有 URL 配置，不允许硬编码任何地址
 * 环境变量：
 *   VITE_SERVICE_BASE_URL        - 主后端服务地址
 *   VITE_SSO_URL                 - SSO 统一登录中心地址
 *   VITE_OTHER_SERVICE_BASE_URL  - 其他服务地址（JSON5 格式，key 为服务标识）
 *
 * @param env 当前环境变量
 */
// 形参使用 ImportMetaEnv（import.meta.env 的基础类型）：调用方均传 import.meta.env，
// Env.ImportMeta 是其带必填 VITE_* 字段的扩展，直接作为形参会导致普通 ImportMetaEnv 不可赋值。
export function createServiceConfig(env: ImportMetaEnv) {
  const { VITE_SERVICE_BASE_URL, VITE_OTHER_SERVICE_BASE_URL, VITE_APP_BASE_API, VITE_APP_WEBSOCKET } = env;

  // 20260325-陈伟华-解析其他服务地址配置
  let other = {} as Record<App.Service.OtherBaseURLKey, string>;
  try {
    if (VITE_OTHER_SERVICE_BASE_URL) {
      other = json5.parse(VITE_OTHER_SERVICE_BASE_URL);
    }
  } catch {
    // eslint-disable-next-line no-console
    console.error('VITE_OTHER_SERVICE_BASE_URL is not a valid json5 string');
  }

  const httpConfig: App.Service.SimpleServiceConfig = {
    baseURL: VITE_SERVICE_BASE_URL,
    other
  };

  const otherHttpKeys = Object.keys(httpConfig.other) as App.Service.OtherBaseURLKey[];

  const otherConfig: App.Service.OtherServiceConfigItem[] = otherHttpKeys.map(key => {
    return {
      key,
      ws: false,
      baseURL: httpConfig.other[key],
      proxyPattern: createProxyPattern(key)
    };
  });

  // 20260325-陈伟华-SSO：添加 SSO Center 代理配置，baseURL 必须从环境变量读取，禁止硬编码
  // 用法：在 .env.dev 中配置 VITE_SSO_URL=https://sso.example.com
  const ssoConfig: App.Service.OtherServiceConfigItem = {
    key: 'sso' as App.Service.OtherBaseURLKey,
    ws: false,
    // 20260325-陈伟华-【强制】禁止在此处硬编码 localhost/127.0.0.1 或任何默认地址
    // 如果环境变量未配置，抛出错误提示而不是静默使用错误地址
    baseURL: (() => {
      const url = env.VITE_SSO_URL;
      if (!url) {
        // eslint-disable-next-line no-console
        console.error('[SSO Config] VITE_SSO_URL 环境变量未配置，SSO 功能将不可用');
      }
      return url || '';
    })(),
    proxyPattern: '/sso'
  };

  const config: App.Service.ServiceConfig = {
    baseURL: httpConfig.baseURL,
    // 主后端 /dev-api 必须始终开启 WebSocket 代理能力，否则 /dev-api/resource/websocket 会在开发代理层握手失败。
    ws: true,
    proxyPattern: VITE_APP_BASE_API,
    other: [...otherConfig, ssoConfig]
  };

  return config;
}

/**
 * 20260325-陈伟华-获取后端服务基础 URL
 * 说明：开发模式下返回代理路径（/dev-api, /sso 等），生产模式下返回真实地址
 *
 * @param env       当前环境变量
 * @param isProxy   是否使用代理（开发模式且 VITE_HTTP_PROXY=Y 时为 true）
 */
export function getServiceBaseURL(env: ImportMetaEnv, isProxy: boolean = env.DEV && env.VITE_HTTP_PROXY === 'Y') {
  const { baseURL, other, proxyPattern } = createServiceConfig(env);

  const otherBaseURL = {} as Record<App.Service.OtherBaseURLKey, string>;

  other.forEach(item => {
    otherBaseURL[item.key] = isProxy ? item.proxyPattern : item.baseURL;
  });

  return {
    baseURL: isProxy ? proxyPattern : (baseURL || '') + proxyPattern,
    otherBaseURL
  };
}

// 20260325-陈伟华-SSO：SSO API 代理路径常量（与 vite proxy 配置保持一致）
export const SSO_PROXY_PATTERN = '/sso';

// 20260813-文件上传模块与静态资源代理路径常量
export const FILE_MANAGER_MODULE = 'filemanager';
export const FILE_MANAGER_PROXY_PATTERN = '/filemanager';

/**
 * 20260325-陈伟华-获取服务代理路径
 * 说明：根据服务 key 返回对应的 Vite proxy 路径
 *
 * @param key 服务标识（如 'sso', 'ruoyi' 等）
 */
function createProxyPattern(key: App.Service.OtherBaseURLKey) {
  if (key === 'sso') {
    return SSO_PROXY_PATTERN;
  }
  return `/proxy-${key}`;
}
