# FlowEngine 前端测试指南

> 本文档为 `ruoyi-plus-soybean-master` 前端项目提供完整的测试运行指南，涵盖单元测试（Vitest）和端到端测试（Playwright）两大体系。
>
> **项目技术栈**：Vue 3 + TypeScript + Vite + Vitest + Playwright + Naive UI + Element Plus + Pinia
>
> **文档版本**：v1.0.0
> **最后更新**：2026-04-07

---

## 目录

- [一、环境准备](#一环境准备)
- [二、快速开始](#二快速开始)
- [三、测试命令详解](#三测试命令详解)
- [四、测试文件说明](#四测试文件说明)
- [五、单元测试编写规范](#五单元测试编写规范)
- [六、E2E 测试编写规范](#六e2e-测试编写规范)
- [七、测试工具函数说明](#七测试工具函数说明)
- [八、调试与排查](#八调试与排查)
- [九、覆盖率要求](#九覆盖率要求)
- [十、常见问题](#十常见问题)

---

## 一、环境准备

### 1.1 系统要求

| 要求 | 版本 |
|------|------|
| Node.js | >= 20.19.0 |
| pnpm | >= 10.5.0 |
| 操作系统 | Windows / macOS / Linux |

### 1.2 安装依赖

```bash
# 进入前端项目目录
cd D:\20250122\oa\flowengine-reborn\ruoyi-plus-soybean-master

# 安装依赖（推荐使用 pnpm）
pnpm install

# 安装 Playwright 浏览器（仅首次运行 E2E 测试需要）
pnpm playwright install chromium
pnpm playwright install firefox
pnpm playwright install webkit
```

### 1.3 后端服务准备

单元测试不依赖后端（使用 Mock），E2E 测试需要后端服务运行：

```bash
# 方式一：使用 mock 数据（E2E 测试可完全独立运行）
# 在 .env 文件中配置 API Mock

# 方式二：启动真实后端服务（默认地址：http://localhost:8080）
# 请参考后端项目文档启动 Spring Boot 服务
```

---

## 二、快速开始

### 2.1 运行所有测试（推荐）

```bash
pnpm test:all
```

> 依次运行单元测试 + E2E 测试，完整验证项目功能。

### 2.2 仅运行单元测试

```bash
pnpm test:run        # 一次性运行，CI 环境推荐
pnpm test:watch       # 监听模式，代码修改后自动重新运行
pnpm test:ui          # 浏览器 UI 模式，可视化查看测试结果
pnpm test:coverage    # 运行并生成覆盖率报告
```

### 2.3 仅运行 E2E 测试

```bash
pnpm test:e2e         # 运行所有 E2E 测试（默认并发 2 个 worker）
pnpm test:e2e:ui      # 浏览器 UI 模式，交互式调试
pnpm test:e2e:debug   # Playwright Debug 模式，可逐步执行
```

---

## 三、测试命令详解

### 3.1 所有可用命令

| 命令 | 说明 | 是否需要后端 | 备注 |
|------|------|-------------|------|
| `pnpm test` | 一次性运行所有单元测试 | 否 | 等同于 `vitest run` |
| `pnpm test:run` | 一次性运行所有单元测试 | 否 | CI 环境推荐 |
| `pnpm test:watch` | 监听模式，修改代码后自动重跑 | 否 | 开发时使用 |
| `pnpm test:ui` | Vitest 浏览器 UI 界面 | 否 | 可视化测试管理 |
| `pnpm test:coverage` | 运行单元测试并生成覆盖率报告 | 否 | 报告输出到 `coverage/` 目录 |
| `pnpm test:e2e` | 运行所有 E2E 测试 | 是 | 会自动启动 dev server |
| `pnpm test:e2e:ui` | Playwright 浏览器 UI 界面 | 是 | 交互式调试 |
| `pnpm test:e2e:debug` | Playwright Debug 模式 | 是 | 支持断点调试 |
| `pnpm test:all` | 单元测试 + E2E 测试 | 是 | 最完整的测试验证 |

### 3.2 按文件/目录运行特定测试

```bash
# 运行指定的单元测试文件
pnpm vitest run tests/unit/api/system-user.test.ts

# 运行指定的 E2E 测试文件
pnpm playwright test tests/e2e/workflow.spec.ts

# 运行匹配模式的测试
pnpm vitest run --grep "用户管理"
pnpm playwright test --grep "登录"

# 仅运行单个测试套件中的特定用例
pnpm vitest run -t "用户列表应该正确加载"
pnpm playwright test -t "登录页面应该正确加载"
```

### 3.3 Playwright 特定参数

```bash
# 在 Chromium 上运行（最快）
pnpm playwright test --project=chromium

# 在 Firefox 上运行
pnpm playwright test --project=firefox

# 在 WebKit 上运行
pnpm playwright test --project=webkit

# 禁用并发，运行全部测试
pnpm playwright test --workers=1

# 在已运行的 dev server 上运行（跳过 webServer 启动）
pnpm playwright test --reuse-existing-server
```

---

## 四、测试文件说明

### 4.1 测试目录结构

```
ruoyi-plus-soybean-master/
├── tests/
│   ├── e2e/                          # E2E 端到端测试
│   │   ├── *.spec.ts                 # 测试文件
│   │   └── utils/                    # E2E 工具函数
│   │       ├── index.ts              # 统一导出
│   │       ├── test-helpers.ts        # 登录/用户辅助函数
│   │       ├── wait-helpers.ts        # 等待/弹窗辅助函数
│   │       ├── data-helpers.ts        # 测试数据生成函数
│   │       └── navigation-helpers.ts  # 导航辅助函数
│   └── unit/                         # 单元测试
│       ├── api/                      # API 层测试（axios mock）
│       ├── components/               # 组件测试（Vue Test Utils）
│       ├── views/                    # 视图/页面测试
│       ├── utils/                    # 工具函数测试
│       └── types/                    # 类型定义测试
├── src/
│   └── test/
│       ├── *.test.ts                 # 特殊测试（如性能测试）
│       └── setup.ts                  # 全局 Mock 配置
├── vitest.config.ts                  # Vitest 配置文件
└── playwright.config.ts              # Playwright 配置文件
```

### 4.2 E2E 测试文件清单（共 48 个）

| 序号 | 文件名 | 覆盖模块 |
|------|--------|---------|
| 1 | `login.spec.ts` | 登录 / 登出 |
| 2 | `bi.spec.ts` | 商业智能首页 |
| 3 | `bi-dashboard.spec.ts` | BI 仪表盘 |
| 4 | `system-management.spec.ts` | 系统管理（用户/角色/部门/字典/租户/岗位/配置） |
| 5 | `system-settings.spec.ts` | 系统设置 |
| 6 | `system-tools-full.spec.ts` | 系统工具（代码生成/字典/水印/图集/OSS配置/上下文菜单/性能） |
| 7 | `monitor.spec.ts` | 系统监控首页 |
| 8 | `monitor-full.spec.ts` | 监控完整（在线用户/操作日志/缓存/日志/系统对比） |
| 9 | `monitor-advanced.spec.ts` | 监控高级（定时任务/告警/线程/登录日志/WebSocket） |
| 10 | `workflow.spec.ts` | 流程管理首页 |
| 11 | `workflow-tasks.spec.ts` | 流程任务（待办/已办/流程定义/发起流程） |
| 12 | `form-designer.spec.ts` | 表单设计器 |
| 13 | `form-designer-full.spec.ts` | 表单设计器完整功能 |
| 14 | `contract.spec.ts` | 合同管理 |
| 15 | `contract-full.spec.ts` | 合同完整功能（仪表盘/列表/详情/计划） |
| 16 | `personnel.spec.ts` | 人事管理（档案/合同/工资） |
| 17 | `meeting.spec.ts` | 会议管理 |
| 18 | `meeting-library-full.spec.ts` | 会议 + 知识库 + 百科完整功能 |
| 19 | `wiki.spec.ts` | 百科管理 |
| 20 | `library.spec.ts` | 知识库管理 |
| 21 | `community-forum-full.spec.ts` | 社区论坛完整功能 |
| 22 | `oa-contracts-full.spec.ts` | OA 合同/会议/项目/任务/专题/工单 |
| 23 | `oa-project-full.spec.ts` | OA 项目扩展功能 |
| 24 | `project.spec.ts` | 项目管理（看板/甘特图/日历/工作台） |
| 25 | `recruit.spec.ts` | 招聘管理 |
| 26 | `product.spec.ts` | 产品管理 |
| 27 | `price.spec.ts` | 价格管理 |
| 28 | `service.spec.ts` | 服务管理 |
| 29 | `file-library.spec.ts` | 文件库 |
| 30 | `file-library-notes-atlas.spec.ts` | 文件库 + 笔记 + 图集 |
| 31 | `im.spec.ts` | 即时通讯 |
| 32 | `search.spec.ts` | 全局搜索 |
| 33 | `menu-admin.spec.ts` | 菜单管理 |
| 34 | `app-admin.spec.ts` | 应用管理 |
| 35 | `cms.spec.ts` | CMS 基础 |
| 36 | `cms-advanced.spec.ts` | CMS 高级 |
| 37 | `cms-market-hhy-full.spec.ts` | CMS + 市场 + HHY 模块 |
| 38 | `database.spec.ts` | 数据库管理 |
| 39 | `workrecord.spec.ts` | 工作记录 |
| 40 | `onlineform.spec.ts` | 在线表格 |
| 41 | `questionnaire.spec.ts` | 问卷管理 |
| 42 | `notifications.spec.ts` | 通知中心 |
| 43 | `profile.spec.ts` | 个人中心 |
| 44 | `role.spec.ts` | 角色管理 |
| 45 | `design-full.spec.ts` | 设计器模块（首页/编辑器/预览/模板/收藏） |
| 46 | `business-advanced-full.spec.ts` | 业务专题 + 特殊系统 + 轮播 + 问答 |
| 47 | `personal-settings-full.spec.ts` | 个人设置 + 用户中心 + 通知 |
| 48 | `navigation.spec.ts` | 全局导航测试 |

### 4.3 单元测试文件统计

| 类型 | 数量 | 说明 |
|------|------|------|
| API 层测试 | ~113 个 | 使用 `axios-mock-adapter` Mock API |
| 视图层测试 | ~533 个 | 覆盖 `src/views/` 下的页面 |
| 组件层测试 | ~81 个 | 覆盖 `src/components/` 下的组件 |
| 工具函数测试 | ~7 个 | 覆盖 `src/utils/` 下的工具 |
| 类型定义测试 | ~17 个 | 覆盖 `src/types/` 下的类型 |
| 其他测试 | ~15 个 | 性能测试、特殊场景测试等 |
| **合计** | **~805 个** | 涵盖所有核心业务模块 |

---

## 五、单元测试编写规范

### 5.1 API 层测试（axios-mock-adapter）

所有 API 测试文件放在 `tests/unit/api/` 目录下，按模块分组。

**命名规范**：API 模块名 + `.test.ts`

**基本模板**：

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { fetchGetXxxList, fetchCreateXxx } from '@/service/api/xxx';

describe('[模块名] API', () => {
  let mock: InstanceType<typeof MockAdapter>;

  beforeEach(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.restore();
  });

  it('应该正确获取列表数据', async () => {
    const mockData = { rows: [{ id: 1, name: '测试' }], total: 1 };
    mock.onGet('/api/xxx/list').reply(200, mockData);

    const result = await fetchGetXxxList({ pageNum: 1, pageSize: 10 });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].name).toBe('测试');
  });

  it('应该正确处理分页参数', async () => {
    mock.onGet(/\/api\/xxx\/list/).reply(200, { rows: [], total: 0 });
    const result = await fetchGetXxxList({ pageNum: 2, pageSize: 20 });
    expect(result.total).toBe(0);
  });

  it('创建失败时应该抛出错误', async () => {
    mock.onPost('/api/xxx').reply(500, { msg: '服务器错误' });
    await expect(fetchCreateXxx({ name: '测试' })).rejects.toThrow();
  });
});
```

### 5.2 视图层测试（Vue Test Utils）

所有视图测试文件放在 `tests/unit/views/` 目录下。

**命名规范**：`模块名-子模块名-页面名.test.ts`（目录层级用连字符扁平化）

**基本模板**：

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHistory } from 'vue-router';
import XxxPage from '@/views/xxx/index.vue';

// Mock API
vi.mock('@/service/api/xxx', () => ({
  fetchXxxList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  fetchDeleteXxx: vi.fn().mockResolvedValue({ code: 200 }),
}));

describe('[页面名] 视图测试', () => {
  let wrapper: ReturnType<typeof mount>;
  let router: ReturnType<typeof createRouter>;

  beforeEach(async () => {
    router = createRouter({
      history: createWebHistory(),
      routes: [{ path: '/xxx', component: { template: '<div />' } }],
    });
    const pinia = createPinia();

    wrapper = mount(XxxPage, {
      global: { plugins: [router, pinia], stubs: { transitions: false } },
    });
    await nextTick();
  });

  it('页面应该正确渲染', () => {
    expect(wrapper.find('.page-container').exists()).toBe(true);
  });

  it('搜索功能应该正常工作', async () => {
    const searchInput = wrapper.find('input');
    await searchInput.setValue('关键字');
    await wrapper.find('button').trigger('click');
    // 断言搜索后的结果
  });
});
```

### 5.3 组件层测试

所有组件测试文件放在 `tests/unit/components/` 目录下。

**命名规范**：`组件目录名-组件名.test.ts`（多层嵌套用连字符分隔）

**基本模板**：

```typescript
import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import XxxComponent from '@/components/xxx/XxxComponent.vue';

describe('[组件名] 组件测试', () => {
  it('props 传递正确', () => {
    const wrapper = mount(XxxComponent, {
      props: { title: '测试标题', value: 'test' },
    });
    expect(wrapper.props('title')).toBe('测试标题');
  });

  it('点击事件应该正确触发', async () => {
    const handleClick = vi.fn();
    const wrapper = mount(XxxComponent, {
      emits: ['click'],
      props: { onClick: handleClick },
    });
    await wrapper.trigger('click');
    expect(handleClick).toHaveBeenCalled();
  });

  it('条件渲染应该正确', () => {
    const wrapper = mount(XxxComponent, { props: { visible: false } });
    expect(wrapper.find('.modal').exists()).toBe(false);
  });
});
```

### 5.4 全局 Mock 配置

`src/test/setup.ts` 中已配置了以下全局 Mock，无需在每个测试文件中重复引入：

```typescript
// 浏览器 API Mock
window.matchMedia = vi.fn().mockReturnValue({ matches: false });
window.ResizeObserver = vi.fn().mockReturnValue({ observe: vi.fn(), disconnect: vi.fn() });
HTMLCanvasElement.prototype.getContext = vi.fn();
window.scrollTo = vi.fn();

// Vue Mock
vi.mock('vue', async () => {
  const actual = await vi.importActual('vue');
  return { ...actual, nextTick: (cb: Function) => cb() };
});

// axios Mock
vi.mock('axios', () => ({
  default: {
    create: vi.fn().mockReturnThis(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  create: vi.fn(),
}));

// Router / Pinia Mock
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ path: '/', query: {}, params: {} }),
}));
vi.mock('pinia', () => ({ createPinia: vi.fn().mockReturnValue({ use: vi.fn() }) }));
```

---

## 六、E2E 测试编写规范

### 6.1 基本结构

```typescript
/**
 * [模块名] E2E 测试
 * @description [简要描述测试覆盖的功能]
 */
import { test, expect, Page } from '@playwright/test';
import { ensureLoggedIn, TEST_USERS } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalOpen, waitForModalClose, waitForNotification } from './utils/wait-helpers';

/** 页面对象类（推荐用于复杂页面） */
class XxxPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/xxx');
    await waitForLoadingSpinner(this.page);
  }

  async search(keyword: string) {
    await this.page.getByPlaceholder('请输入关键字').fill(keyword);
    await this.page.getByRole('button', { name: '搜索' }).click();
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('[模块名称]', () => {
  // 每个测试前自动登录
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('[场景描述] - 页面加载', async ({ page }) => {
    await page.goto('/xxx');
    await waitForLoadingSpinner(page);
    await expect(page).toHaveTitle(/xxx/);
    await expect(page.locator('.page-container')).toBeVisible();
  });

  test('[场景描述] - 搜索功能', async ({ page }) => {
    const xxxPage = new XxxPage(page);
    await xxxPage.goto();
    await xxxPage.search('测试关键字');
    // 断言搜索结果
  });

  test('[场景描述] - 边界条件（空数据）', async ({ page }) => {
    await page.goto('/xxx');
    await waitForLoadingSpinner(page);
    // 断言空状态展示
    await expect(page.locator('.empty-state')).toBeVisible();
  });
});
```

### 6.2 页面对象模型（POM）建议

对于复杂页面，建议使用 Page Object 模式：

```typescript
// tests/e2e/pages/WorkflowTaskPage.ts
export class WorkflowTaskPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/workflow/task');
    await waitForLoadingSpinner(this.page);
  }

  async search(keyword: string) {
    await this.page.getByPlaceholder('流程名称').fill(keyword);
    await this.page.getByRole('button', { name: '搜索' }).click();
    await waitForLoadingSpinner(this.page);
  }

  async approveTask(taskName: string) {
    await this.page.locator(`tr:has-text("${taskName}")`).first().click();
    await waitForModalOpen(this.page);
    await this.page.getByRole('button', { name: '通过' }).click();
    await waitForNotification(this.page, '审批成功');
  }
}
```

### 6.3 常用断言模式

```typescript
// 页面元素存在
await expect(page.locator('.element')).toBeVisible();
await expect(page.locator('.element')).toHaveCount(3);

// 输入框值
await expect(page.getByRole('textbox')).toHaveValue('test');
await expect(page.locator('input')).toHaveValue('');

// 按钮状态
await expect(page.getByRole('button', { name: '提交' })).toBeEnabled();
await expect(page.getByRole('button', { name: '删除' })).toBeDisabled();

// 表格数据
await expect(page.locator('table tbody tr').first()).toContainText('测试数据');

// 分页信息
await expect(page.locator('.pagination')).toContainText('共 100 条');
```

---

## 七、测试工具函数说明

### 7.1 登录辅助函数（`tests/e2e/utils/test-helpers.ts`）

```typescript
import { login, logout, ensureLoggedIn, TEST_USERS } from './utils/test-helpers';

// 自动登录（推荐）
await ensureLoggedIn(page, TEST_USERS.admin);

// 手动登录
await login(page, { username: 'admin', password: 'admin123' });

// 登出
await logout(page);

// 可用的测试用户
TEST_USERS.admin   // 管理员账号
TEST_USERS.user    // 普通用户账号
```

### 7.2 等待辅助函数（`tests/e2e/utils/wait-helpers.ts`）

```typescript
import { waitForLoadingSpinner, waitForModalOpen, waitForModalClose, waitForNotification } from './utils/wait-helpers';

// 等待加载动画消失
await waitForLoadingSpinner(page);

// 等待弹窗打开
await waitForModalOpen(page);

// 等待弹窗关闭
await waitForModalClose(page);

// 等待通知消息出现
await waitForNotification(page, '操作成功');

// 自定义等待
await page.waitForSelector('.element', { state: 'visible', timeout: 5000 });
await page.waitForResponse(/api\/xxx/, { timeout: 10000 });
```

### 7.3 数据辅助函数（`tests/e2e/utils/data-helpers.ts`）

```typescript
import { generateRandomName, generateRandomPhone, generateRandomEmail } from './utils/data-helpers';

// 生成随机姓名
const name = generateRandomName();

// 生成随机手机号
const phone = generateRandomPhone();

// 生成随机邮箱
const email = generateRandomEmail();
```

### 7.4 导航辅助函数（`tests/e2e/utils/navigation-helpers.ts`）

```typescript
import { navigateToMenu, switchTab, goBack } from './utils/navigation-helpers';

// 通过菜单路径导航
await navigateToMenu(page, '系统管理', '用户管理');

// 切换 Tab
await switchTab(page, '待办');

// 返回上一页
await goBack(page);
```

---

## 八、调试与排查

### 8.1 单元测试调试

```bash
# 监听模式（推荐开发时使用）
pnpm test:watch

# 在浏览器 UI 中调试
pnpm test:ui
```

**Vitest UI 界面**：访问 http://localhost:51204/__vitest__/ 可视化查看测试结果。

### 8.2 E2E 测试调试

```bash
# Playwright Debug 模式（推荐）
pnpm test:e2e:debug

# 单文件 Debug
pnpm playwright test tests/e2e/workflow.spec.ts --debug

# 查看 Playwright 报告
pnpm playwright show-report
```

**Playwright 报告目录**：`playwright-report/index.html`

### 8.3 常见错误排查

| 错误信息 | 原因 | 解决方法 |
|---------|------|---------|
| `Timeout: waiting for selector` | 元素未找到或加载过慢 | 增加 `timeout` 或使用 `waitForSelector` |
| `page.goto: net::ERR_CONNECTION_REFUSED` | 后端服务未启动 | 启动 `pnpm dev` 或检查后端服务 |
| `axios mock: No mock found` | API 未配置 Mock | 在测试中使用 `new MockAdapter(axios)` 配置 |
| `Cannot find module '@/xxx'` | 路径别名未识别 | 检查 `vitest.config.ts` 中的 `resolve.alias` 配置 |
| `Error: cross-env not found` | 缺少环境变量 | 复制 `.env.example` 为 `.env` |

### 8.4 查看测试覆盖率

```bash
# 生成覆盖率报告
pnpm test:coverage

# 打开 HTML 覆盖率报告
# 报告位于 coverage/index.html
```

---

## 九、覆盖率要求

项目当前配置的覆盖率阈值（`vitest.config.ts`）：

| 指标 | 当前阈值 | 建议值 |
|------|---------|--------|
| 行覆盖率 | 40% | 70% |
| 函数覆盖率 | 40% | 70% |
| 分支覆盖率 | 30% | 60% |
| 语句覆盖率 | 40% | 70% |

> **说明**：覆盖率阈值是代码质量的一个参考指标，不是强制要求。重点关注测试用例的覆盖范围，而非单纯的数字。可以使用 `pnpm test:coverage` 查看详细报告，逐步提升覆盖率。

---

## 十、常见问题

### Q1: E2E 测试找不到登录页面？

检查是否已在 `beforeEach` 中调用 `ensureLoggedIn`。Playwright 测试默认不携带登录态，需要每个测试前登录：

```typescript
test.beforeEach(async ({ page }) => {
  await ensureLoggedIn(page, TEST_USERS.admin);
});
```

### Q2: 单元测试中 API 调用报 `undefined`？

检查是否在测试文件中正确配置了 `vi.mock`。如果 `src/test/setup.ts` 中已有全局 Mock，确保测试文件中没有重复 `vi.mock` 导致覆盖。

### Q3: E2E 测试运行太慢？

- 使用 `pnpm test:e2e --project=chromium` 只在 Chromium 上运行（最快）
- 使用 `pnpm test:e2e --workers=4` 增加并发 worker 数量（最多不超过 CPU 核心数）
- 检查 `playwright.config.ts` 中 `retries` 是否为 0（CI 环境可设为 2，本地开发设为 0）

### Q4: 如何只测试单个页面/组件？

```bash
# 单元测试
pnpm vitest run tests/unit/views/system-user.test.ts

# E2E 测试
pnpm playwright test tests/e2e/workflow.spec.ts
```

### Q5: 测试报告在哪里？

- **单元测试报告**：`coverage/index.html`（HTML）或终端输出（文本）
- **E2E 测试报告**：`playwright-report/index.html`

### Q6: Mock 数据与真实数据不一致？

所有单元测试使用 `axios-mock-adapter` 完全 Mock 数据，确保测试完全可控。如需测试真实 API，改为手动在浏览器中操作，或启动后端服务后运行 E2E 测试。

---

## 附录 A：Vitest 配置参考（`vitest.config.ts`）

```typescript
// 关键配置项
{
  globals: true,                    // 全局注入 describe/it/expect 等
  environment: 'jsdom',              // 使用 jsdom 模拟浏览器环境
  setupFiles: ['./src/test/setup.ts'], // 测试前运行的全局 Mock 配置
  include: [                        // 测试文件匹配模式
    'src/**/*.{test,spec}.{ts,tsx,vue}',
    'src/test/**/*.{ts,tsx,vue}',
    'tests/**/*.{test,spec}.{ts,tsx,vue}'
  ],
  exclude: ['node_modules/**', 'dist/**', '**/*.md'],
  coverage: {
    provider: 'v8',
    reporter: ['text', 'json', 'html', 'lcov'],
    reportsDirectory: './coverage',
    thresholds: { lines: 40, functions: 40, branches: 30, statements: 40 }
  },
  testTimeout: 10000,              // 单个测试超时 10 秒
  fileParallelism: false,           // 禁用文件级并发
  maxThreads: 2,                    // 最多 2 个并发线程
}
```

## 附录 B：Playwright 配置参考（`playwright.config.ts`）

```typescript
// 关键配置项
{
  testDir: './tests/e2e',           // E2E 测试目录
  testMatch: '**/*.spec.ts',       // 测试文件匹配模式
  fullyParallel: true,              // 测试文件级并行
  workers: 2,                      // 最多 2 个并发 worker
  retries: 2,                       // 失败重试 2 次
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['list']
  ],
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1920, height: 1080 },
    actionTimeout: 10000,           // 操作超时 10 秒
    navigationTimeout: 30000,       // 导航超时 30 秒
    trace: { mode: 'retain-on-failure', screenshot: 'only-on-failure' },
    screenshot: { mode: 'only-on-failure', fullPage: true },
    video: { mode: 'retain-on-failure', size: 1920 },
    headless: true
  },
  projects: [chromium, firefox, webkit],  // 多浏览器测试
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000
  },
  timeout: 30000,                  // 单个测试超时 30 秒
  expect: { timeout: 5000 }         // 断言超时 5 秒
}
```

---

*本文档由 AI 自动生成并维护。如有更新需求，请提交 Issue 或 Pull Request。*
