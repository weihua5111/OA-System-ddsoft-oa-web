# 测试文档

本项目使用 Vitest 进行单元测试，使用 Playwright 进行端到端（E2E）测试。

---

## 目录结构

```
├── src/
│   ├── test/                      # 测试相关文件
│   │   ├── setup.ts              # 测试环境配置
│   │   └── types.ts              # 测试类型定义
│   └── **/*.{test,spec}.{ts,vue} # 单元测试文件
│
├── tests/
│   └── e2e/                       # E2E 测试
│       ├── config.ts             # 全局配置
│       └── *.spec.ts             # E2E 测试文件
│
├── vitest.config.ts              # Vitest 配置
├── TEST_GUIDE.md                 # 详细测试指南
└── package.json                  # 测试脚本
```

---

## 快速开始

### 环境要求

- Node.js >= 20.19.0
- pnpm >= 10.5.0
- Chromium / Firefox / WebKit 浏览器

### 安装依赖

```bash
pnpm install
```

### 安装 Playwright 浏览器

```bash
npx playwright install --with-deps chromium
```

---

## 测试脚本

| 脚本 | 说明 |
|------|------|
| `pnpm test` | 运行 Vitest 单元测试（默认 Vitest） |
| `pnpm test:run` | 单次运行单元测试 |
| `pnpm test:watch` | 监听模式，文件变化时重新测试 |
| `pnpm test:ui` | 打开 Vitest UI 界面 |
| `pnpm test:coverage` | 生成测试覆盖率报告 |
| `pnpm test:e2e` | 运行 Playwright E2E 测试 |
| `pnpm test:e2e:ui` | 打开 Playwright UI 模式 |
| `pnpm test:e2e:debug` | 调试模式 |
| `pnpm test:all` | 运行单元测试和 E2E 测试 |

---

## 单元测试 (Vitest)

### 运行测试

```bash
# 运行所有单元测试
pnpm test:run

# 监听模式
pnpm test:watch

# 打开 UI
pnpm test:ui
```

### 生成覆盖率报告

```bash
pnpm test:coverage
```

报告生成在 `coverage/` 目录，可用浏览器打开 `coverage/index.html` 查看。

### 编写测试

单元测试文件应放在 `src/` 目录下，命名格式为：

- `*.test.ts` - 功能测试
- `*.spec.ts` - 规格测试
- `*.test.vue.ts` - Vue 组件测试

示例：

```typescript
// src/utils/format.test.ts
import { describe, it, expect } from 'vitest';
import { formatDate } from './format';

describe('formatDate', () => {
  it('应正确格式化日期', () => {
    expect(formatDate('2024-01-15')).toBe('2024年1月15日');
  });
});
```

---

## 端到端测试 (Playwright)

### 运行测试

```bash
# 运行所有 E2E 测试
pnpm test:e2e

# UI 模式
pnpm test:e2e:ui

# 调试模式
pnpm test:e2e:debug
```

### 配置

E2E 测试配置位于 `tests/e2e/config.ts`，包含：

- 测试环境 URL
- API Mock 配置
- 登录凭据
- 全局测试数据
- 常用选择器

### 编写测试

E2E 测试文件应放在 `tests/e2e/` 目录，命名格式为 `*.spec.ts`。

示例：

```typescript
// tests/e2e/login.spec.ts
import { test, expect } from '@playwright/test';
import { loginCredentials } from './config';

test('登录功能', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('用户名').fill(loginCredentials.admin.username);
  await page.getByLabel('密码').fill(loginCredentials.admin.password);
  await page.getByRole('button', { name: '登录' }).click();

  await expect(page).toHaveURL('/dashboard');
});
```

---

## 测试环境配置

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `TEST_ENV` | 测试环境 | `development` |
| `TEST_ADMIN_USERNAME` | 管理员用户名 | `admin` |
| `TEST_ADMIN_PASSWORD` | 管理员密码 | `admin123` |
| `MOCK_ENABLED` | 启用 API Mock | `false` |

### 配置文件

`tests/e2e/config.ts` 中的 `environments` 对象定义了不同环境的配置：

```typescript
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
};
```

---

## 常见问题

### 测试超时

```bash
# 增加超时时间
npx vitest run --test-timeout=30000
```

### Playwright 无法连接

1. 确认应用正在运行
2. 检查 `baseURL` 配置
3. 检查端口是否正确

### 覆盖率报告为空

1. 确认测试文件被正确匹配
2. 运行 `pnpm test:coverage`
3. 查看控制台输出

详细问题排查请参考 [TEST_GUIDE.md](./TEST_GUIDE.md)。

---

## 最佳实践

### 单元测试

- 每个测试只验证一个功能点
- 使用清晰的测试描述
- 测试之间相互独立
- 使用 AAA 模式（Arrange-Act-Assert）

### E2E 测试

- 模拟真实用户行为
- 使用 Page Object 模式
- 优先测试核心业务流程
- 避免不稳定的断言

### 测试数据

使用 `tests/e2e/config.ts` 中的 `testData` 管理测试数据：

```typescript
import { testData } from './config';

// 使用测试数据
const user = testData.users[0];
```

---

## 相关资源

- [Vitest 文档](https://vitest.dev/)
- [Playwright 文档](https://playwright.dev/)
- [Vue Test Utils](https://vue-test-utils.vuejs.org/)

---

## 获取帮助

- 项目文档：https://docs.ruoyi.xlsea.cn
- Gitee Issues：https://gitee.com/xlsea/ruoyi-plus-soybean/issues
