/**
 * 20260106-钟文捷认证Store模块
 * 用于管理SSO登录状态和自动登录
 * 20260317-钟文捷简化日志输出
 * 20260319-Claude-性能优化，SSO验证和trunk本地检查并行执行，谁先成功就用谁的结果
 */

import { watch } from 'vue';
import { defineStore } from 'pinia';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { ssoLogout, verifySsoLogin } from '@/views/design/api/sso';
import { localStorage } from '@/views/design/utils/storage';

/**
 * 20260113-钟文捷获取Trunk登录页面URL
 * 优化：直接使用当前访问的完整host（包括端口），无需硬编码端口判断
 * 因为design和trunk在同一个nginx下，使用相同的host和端口
 */
function getTrunkLoginUrl(): string {
  const protocol = window.location.protocol;
  const host = window.location.host; // 包含端口，如 127.0.0.1:8088
  return `${protocol}//${host}/user/login`;
}

/**
 * 20260127-钟文捷检查是否是同域访问（通过nginx代理）
 * 优化：只有直接访问Vite开发服务器，174端口，才是非同域访问
 * 通过nginx代理访问（1088/9000/443等端口）的都是同域访问，可以直接读取trunk的localStorage
 */
function isSameDomainAccess(): boolean {
  try {
    // 20260127-钟文捷检查端口，只有5174是Vite开发服务器（非同域）
    const port = window.location.port;
    const isViteDevServer = port === '5174';

    // 如果是Vite开发服务器，尝试读取localStorage判断是否跨域
    if (isViteDevServer) {
      const tokenStr = window.localStorage.getItem('pro__Access-Token');
      // 如果能读取到localStorage，说明配置了代理或同源，也算同域
      return tokenStr !== null || window.localStorage.getItem('pro__USER_ID') !== null;
    }

    // 通过nginx代理访问，都是同域
    return true;
  } catch (e) {
    // 如果localStorage不可访问（跨域），返回false
    return false;
  }
}

/**
 * 20260109-钟文捷检查Trunk的登录状态（从localStorage读取）
 */
function checkTrunkLoginStatus(): { isLoggedIn: boolean; userId: string | null; token: string | null } {
  try {
    const tokenStr = window.localStorage.getItem('pro__Access-Token');
    const userIdStr = window.localStorage.getItem('pro__USER_ID');

    if (!tokenStr || !userIdStr) {
      return { isLoggedIn: false, userId: null, token: null };
    }

    // vue-ls存储格式: {"value": xxx, "expire": xxx}
    const parseVueLsValue = (str: string) => {
      try {
        const parsed = JSON.parse(str);
        return parsed.value !== undefined ? parsed.value : parsed;
      } catch {
        return str;
      }
    };

    const token = parseVueLsValue(tokenStr);
    const userId = parseVueLsValue(userIdStr);

    if (token && userId) {
      return { isLoggedIn: true, userId, token };
    }

    return { isLoggedIn: false, userId: null, token: null };
  } catch (e) {
    return { isLoggedIn: false, userId: null, token: null };
  }
}

// 20260321-Claude-验证取消标记，auto-login 成功后设置，SSO 查询立即中止
// 20260321-Claude-验证取消标记，auto-login 成功后设置，SSO 查询立即中止
let _verifyCancelled = false;

/**
 * 20261112-chenweihua：sso_user_info 是任何 XSS 都可读的 UI 缓存，凭据绝不能落盘（审计 C4）。
 * 令牌真源在内存（tokenStore），design 请求层已不读这份缓存——这里只保留展示字段。
 */
function withoutToken(info: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...info };
  delete rest.token;
  return rest;
}

// 20260109-钟文捷SSO验证间隔（毫秒），定时检查登录状态
// 改为5分钟检查一次，减少频繁验证
const SSO_VERIFY_INTERVAL = 300000; // 5分钟检查一次
// 20260109-钟文捷验证失败重试次数，避免网络抖动导致误判
const MAX_VERIFY_FAIL_COUNT = 3;

