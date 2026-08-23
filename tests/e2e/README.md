# E2E 测试

本目录包含项目的端到端（E2E）测试，使用 Playwright 框架编写。

## 测试文件

- `recruit.spec.ts` - 招聘管理功能测试
- `service.spec.ts` - 服务管理功能测试
- `personnel.spec.ts` - 人员管理功能测试
- `bi-dashboard.spec.ts` - BI 仪表盘功能测试
- `fixtures.ts` - 测试辅助函数和自定义 fixtures

## 快速开始

### 1. 安装 Playwright

```bash
pnpm add -D @playwright/test
pnpm playwright install chromium
```

### 2. 运行测试

运行所有测试：

```bash
pnpm playwright test
```

运行特定测试文件：

```bash
pnpm playwright test recruit.spec.ts
pnpm playwright test service.spec.ts
pnpm playwright test personnel.spec.ts
pnpm playwright test bi-dashboard.spec.ts
```

运行测试并查看报告：

```bash
pnpm playwright test --reporter=html
pnpm playwright show-report
```

### 3. 调试模式

以 UI 模式运行测试：

```bash
pnpm playwright test --ui
```

以 headed 模式运行（可见浏览器）：

```bash
pnpm playwright test --headed
```

### 4. 单个测试

运行单个测试用例：

```bash
pnpm playwright test -g "测试用例名称"
```

## 测试结构

### 页面对象模式

每个测试模块都包含一个页面对象类，提供：

- 页面导航方法 (`goto`)
- 页面元素选择器
- 常用操作方法
- 表单填充方法

示例：

```typescript
class RecruitPage {
  async goto() {
    await this.page.goto('/recruit');
  }

  getCreateButton() {
    return this.page.locator('button:has-text("创建")');
  }
}
```

### describe 分组

测试按功能模块分组：

```typescript
describe('招聘岗位管理', () => {
  describe('招聘岗位列表查询', () => {
    test('应该能够加载列表', async ({ page }) => {
      // 测试代码
    });
  });

  describe('创建招聘岗位', () => {
    test('应该能够创建新岗位', async ({ page }) => {
      // 测试代码
    });
  });
});
```

## 测试覆盖

### 招聘管理 (recruit.spec.ts)

- [ ] 招聘岗位列表查询
  - [ ] 加载列表
  - [ ] 关键词搜索
  - [ ] 岗位类型筛选
  - [ ] 工作地点筛选
  - [ ] 视图模式切换
  - [ ] 分页功能
- [ ] 创建招聘岗位
  - [ ] 打开创建对话框
  - [ ] 填写岗位信息
  - [ ] 表单验证
  - [ ] 取消创建
- [ ] 编辑招聘岗位
- [ ] 删除招聘岗位
- [ ] 简历列表查询
- [ ] 简历详情查看

### 服务管理 (service.spec.ts)

- [ ] 服务列表
  - [ ] 加载列表
  - [ ] 搜索和筛选
  - [ ] 视图切换
- [ ] 创建服务
  - [ ] 基本信息
  - [ ] 封面图片上传
  - [ ] 详细介绍
  - [ ] 服务价格
- [ ] 服务详情
  - [ ] 详情页加载
  - [ ] 页签切换
- [ ] 服务审核
  - [ ] 审核通过
  - [ ] 审核拒绝
- [ ] 编辑和删除

### 人员管理 (personnel.spec.ts)

- [ ] 人员列表
  - [ ] 加载列表
  - [ ] 搜索和筛选
  - [ ] 统计概览
- [ ] 添加人员
  - [ ] 基本信息
  - [ ] 联系方式
  - [ ] 部门选择
  - [ ] 头像上传
  - [ ] 批量导入
- [ ] 编辑人员信息
- [ ] 人员详情查看
  - [ ] 基本信息
  - [ ] 工作经历
  - [ ] 教育经历
  - [ ] 合同信息
- [ ] 人员管理功能

### BI 报表 (bi-dashboard.spec.ts)

- [ ] 仪表盘加载
  - [ ] 页面加载
  - [ ] 数据概览卡片
  - [ ] 图表组件
- [ ] 图表交互
  - [ ] 柱状图、饼图、折线图
  - [ ] 数据点点击
  - [ ] 类型切换
  - [ ] 悬停提示
- [ ] 数据筛选
  - [ ] 日期范围选择
  - [ ] 快速日期选项
  - [ ] 项目/部门/人员筛选
  - [ ] 清除/重置筛选
- [ ] 导出功能
  - [ ] Excel 导出
  - [ ] PDF 导出
  - [ ] CSV 导出
  - [ ] 导出进度和结果
- [ ] 刷新功能
- [ ] 响应式布局

## 配置说明

配置文件 `playwright.config.ts` 包含：

- 测试目录和匹配规则
- 并行执行配置
- 测试报告设置
- 浏览器设备配置
- Web 服务器配置

### 环境变量

```bash
BASE_URL=http://localhost:5180    # 测试环境 URL
CI=true                           # CI 环境标识
```

## 最佳实践

1. **使用页面对象**：封装页面元素和操作
2. **等待异步加载**：使用 `waitForSelector` 和 `waitForLoadState`
3. **选择器优先级**：data-testid > role > text > CSS
4. **独立测试**：每个测试应独立运行，不依赖其他测试
5. **失败截图**：自动捕获失败时的截图
6. **超时处理**：设置合理的超时时间

## 常见问题

### Q: 测试运行失败，提示找不到元素？

检查：
- 元素是否在视口内
- 元素是否需要滚动
- 元素是否需要等待加载
- 选择器是否正确

### Q: 如何调试失败的测试？

```bash
# 使用 UI 模式
pnpm playwright test --ui

# 生成跟踪文件
pnpm playwright test --trace on-first-retry

# 查看跟踪
pnpm playwright show-trace trace.zip
```

### Q: 如何添加新的测试？

1. 在 `tests/e2e/` 目录创建新的 `.spec.ts` 文件
2. 使用页面对象模式组织代码
3. 按照 `describe` 分组结构组织测试用例
4. 更新本 README 的测试覆盖列表

## 参考资料

- [Playwright 官方文档](https://playwright.dev/docs/intro)
- [Playwright 测试指南](https://playwright.dev/docs/test-assertions)
- [页面对象模式](https://playwright.dev/docs/test-pom)
