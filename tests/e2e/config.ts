/**
 * Playwright E2E 测试全局配置
 *
 * 该文件包含测试环境配置、API Mock、全局测试数据和登录凭据
 */

import type { PlaywrightTestConfig } from '@playwright/test';

/**
 * 测试环境配置
 */
export const environments = {
  development: {
    baseURL: 'http://localhost:5180',
    apiBaseURL: 'http://localhost:8080'
  },
  test: {
    baseURL: 'http://test.example.com',
    apiBaseURL: 'http://test-api.example.com'
  },
  production: {
    baseURL: 'https://ruoyi.xlsea.cn',
    apiBaseURL: 'https://api.ruoyi.xlsea.cn'
  }
} as const;

/**
 * 根据环境变量获取当前测试环境
 */
export const getCurrentEnv = (): keyof typeof environments => {
  const env = process.env.TEST_ENV || 'development';
  return (env in environments ? env : 'development') as keyof typeof environments;
};

/**
 * 获取当前环境的配置
 */
export const getEnvConfig = () => {
  const currentEnv = getCurrentEnv();
  return {
    ...environments[currentEnv],
    env: currentEnv
  };
};

/**
 * 登录凭据配置
 * 注意：这些凭据仅用于测试环境
 */
export const loginCredentials = {
  /**
   * 管理员账号
   */
  admin: {
    username: process.env.TEST_ADMIN_USERNAME || 'admin',
    // 20261115（审计 B3）：不再内置管理员口令回退；未配置时为空，由调用方显式失败。
    password: process.env.TEST_ADMIN_PASSWORD || '',
    role: 'admin',
    description: '系统管理员账号'
  },

  /**
   * 普通用户账号
   */
  user: {
    username: process.env.TEST_USER_USERNAME || 'testuser',
    password: process.env.TEST_USER_PASSWORD || 'test123456',
    role: 'user',
    description: '普通测试用户账号'
  },

  /**
   * 测试人员账号
   */
  tester: {
    username: process.env.TEST_TESTER_USERNAME || 'tester',
    password: process.env.TEST_TESTER_PASSWORD || 'tester123',
    role: 'tester',
    description: '测试人员专用账号'
  }
} as const;

/**
 * API Mock 配置
 */
export const apiMockConfig = {
  /**
   * 是否启用 API Mock
   */
  enabled: process.env.MOCK_ENABLED === 'true',

  /**
   * Mock 数据延迟（毫秒）
   */
  delay: 500,

  /**
   * API Mock 映射
   */
  endpoints: {
    // 用户相关
    '/api/system/user/list': {
      method: 'GET',
      response: {
        code: 200,
        msg: '操作成功',
        data: {
          records: [
            { id: 1, username: 'admin', nickName: '管理员', status: '0' },
            { id: 2, username: 'user', nickName: '普通用户', status: '0' }
          ],
          total: 2
        }
      }
    },

    '/api/login': {
      method: 'POST',
      response: {
        code: 200,
        msg: '登录成功',
        data: {
          token: 'mock-token-123456',
          refreshToken: 'mock-refresh-token-789',
          userInfo: {
            id: 1,
            username: 'admin',
            nickName: '管理员',
            avatar: null,
            roles: ['admin']
          }
        }
      }
    },

    '/api/logout': {
      method: 'POST',
      response: {
        code: 200,
        msg: '退出成功'
      }
    },

    // 菜单相关
    '/api/getRouters': {
      method: 'GET',
      response: {
        code: 200,
        msg: '操作成功',
        data: [
          {
            path: '/dashboard',
            name: 'Dashboard',
            component: 'Layout',
            meta: { title: '首页', icon: 'dashboard' }
          },
          {
            path: '/system',
            name: 'System',
            component: 'Layout',
            meta: { title: '系统管理', icon: 'system' },
            children: [
              {
                path: 'user',
                name: 'User',
                component: '/system/user/index',
                meta: { title: '用户管理' }
              }
            ]
          }
        ]
      }
    },

    // 通用响应
    '/api/**': {
      method: '*',
      response: {
        code: 200,
        msg: '操作成功',
        data: null
      }
    }
  }
} as const;

/**
 * 全局测试数据
 */
export const testData = {
  /**
   * 测试用户数据
   */
  users: [
    { id: 1, username: 'admin', nickName: '管理员', email: 'admin@example.com', status: '0' },
    { id: 2, username: 'user1', nickName: '测试用户1', email: 'user1@example.com', status: '0' },
    { id: 3, username: 'user2', nickName: '测试用户2', email: 'user2@example.com', status: '1' }
  ],

  /**
   * 测试角色数据
   */
  roles: [
    { id: 1, roleName: '超级管理员', roleKey: 'admin', status: '0' },
    { id: 2, roleName: '普通角色', roleKey: 'common', status: '0' },
    { id: 3, roleName: '禁用角色', roleKey: 'disabled', status: '1' }
  ],

  /**
   * 测试菜单数据
   */
  menus: [
    { id: 1, path: '/dashboard', name: 'Dashboard', title: '首页', icon: 'dashboard' },
    { id: 2, path: '/system', name: 'System', title: '系统管理', icon: 'system', children: [] },
    { id: 3, path: '/workflow', name: 'Workflow', title: '工作流', icon: 'workflow', children: [] }
  ],

  /**
   * 测试字典数据
   */
  dicts: [
    { id: 1, dictName: '用户性别', dictType: 'sys_user_sex' },
    { id: 2, dictName: '菜单状态', dictType: 'sys_show_hide' }
  ],

  /**
   * 测试时间戳
   */
  timestamps: {
    now: new Date().toISOString(),
    yesterday: new Date(Date.now() - 86400000).toISOString(),
    tomorrow: new Date(Date.now() + 86400000).toISOString(),
    lastWeek: new Date(Date.now() - 7 * 86400000).toISOString(),
    nextWeek: new Date(Date.now() + 7 * 86400000).toISOString()
  },

  /**
   * 测试分页数据
   */
  pagination: {
    pageNum: 1,
    pageSize: 10,
    total: 100,
    pages: 10
  }
} as const;