export interface AuthState {
  // 20260106-钟文捷登录状态
  isLoggedIn: boolean;
  // 20260106-钟文捷用户信息
  userInfo: {
    userId?: string | number;
    username?: string;
    name?: string;
    avatar?: string;
    email?: string;
    phone?: string;
    roles?: string[];
    token?: string | null;
  };
  // 20260106-钟文捷SSO验证状态
  ssoVerified: boolean;
  // 20260106-钟文捷SSO验证中
  ssoVerifying: boolean;
  // 20260109-钟文捷定时器ID
  verifyTimerId: ReturnType<typeof setInterval> | null;
  // 20260109-钟文捷验证失败计数
  verifyFailCount: number;
  // 20260127-钟文捷trunk同步检查定时器ID
  trunkSyncTimerId: ReturnType<typeof setInterval> | null;
  // 20260321-Claude-登录方式，'sso' | 'trunk'，用于决定是否启动trunk 相关定时检查
  loginMethod: 'sso' | 'trunk' | null;
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    isLoggedIn: false,
    userInfo: {},
    ssoVerified: false,
    ssoVerifying: false,
    verifyTimerId: null,
    verifyFailCount: 0,
    trunkSyncTimerId: null,
    loginMethod: null
  }),

  getters: {
    /** 20260321-Claude-token getter，兼容 sessionCheck 读取方式 */
    token(): string | null {
      return (this.userInfo as any)?.token || null;
    },

    /**
     * 20260106-钟文捷是否已登录
     */
    isAuthenticated(): boolean {
      return this.isLoggedIn && this.ssoVerified;
    }
  },

  actions: {
    /**
     * 20260319-Claude-从本地缓存中快速读取登录状态（同步）
     * 优酷优先用它做快速检查，避免每次刷新都要等异步验证
     * 有效时长默认 1 小时（与 trunk 的 session 有效时长一致）
     */
    getCachedAuth(): { isLoggedIn: boolean; userInfo: any; loginMethod?: 'sso' | 'trunk' | null } | null {
      const savedUserInfo = localStorage.get('sso_user_info');
      const lastVerifyTime = localStorage.get('sso_last_verify');
      const loginMethod = localStorage.get('sso_login_method');
      if (!savedUserInfo || !lastVerifyTime) {
        return null;
      }
      const timeDiff = Date.now() - Number.parseInt(lastVerifyTime);
      const oneHour = 60 * 60 * 1000;
      if (timeDiff < oneHour) {
        try {
          const parsed = JSON.parse(savedUserInfo) as Record<string, unknown>;
          // 20261112-chenweihua：存量缓存可能带 token（旧版本写入），读出即剥离并回写清理
          if ('token' in parsed) {
            delete parsed.token;
            localStorage.set('sso_user_info', JSON.stringify(parsed));
          }
          return { isLoggedIn: true, userInfo: parsed, loginMethod: loginMethod as any };
        } catch {
          return null;
        }
      }
      return null;
    },

    /**
     * 20260319-Claude-检查本地登录状态（同步）：trunk localStorage + app access_token
     * 返回 Promise 便于与 SSO API 并行执行
     * 两者任一存在则视为已登录
     */
    async verifyTrunkLocal(): Promise<{ success: boolean; userId?: string | null; token?: string | null }> {
      // 检查 app 自身的 access_token
      const appToken = getSessionToken();
      if (appToken && !appToken.startsWith('{') && !appToken.startsWith('[')) {
        this.setLoginMethod('trunk');
        return { success: true, token: appToken };
      }

      // 20260329-钟文捷主应用soybean 用 localStg('token') 写的是 JSON 序列化后的字符串
      const rawToken = window.localStorage.getItem('token');
      if (rawToken) {
        try {
          const p = JSON.parse(rawToken);
          const token2 = typeof p === 'string' ? p : p?.tokenValue || p?.access_token;
          if (typeof token2 === 'string' && token2.length > 0 && !token2.startsWith('{') && !token2.startsWith('[')) {
            this.setLoginMethod('trunk');
            return { success: true, token: token2 };
          }
        } catch {
          /* ignore */
        }
      }

      // 检查 trunk 的 localStorage（同域）
      if (isSameDomainAccess()) {
        const trunkStatus = checkTrunkLoginStatus();
        if (trunkStatus.isLoggedIn) {
          this.setLoginMethod('trunk');
          return { success: true, userId: trunkStatus.userId, token: trunkStatus.token };
        }
      }

      return { success: false };
    },

    /**
     * 20260319-Claude-调用SSO后端接口验证登录状态（异步，可能较慢）
     */
    async verifySsoApi(): Promise<{ success: boolean; userInfo?: any }> {
      try {
        const response = await verifySsoLogin();
        if (response && response.data) {
          const data = response.data;
          if (data.success === true || data.success === 'true') {
            this.setLoginMethod('sso');
            const userInfo = data.body || {};
            return {
              success: true,
              userInfo: {
                userId: userInfo.userId || userInfo.id,
                username: userInfo.username || userInfo.loginName,
                name: userInfo.name,
                avatar: userInfo.avatar || userInfo.photo,
                email: userInfo.email,
                phone: userInfo.phone || userInfo.mobile,
                roles: userInfo.roles ? Array.from(userInfo.roles) : []
              }
            };
          }
        }
        return { success: false };
      } catch {
        return { success: false };
      }
    },

    /**
     * 20260321-Claude-SSO验证主入口（可取消）
     * - auto-login 成功后调用 cancelVerify() 可立即中止 SSO API 查询
     * - 超时 1.5 秒强制结束
     */
    async verifySso() {
      if (this.ssoVerified) {
        return this.isLoggedIn;
      }

      if (this.ssoVerifying) {
        // 20260329-Claude-用 Promise + watch 替换 busy-wait polling，减少 CPU 开销
        await new Promise<void>(resolve => {
          const unwatch = watch(
            () => this.ssoVerifying,
            verifying => {
              if (!verifying) {
                unwatch();
                resolve();
              }
            },
            { immediate: true }
          );
          setTimeout(() => {
            unwatch();
            resolve();
          }, 1500);
        });
        return this.isLoggedIn;
      }

      // 重置取消标记
      _verifyCancelled = false;
      this.ssoVerifying = true;

      // 1.5 秒硬性超时
      const TIMEOUT_MS = 1500;
      let timedOut = false;
      const timeoutTimer = setTimeout(() => {
        timedOut = true;
        console.warn('[verifySso] SSO验证超时（1.5秒），强制结束');
      }, TIMEOUT_MS);

      try {
        // trunk 本地检查（同步，毫秒级）
        const localResult = await this.verifyTrunkLocal();
        if (_verifyCancelled) {
          return this.isLoggedIn;
        }
        if (localResult.success) {
          clearTimeout(timeoutTimer);
          this.isLoggedIn = true;
          this.ssoVerified = true;
          const info: any = { userId: localResult.userId, token: localResult.token };
          this.userInfo = info;
          localStorage.set('sso_user_info', JSON.stringify(withoutToken({ ...this.userInfo })));
          localStorage.set('sso_last_verify', Date.now().toString());
          return true;
        }

        // SSO 后端接口（异步，~2.3 秒）
        const apiResult = await this.verifySsoApi();
        if (_verifyCancelled) {
          return this.isLoggedIn;
        }
        if (apiResult.success) {
          clearTimeout(timeoutTimer);
          this.isLoggedIn = true;
          this.ssoVerified = true;
          this.userInfo = apiResult.userInfo || {};
          localStorage.set('sso_user_info', JSON.stringify(withoutToken({ ...this.userInfo })));
          localStorage.set('sso_last_verify', Date.now().toString());
          return true;
        }

        // 两个都失败：只在非取消状态下才标记为未登录
        if (!this.isLoggedIn) {
          this.ssoVerified = true;
          this.userInfo = {};
          localStorage.remove('sso_user_info');
          localStorage.remove('sso_last_verify');
          return false;
        }
        return this.isLoggedIn;
      } catch {
        if (!this.isLoggedIn) {
          this.ssoVerified = true;
          this.userInfo = {};
          localStorage.remove('sso_user_info');
          localStorage.remove('sso_last_verify');
          return false;
        }
        return this.isLoggedIn;
      } finally {
        clearTimeout(timeoutTimer);
        this.ssoVerifying = false;
      }
    },

    /**
     * 20260321-Claude-取消正在进行的 SSO 验证
     * auto-login 成功后立即调用，避免 SSO 超时覆盖已成功登录的状态
     */
    cancelVerify() {
      _verifyCancelled = true;
    },

    /**
     * 20260109-钟文捷启动定时验证
     * 定期检查 SSO 登录状态（每分钟）
     */
    startPeriodicVerify() {
      this.stopPeriodicVerify();

      this.verifyTimerId = setInterval(async () => {
        try {
          const isValid = await this.verifySso();
          if (!isValid) {
            this.verifyFailCount++;
            if (this.verifyFailCount >= MAX_VERIFY_FAIL_COUNT) {
              this.stopPeriodicVerify();
            }
          } else {
            this.verifyFailCount = 0;
          }
        } catch {
          // 网络异常等不中断，仅计数
          this.verifyFailCount++;
          if (this.verifyFailCount >= MAX_VERIFY_FAIL_COUNT) {
            this.stopPeriodicVerify();
          }
        }
      }, SSO_VERIFY_INTERVAL);
    },

    /**
     * 20260109-钟文捷停止定时验证
     */
    stopPeriodicVerify() {
      if (this.verifyTimerId) {
        clearInterval(this.verifyTimerId);
        this.verifyTimerId = null;
      }
    },

    /**
     * 20260127-钟文捷检查Trunk登录状态并同步
     * 20260310-钟文捷修改逻辑：只用于同步登录状态，不强制退出
     * 原则：只要有一个登录就保持登录状态
     */
    async checkTrunkLoginAndSync() {
      if (!isSameDomainAccess()) {
        return;
      }

      // 20260310-钟文捷检查两端的登录状态
      const appToken = getSessionToken();
      const trunkStatus = checkTrunkLoginStatus();

      // 20260310-钟文捷只要有一个登录就保持登录状态
      if (appToken || trunkStatus.isLoggedIn) {
        if (!this.isLoggedIn) {
          this.isLoggedIn = true;
          this.ssoVerified = true;

          if (trunkStatus.isLoggedIn && trunkStatus.userId) {
            this.userInfo = { userId: trunkStatus.userId || undefined };
            localStorage.set('sso_user_info', JSON.stringify(withoutToken({ ...this.userInfo })));
          }
        }
      }
      // 20260321-Claude-不再 else 分支清除状态
      // trunk token 丢失不等于 SSO 登录失效，SSO 有独立的验证逻辑
    },

    /**
     * 20260127-钟文捷启动trunk同步检查
     * 每30秒检查一次trunk的登录状态
     */
    startTrunkSyncCheck() {
      // 清除已有的定时器
      this.stopTrunkSyncCheck();

      // 启动定时检查
      this.trunkSyncTimerId = setInterval(async () => {
        await this.checkTrunkLoginAndSync();
      }, 30000); // 30秒检查一次
    },

    /**
     * 20260127-钟文捷停止trunk同步检查
     */
    stopTrunkSyncCheck() {
      if (this.trunkSyncTimerId) {
        clearInterval(this.trunkSyncTimerId);
        this.trunkSyncTimerId = null;
      }
    },

    /**
     * 20260106-钟文捷设置登录状态
     */
    setLoginStatus(status: boolean) {
      this.isLoggedIn = status;
    },

    /**
     * 20260106-钟文捷设置用户信息
     */
    setUserInfo(userInfo: any) {
      this.userInfo = userInfo;
      // 20261112-chenweihua：落盘前剥离 token（审计 C4），内存态保留供请求层使用
      localStorage.set('sso_user_info', JSON.stringify(withoutToken({ ...(userInfo ?? {}) })));
    },

    /**
     * 20260321-Claude-设置登录方式并同步到 localStorage
     * 刷新页面后 getCachedAuth 可以恢复 loginMethod
     */
    setLoginMethod(method: 'sso' | 'trunk') {
      this.loginMethod = method;
      localStorage.set('sso_login_method', method);
    },

    /**
     * 20260106-钟文捷登出
     */
    async logout() {
      // 停止定时验证
      this.stopPeriodicVerify();
      // 20260127-钟文捷停止trunk同步检查
      this.stopTrunkSyncCheck();

      try {
        await ssoLogout();
      } catch (error) {
        console.error('SSO登出异常:', error);
      } finally {
        this.isLoggedIn = false;
        this.ssoVerified = false;
        this.loginMethod = null;
        this.userInfo = {};
        localStorage.remove('sso_user_info');
        localStorage.remove('sso_last_verify');
        localStorage.remove('sso_login_method');
      }
    },

    /**
     * 20260106-钟文捷重置认证状态
     */
    reset() {
      this.stopPeriodicVerify();
      // 20260127-钟文捷停止trunk同步检查
      this.stopTrunkSyncCheck();
      this.isLoggedIn = false;
      this.ssoVerified = false;
      this.loginMethod = null;
      this.userInfo = {};
      this.ssoVerifying = false;
    }
  }
});
