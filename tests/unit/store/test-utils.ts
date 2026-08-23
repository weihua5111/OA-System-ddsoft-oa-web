/**
 * Store 测试公共工具函数
 * 提供统一的 Pinia 测试环境配置和 Mock 函数
 */
import { createPinia, setActivePinia } from 'pinia';
import { config } from '@vue/test-utils';
import { vi } from 'vitest';

// 注册全局组件配置
config.global.config.warnHandler = () => null;
config.global.mocks = {
  ...config.global.mocks,
  importMeta: {
    env: {
      DEV: false,
      PROD: false,
      VITE_AUTH_ROUTE_MODE: 'static',
      VITE_STATIC_SUPER_ROLE: 'super',
      VITE_ROUTE_HOME: 'home',
      VITE_APP_CLIENT_ID: 'test-client',
      VITE_APP_ID: 'test-app',
      VITE_MENU_ICON: 'i屯',
    },
  },
};

/**
 * 创建测试用 Pinia 实例
 * 每个测试文件在 beforeEach 中调用此函数
 */
export function createTestPinia() {
  const pinia = createPinia();
  setActivePinia(pinia);
  return pinia;
}

/**
 * 创建用于测试的 localStorage mock
 */
export function createLocalStorageMock(initialData: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initialData };

  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      Object.keys(store).forEach(key => delete store[key]);
    }),
    getStore: () => store,
  };
}

/**
 * 创建用于测试的 sessionStorage mock
 */
export function createSessionStorageMock() {
  return createLocalStorageMock();
}

/**
 * 公共 Mock 配置
 * 包含所有 store 可能依赖的外部模块
 */
export const commonMocks = {
  // Mock vue-router
  'vue-router': {
    useRouter: () => ({
      push: vi.fn().mockResolvedValue(true),
      replace: vi.fn().mockResolvedValue(true),
      go: vi.fn(),
      back: vi.fn(),
      addRoute: vi.fn(),
      removeRoute: vi.fn(),
      getRoutes: vi.fn(() => []),
      currentRoute: {
        value: {
          name: 'home',
          path: '/',
          meta: {},
          params: {},
          query: {},
        },
      },
    }),
    useRoute: () => ({
      path: '/',
      name: 'home',
      params: {},
      query: {},
      meta: { constant: false },
    }),
    RouterLink: { name: 'RouterLink', render: () => null },
    createRouter: vi.fn(() => ({
      push: vi.fn(),
      replace: vi.fn(),
      install: vi.fn(),
    })),
    createWebHashHistory: vi.fn(),
    createWebHistory: vi.fn(),
  },

  // Mock @vueuse/core
  '@vueuse/core': {
    useBreakpoints: vi.fn(() => ({
      smaller: vi.fn(() => false),
      greater: vi.fn(() => false),
      between: vi.fn(() => false),
    })),
    useEventListener: vi.fn(() => vi.fn()),
    useTitle: vi.fn(),
    usePreferredColorScheme: vi.fn(() => ({ value: 'light' })),
    useNow: vi.fn(() => ({
      now: { value: new Date() },
      pause: vi.fn(),
      resume: vi.fn(),
    })),
    useDateFormat: vi.fn(() => ({ value: '' })),
  },

  // Mock @sa/hooks
  '@sa/hooks': {
    useBoolean: vi.fn(() => ({
      bool: { value: false },
      setBool: vi.fn(),
      setTrue: vi.fn(),
      setFalse: vi.fn(),
      toggle: vi.fn(),
    })),
    useLoading: vi.fn(() => ({
      loading: { value: false },
      startLoading: vi.fn(),
      endLoading: vi.fn(),
    })),
  },

  // Mock storage utils
  '@/utils/storage': {
    localStg: {
      get: vi.fn((key: string) => {
        const store: Record<string, unknown> = {
          lang: 'zh-CN',
          mixSiderFixed: 'N',
        };
        return store[key];
      }),
      set: vi.fn(),
      remove: vi.fn(),
      clear: vi.fn(),
    },
  },

  // Mock i18n
  '@/locales': {
    $t: vi.fn((key: string) => key),
    setLocale: vi.fn(),
  },

  // Mock service API
  '@/service/api': {
    fetchLogin: vi.fn(),
    fetchLogout: vi.fn(),
    fetchGetUserInfo: vi.fn(),
    fetchGetRoutes: vi.fn(),
  },

  // Mock @/hooks/common/router
  '@/hooks/common/router': {
    useRouterPush: vi.fn(() => ({
      routerPush: vi.fn().mockResolvedValue(false),
      routerPushByKey: vi.fn().mockResolvedValue(false),
      toLogin: vi.fn().mockResolvedValue(undefined),
      redirectFromLogin: vi.fn().mockResolvedValue(undefined),
    })),
  },

  // Mock router module
  '@/router': {
    router: {
      push: vi.fn().mockResolvedValue(true),
      replace: vi.fn().mockResolvedValue(true),
      go: vi.fn(),
      back: vi.fn(),
      addRoute: vi.fn(),
      removeRoute: vi.fn(),
      getRoutes: vi.fn(() => []),
      currentRoute: {
        value: {
          name: 'home',
          path: '/',
          meta: {},
        },
      },
    },
  },

  // Mock constants
  '@/constants/app': {
    DARK_CLASS: 'dark',
  },
};

/**
 * 应用所有公共 Mock
 */
export function applyCommonMocks() {
  Object.entries(commonMocks).forEach(([modulePath, mockImplementation]) => {
    vi.mock(modulePath, () => mockImplementation);
  });
}

/**
 * 模拟 API 返回成功结果
 */
export function mockApiSuccess<T>(data: T) {
  return {
    data,
    error: null,
    msg: 'success',
  };
}

/**
 * 模拟 API 返回错误结果
 */
export function mockApiError(errorMsg = 'API Error') {
  return {
    data: null,
    error: { message: errorMsg, code: 'ERROR' },
    msg: errorMsg,
  };
}

/**
 * 等待下一个微任务
 */
export function waitForNextTick() {
  return new Promise(resolve => queueMicrotask(resolve));
}

/**
 * 等待指定时间
 */
export function waitForTimeout(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