/**
 * 测试配置
 */
export const testConfig = {
  /**
   * 默认超时时间（毫秒）
   */
  timeout: {
    default: 30000,
    navigation: 30000,
    action: 10000,
    assertion: 5000
  },

  /**
   * 重试次数
   */
  retries: {
    // CI 环境重试 2 次
    ci: 2,
    // 本地环境不重试
    local: 0
  },

  /**
   * 视口配置
   */
  viewport: {
    width: 1280,
    height: 720
  },

  /**
   * 慢动作模式延迟（毫秒）
   */
  slowMo: process.env.CI ? 0 : 100,

  /**
   * 是否截取截图
   */
  screenshots: {
    // 总是截图
    always: false,
    // 仅在失败时截图
    onFailure: true,
    // 截图目录
    dir: 'test-results/screenshots'
  },

  /**
   * 是否录制视频
   */
  video: {
    // 录制模式：on-first-retry | on-all-retries | retain-on-failure | off
    mode: 'retain-on-failure' as const,
    // 视频目录
    dir: 'test-results/videos'
  },

  /**
   * 追踪文件配置
   */
  trace: {
    // 追踪模式： on-first-retry | on-all-retries | retain-on-failure | off
    mode: 'retain-on-failure' as const,
    // 截图选项
    screenshots: 'only-on-failure',
    snapshots: 'only-on-failure',
    sources: false
  }
} as const;

/**
 * 页面对象模式 - 常用选择器
 */
export const selectors = {
  /**
   * 通用选择器
   */
  common: {
    submitButton: 'button[type="submit"]',
    cancelButton: 'button[type="button"]',
    searchInput: 'input[type="search"]',
    primaryButton: '.n-button--primary-type',
    formItem: '.n-form-item'
  },

  /**
   * 登录页面选择器
   */
  login: {
    usernameInput: 'input[placeholder*="用户名"]',
    passwordInput: 'input[placeholder*="密码"]',
    captchaInput: 'input[placeholder*="验证码"]',
    submitButton: 'button:has-text("登录")',
    rememberMe: '.n-checkbox',
    errorMessage: '.n-alert'
  },

  /**
   * 导航菜单选择器
   */
  navigation: {
    sidebar: '.sidebar-container',
    menuItem: '.sidebar-menu-item',
    subMenu: '.el-sub-menu',
    menuItemText: '.menu-item-text',
    collapseButton: '.collapse-button',
    breadcrumb: '.breadcrumb-container'
  },

  /**
   * 表格选择器
   */
  table: {
    container: '.n-data-table',
    row: '.n-data-table-tr',
    cell: '.n-data-table-td',
    header: '.n-data-table-th',
    pagination: '.n-pagination',
    searchForm: '.search-form'
  },

  /**
   * 表单选择器
   */
  form: {
    input: '.n-input',
    select: '.n-select',
    datePicker: '.n-date-picker',
    switch: '.n-switch',
    checkbox: '.n-checkbox',
    radio: '.n-radio',
    textarea: '.n-input--textarea',
    upload: '.n-upload'
  },

  /**
   * 消息提示选择器
   */
  message: {
    toast: '.n-notification',
    modal: '.n-modal',
    drawer: '.n-drawer',
    popover: '.n-popover'
  }
} as const;

/**
 * 辅助函数：创建 Mock 响应
 */
export function createMockResponse<T>(data: T, message = '操作成功', code = 200) {
  return {
    code,
    msg: message,
    data
  };
}

/**
 * 辅助函数：创建分页响应
 */
export function createPaginatedResponse<T>(items: T[], pageNum = 1, pageSize = 10, total: number) {
  return {
    code: 200,
    msg: '操作成功',
    data: {
      rows: items,
      total,
      pageNum,
      pageSize,
      pages: Math.ceil(total / pageSize)
    }
  };
}

/**
 * 辅助函数：创建错误响应
 */
export function createErrorResponse(message = '操作失败', code = 500) {
  return {
    code,
    msg: message,
    data: null
  };
}

/**
 * Playwright 测试配置导出
 */
export const playwrightConfig: PlaywrightTestConfig = {
  testDir: './tests/e2e',
  fullyParallel: !process.env.CI,
  forbidOnly: Boolean(process.env.CI),
  retries: testConfig.retries[process.env.CI ? 'ci' : 'local'],
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['html'], ['list']] : [['html'], ['list']],
  use: {
    baseURL: getEnvConfig().baseURL,
    trace: 'retain-on-failure',
    screenshot: testConfig.screenshots.onFailure ? 'only-on-failure' : 'off',
    video: testConfig.video.mode,
    viewport: testConfig.viewport,
    ignoreHTTPSErrors: true,
    acceptDownloads: true,
    actionTimeout: testConfig.timeout.action,
    navigationTimeout: testConfig.timeout.navigation
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', channel: 'chromium' }
    },
    {
      name: 'firefox',
      use: { browserName: 'firefox' }
    },
    {
      name: 'webkit',
      use: { browserName: 'webkit' }
    }
  ],
  outputDir: 'test-results'
};

export default {
  environments,
  getCurrentEnv,
  getEnvConfig,
  loginCredentials,
  apiMockConfig,
  testData,
  testConfig,
  selectors,
  playwrightConfig,
  createMockResponse,
  createPaginatedResponse,
  createErrorResponse
};
