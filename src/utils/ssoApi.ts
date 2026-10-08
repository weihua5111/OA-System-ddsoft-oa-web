import type { SSOResult, SSOUser } from './sso';
import { SSO_PROXY_PATTERN, getServiceBaseURL } from './service';

/**
 * 20260325-陈伟华-获取 SSO API 基础路径（延迟计算，避免模块加载时 env 还未加载）
 * 说明：开发模式下 proxyPattern=/sso，请求会被 Vite 代理到 VITE_SSO_URL
 */
function getSSOApiBase(): string {
  const { otherBaseURL } = getServiceBaseURL(import.meta.env as Env.ImportMeta);
  return `${otherBaseURL.sso || SSO_PROXY_PATTERN}/api`;
}

/**
 * 20260325-陈伟华-获取应用标识
 * 说明：应用标识必须唯一，用作 SSO Center 区分调用来源，要避免重复编码
 */
function getAppId(): string {
  const appId = import.meta.env.VITE_APP_ID;
  if (!appId) {
    // eslint-disable-next-line no-console
    console.error('[SSO API] VITE_APP_ID 环境变量未配置');
  }
  return appId || '';
}

/**
 * 20260325-陈伟华-SSO 登录接口
 * 说明：登录成功后需同时保存到 SSO 统一存储（saveLoginData）和 app 本地存储（localStg.set） *
 * @param username 用户名
 * @param password 密码
 * @returns SSOResult { success, token, user }
 */
export async function ssoLogin(username: string, password: string): Promise<SSOResult> {
  try {
    const response = await fetch(`${getSSOApiBase()}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // 20260325-陈伟华-【强避免】重复编码 appId，必须从环境变量读取
        'X-App-Id': getAppId()
      },
      body: JSON.stringify({ username, password })
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}: ${response.statusText}` };
    }

    const result = await response.json();

    // 20260325-陈伟华-兼容两种响应格式：{ success, token, user } 和 { code, data, msg }
    const isSuccess = result.success === true || result.code === 200;
    if (isSuccess) {
      const token: string = result.token || result.data?.token || '';
      // RuoYi 格式: user 在 result.data.user，Srjeeping 格式: user 在 result.user
      const user: SSOUser | undefined = result.user || result.data?.user;
      if (!token || !user) {
        return { success: false, error: 'SSO 响应缺少 token 或 user 字段' };
      }
      return { success: true, token, user };
    }

    return {
      success: false,
      error: result.error || result.msg || result.message || '登录失败'
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || '网络错误，请检查网络连接'
    };
  }
}

/**
 * 20260325-陈伟华-验证 Token 接口
 * 说明：用于 Token 有效性校验，返回用户信息
 *
 * @param token JWT Token
 * @returns SSOResult { success, user? }
 */
export async function verifyToken(token: string): Promise<SSOResult> {
  try {
    const response = await fetch(`${getSSOApiBase()}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Id': getAppId()
      },
      body: JSON.stringify({ token })
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }

    const result = await response.json();

    // 20260325-陈伟华-统一响应格式解析
    const isSuccess = result.success === true || result.code === 200;
    if (isSuccess) {
      const user: SSOUser | undefined = result.user || result.data?.user;
      return { success: true, user };
    }

    return { success: false, error: result.msg || result.message || '验证失败' };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || '验证请求失败'
    };
  }
}

/**
 * 20260325-陈伟华-SSO 登出接口
 * 说明：通知 SSO Center 当前 token 已失效（可选，服务端可主动失效 token）
 * 20261008-chenweihua：后端 @RequestParam 接收表单参数，前端改传 URLSearchParams
 * 以兼容 Spring Boot 参数绑定，修复 500 Internal Server Error。
 * @param token JWT Token
 */
/**
 * 20260325-陈伟华-SSO 登出接口
 * 说明：通知 SSO Center 当前 token 已失效（可选，服务端可主动失效 token）
 * 20261008-chenweihua：后端 @RequestParam 接收表单参数，前端改传 URLSearchParams
 * 以兼容 Spring Boot 参数绑定，修复 500 Internal Server Error。
 * 20261008-chenweihua：开发模式下 /sso/api 被 Vite proxy 转发到 SSO Center（9000），
 * 但 logout 接口实际在后端服务（8083）的 SsoAuthController 中。
 * 改用 /api/sso/logout，通过 /api/sso proxy 规则 rewrite 为 /sso/api/logout 并转发到 backendHost。
 * @param token JWT Token
 */
export async function ssoLogout(token: string): Promise<void> {
  try {
    const params = new URLSearchParams();
    params.append('token', token);
    // 20261008-chenweihua：开发模式下 /sso/api 被 Vite proxy 转发到 SSO Center（9000），
    // 但 logout 接口实际在后端服务（8083）的 SsoAuthController 中。
    // 使用 /dev-api 代理路径（rewrite 后变成 /sso/api/logout）转发到 backendHost。
    // 生产模式：继续使用 SSO Center 真实地址。
    const logoutUrl = import.meta.env.DEV ? '/dev-api/sso/api/logout' : `${getSSOApiBase()}/logout`;
    const response = await fetch(logoutUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-App-Id': getAppId()
      },
      body: params
    });
    // 20261008-chenweihua：非 2xx 时输出诊断，便于排查后端问题
    if (!response.ok) {
      // eslint-disable-next-line no-console
      console.error('[SSO] 登出接口返回非成功状态', response.status, await response.text().catch(() => ''));
    }
  } catch (error) {
    // 20260325-陈伟华-登出接口失败不影响本地登出，优雅处理
    console.warn('[SSO] 通知 SSO 中心登出失败（不影响本地登出）', error);
  }
}
