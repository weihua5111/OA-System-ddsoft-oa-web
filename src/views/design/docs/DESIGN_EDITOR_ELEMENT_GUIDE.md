# 设计编辑器元素扩展指南

> 本文档详细说明如何在设计编辑器（`/design/editor`）的左侧面板中增加新的可拖拽业务组件元素。参考本指南，可快速添加任意新元素。

---

## 目录

1. [架构概览](#1-架构概览)
2. [增加新元素的完整步骤](#2-增加新元素的完整步骤)
   - [Step 1：添加类型枚举](#step-1添加类型枚举)
   - [Step 2：注册尺寸和名称配置](#step-2注册尺寸和名称配置)
   - [Step 3：创建 Viewer 组件](#step-3创建-viewer-组件)
   - [Step 4：注册 Viewer 到容器组件](#step-4注册-viewer-到容器组件)
   - [Step 5：注册元素到左侧面板](#step-5注册元素到左侧面板)
3. [通用元素类型说明](#3-通用元素类型说明)
4. [文件清单速查](#4-文件清单速查)
5. [常见问题](#5-常见问题)

---

## 1. 架构概览

设计编辑器采用 **Fabric.js 画布 + Vue 3 覆盖层** 双层架构：

```
┌─────────────────────────────────────────────────────┐
│  左侧面板 EditorPool.vue                           │
│  ├── 定义各元素的 UI 入口（el-col + 图标）           │
│  ├── @mousedown/@mouseup → 点击创建                 │
│  └── @dragstart → 拖拽创建                          │
│  └── isBusinessComponentDragging 标记区分点击/拖拽     │
└──────────────────────┬──────────────────────────────┘
                       │ createBusinessComponentElement()
┌──────────────────────▼──────────────────────────────┐
│  useHandleCreate.ts                                │
│  ├── sizeConfig → 尺寸/颜色配置                      │
│  ├── getBusinessComponentName() → 中文名称           │
│  └── createBusinessComponentElement() → 创建画布对象  │
└──────────────────────┬──────────────────────────────┘
                       │ on('object:added')
┌──────────────────────▼──────────────────────────────┐
│  BusinessContainer/index.vue                        │
│  ├── 注册各 Viewer 组件（import）                  │
│  ├── containerOverlays → 同步覆盖层位置             │
│  └── v-if 条件渲染对应 Viewer                      │
└──────────────────────┬──────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────┐
│  viewers/xxxViewer.vue                           │
│  └── 实际渲染业务内容的 Vue 组件                     │
└─────────────────────────────────────────────────────┘
```

---

## 2. 增加新元素的完整步骤

### Step 1：添加类型枚举

**文件**：`src/views/design/types/businessContainer.ts`

找到 `BusinessContentType` 类型定义，在其中新增元素类型字符串值：

```typescript
export type BusinessContentType =
  'page' | 'menu' | 'carousel' | 'app' | 'folder'
  | 'articleList' | 'search' | 'serviceHall' | 'procurement'
  // 👇 在这里新增你的元素类型，例如：
  | 'employeeService'   // 自助平台
  | 'appWorkbench'      // 应用门户
  | 'helpCenter'        // 帮助中心
  | 'projectManage'     // 项目管理
  | 'contractManage'    // 合同管理
```

> **命名规范**：使用小写驼峰（camelCase），英文命名，建议 2-4 个单词缩写，如 `employeeService`、`contractManage`。

---

### Step 2：注册尺寸和名称配置

**文件**：`src/views/design/hooks/useHandleCreate.ts`

#### 2.1 添加尺寸和颜色配置

找到 `createBusinessComponentElement` 函数中的 `sizeConfig` 对象，新增配置：

```typescript
const sizeConfig: Record<BusinessContentType, { width: number; height: number; fill: string }> = {
  // ... 已有配置保持不变 ...

  // 👇 新增元素尺寸配置示例：
  employeeService: { width: 1200, height: 700, fill: '#165DFF' }, // 自助平台 - 科技蓝
  appWorkbench:   { width: 1200, height: 700, fill: '#2D5BFF' }, // 应用门户 - 深蓝
  helpCenter:     { width: 1200, height: 700, fill: '#165DFF' }, // 帮助中心 - 蓝色
  projectManage:  { width: 1200, height: 700, fill: '#2196F3' }, // 项目管理 - 蓝色
  contractManage: { width: 1200, height: 700, fill: '#00B42A' }  // 合同管理 - 绿色
};
```

> **width/height**：元素默认尺寸（像素），通常 1200x700 是适合工作区的合理大小。  
> **fill**：元素在画布上的填充色（调试用，实际内容由 Viewer 渲染）。

#### 2.2 添加中文名称映射

找到 `getBusinessComponentName` 函数中的 `nameMap` 对象，新增：

```typescript
const nameMap: Record<BusinessContentType, string> = {
  // ... 已有配置保持不变 ...

  // 👇 新增元素中文名称：
  employeeService: '自助平台',
  appWorkbench:   '应用门户',
  helpCenter:     '帮助中心',
  projectManage:  '项目管理',
  contractManage: '合同管理'
};
```

---

### Step 3：创建 Viewer 组件

**文件**：`src/views/design/components/BusinessContainer/viewers/`

在 `viewers/` 目录下新建 Vue 组件文件，文件名规范：`XxxViewer.vue`（首字母大写，结尾为 Viewer）。

#### 3.1 Viewer 组件结构模板

```vue
<template>
  <div class="your-component-name">
    <!-- 这里放置你的业务界面内容 -->

    <!-- 示例：顶部导航 -->
    <header class="header">
      <div class="logo">组件标题</div>
      <nav class="nav">
        <div
          v-for="item in navItems"
          :key="item.id"
          :class="['nav-item', { active: activeNav === item.id }]"
          @click="activeNav = item.id"
        >
          {{ item.name }}
        </div>
      </nav>
    </header>

    <!-- 示例：主体内容（按 tab/page 切换） -->
    <main class="main">
      <div v-if="activeNav === 'home'" class="page-home">
        <!-- 首页内容 -->
      </div>
      <div v-if="activeNav === 'list'" class="page-list">
        <!-- 列表页内容 -->
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'

// 状态定义
const activeNav = ref('home')

// 导航数据
const navItems = [
  { id: 'home', name: '首页' },
  { id: 'list', name: '列表' },
  { id: 'detail', name: '详情' },
]

// 业务数据
const listData = ref([
  { id: 1, title: '示例数据1' },
  { id: 2, title: '示例数据2' },
])
</script>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  /* ⚠️ 注意：viewer 是嵌入到 BusinessContainer 覆盖层中的，
     宽度/高度由父容器控制，这里 width/height: 100% 很重要 */
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.your-component-name {
  width: 100%;
  min-height: 100%;
  background: #f5f7fa;
  overflow-y: auto;
}

/* 头部样式 */
.header {
  background: #fff;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.logo {
  font-size: 18px;
  font-weight: 700;
  color: #165DFF;
}
.nav {
  display: flex;
  gap: 8px;
}
.nav-item {
  padding: 8px 16px;
  font-size: 14px;
  color: #4e5969;
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.2s;
}
.nav-item:hover,
.nav-item.active {
  color: #165DFF;
  background: rgba(22, 93, 255, 0.08);
}

/* 内容区域 */
.main {
  padding: 16px 24px;
}
</style>
```

#### 3.2 Viewer 开发注意事项

1. **根元素样式**：根 div 始终设置 `width: 100%; min-height: 100%`
2. **scoped 样式**：使用 `<style scoped>` 避免污染其他组件
3. **SVG 图标**：优先使用内联 SVG，不要依赖外部 CDN
4. **图片**：可使用 `https://picsum.photos/` 等占位图，或 base64
5. **不要引用外部 JS**：所有逻辑用 Vue Composition API (`<script setup>`)
6. **响应式**：由于嵌入画布区域，使用固定或相对单位即可

---

### Step 4：注册 Viewer 到容器组件

**文件**：`src/views/design/components/BusinessContainer/index.vue`

#### 4.1 导入 Viewer

```typescript
import ServiceHallViewer from './viewers/ServiceHallViewer.vue'
// 👇 新增导入：
import EmployeeServiceViewer from './viewers/EmployeeServiceViewer.vue'
import AppCenterViewer from './viewers/AppCenterViewer.vue'
import HelpCenterViewer from './viewers/HelpCenterViewer.vue'
import ProjectViewer from './viewers/ProjectViewer.vue'
import ContractViewer from './viewers/ContractViewer.vue'
```

#### 4.2 在 template 中条件渲染 Viewer

找到 `bc-editor-overlays` 区域，在 `</div>` 之前添加：

```vue
<!-- 自助平台类型 -->
<EmployeeServiceViewer
  v-else-if="overlay.type === 'employeeService'"
  class="bc-employee-service-viewer"
/>

<!-- 应用门户类型 -->
<AppCenterViewer
  v-else-if="overlay.type === 'appWorkbench'"
  class="bc-app-workbench-viewer"
/>

<!-- 帮助中心类型 -->
<HelpCenterViewer
  v-else-if="overlay.type === 'helpCenter'"
  class="bc-help-center-viewer"
/>

<!-- 项目管理类型 -->
<ProjectViewer
  v-else-if="overlay.type === 'projectManage'"
  class="bc-project-viewer"
/>

<!-- 合同管理类型 -->
<ContractViewer
  v-else-if="overlay.type === 'contractManage'"
  class="bc-contract-viewer"
/>
```

> **顺序重要**：`v-else-if` 必须紧跟在已有的 `v-else-if` 链后面，不能插入到中间。

#### 4.3 扩展 ContainerOverlay 接口

找到 `ContainerOverlay` 接口定义，添加新字段：

```typescript
interface ContainerOverlay {
  // ... 已有字段 ...
  serviceHallConfig: any // 政务服务大厅配置
  // 👇 新增：
  employeeServiceConfig: any // 自助平台配置
  appWorkbenchConfig: any   // 应用门户配置
  helpCenterConfig: any    // 帮助中心配置
  projectManageConfig: any // 项目管理配置
  contractManageConfig: any // 合同管理配置
}
```

#### 4.4 在 updateOverlays 中添加类型处理

找到 `updateOverlays` 函数中处理配置的部分（通常在 `serviceHall` 处理块之后），添加：

```typescript
} else if (['employeeService', 'appWorkbench', 'helpCenter', 'projectManage', 'contractManage'].includes(contentType)) {
  // 新增系统类业务组件配置
  config = structuredClone(containerData.businessConfig)
}
```

#### 4.5 在 overlays.push 中添加配置字段

找到 `overlays.push` 调用，在其中添加：

```typescript
overlays.push({
  id: container.id as string,
  type: contentType,
  config,
  // ... 已有配置 ...
  serviceHallConfig: (contentType === 'serviceHall' || contentType === 'procurement') ? config : null,
  // 👇 新增配置字段：
  employeeServiceConfig: contentType === 'employeeService' ? config : null,
  appWorkbenchConfig: contentType === 'appWorkbench' ? config : null,
  helpCenterConfig: contentType === 'helpCenter' ? config : null,
  projectManageConfig: contentType === 'projectManage' ? config : null,
  contractManageConfig: contentType === 'contractManage' ? config : null,
  // ...
})
```

#### 4.6 添加 Viewer 样式

在文件底部的 `<style>` 中添加：

```scss
// 自助平台查看器样式
.bc-employee-service-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 应用门户查看器样式
.bc-app-workbench-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 帮助中心查看器样式
.bc-help-center-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理查看器样式
.bc-project-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 合同管理查看器样式
.bc-contract-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}
```

---

### Step 5：注册元素到左侧面板

**文件**：`src/views/design/views/Editor/CanvasLeft/Menu/components/EditorPool.vue`

#### 5.1 添加拖拽标记

找到 `isBusinessComponentDragging` ref，在其中新增类型键值对：

```typescript
const isBusinessComponentDragging = ref<Record<string, boolean>>({
  // ... 已有类型 ...
  serviceHall: false,
  procurement: false,
  // 👇 新增：
  employeeService: false,
  appWorkbench: false,
  helpCenter: false,
  projectManage: false,
  contractManage: false
})
```

#### 5.2 在系统分类中添加元素入口

找到 `<!-- 20260422-新增系统类业务组件 -->` 的 `<div class="edit-section">` 区域，在 `</el-row>` 之前添加：

```vue
<!-- 自助平台 -->
<el-col :span="8">
  <div
    class="item-box"
    draggable="true"
    @mousedown="handleBusinessComponentMouseDown('employeeService')"
    @mouseup="handleBusinessComponentMouseUp('employeeService')"
    @dragstart="(e) => handleBusinessComponentDragStart(e, 'employeeService')"
  >
    <!-- SVG 图标（使用合适的图形） -->
    <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="#165DFF" stroke-width="2"/>
      <path d="M3 9h18M9 21V9" stroke="#165DFF" stroke-width="2"/>
    </svg>
    <div class="mt-5px">自助平台</div>
  </div>
</el-col>

<!-- 应用门户 -->
<el-col :span="8">
  <div
    class="item-box"
    draggable="true"
    @mousedown="handleBusinessComponentMouseDown('appWorkbench')"
    @mouseup="handleBusinessComponentMouseUp('appWorkbench')"
    @dragstart="(e) => handleBusinessComponentDragStart(e, 'appWorkbench')"
  >
    <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
      <!-- 4宫格图标 -->
      <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
      <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
      <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
      <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
    </svg>
    <div class="mt-5px">应用门户</div>
  </div>
</el-col>

<!-- 帮助中心 -->
<el-col :span="8">
  <div
    class="item-box"
    draggable="true"
    @mousedown="handleBusinessComponentMouseDown('helpCenter')"
    @mouseup="handleBusinessComponentMouseUp('helpCenter')"
    @dragstart="(e) => handleBusinessComponentDragStart(e, 'helpCenter')"
  >
    <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10" fill="none" stroke="#165DFF" stroke-width="2"/>
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" fill="none" stroke="#165DFF" stroke-width="2"/>
      <line x1="12" y1="17" x2="12.01" y2="17" stroke="#165DFF" stroke-width="2"/>
    </svg>
    <div class="mt-5px">帮助中心</div>
  </div>
</el-col>

<!-- 项目管理 -->
<el-col :span="8">
  <div
    class="item-box"
    draggable="true"
    @mousedown="handleBusinessComponentMouseDown('projectManage')"
    @mouseup="handleBusinessComponentMouseUp('projectManage')"
    @dragstart="(e) => handleBusinessComponentDragStart(e, 'projectManage')"
  >
    <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="none" stroke="#2196F3" stroke-width="2"/>
    </svg>
    <div class="mt-5px">项目管理</div>
  </div>
</el-col>

<!-- 合同管理 -->
<el-col :span="8">
  <div
    class="item-box"
    draggable="true"
    @mousedown="handleBusinessComponentMouseDown('contractManage')"
    @mouseup="handleBusinessComponentMouseUp('contractManage')"
    @dragstart="(e) => handleBusinessComponentDragStart(e, 'contractManage')"
  >
    <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="#00B42A" stroke-width="2"/>
      <polyline points="14 2 14 8 20 8" fill="none" stroke="#00B42A" stroke-width="2"/>
      <line x1="16" y1="13" x2="8" y2="13" stroke="#00B42A" stroke-width="2"/>
      <line x1="16" y1="17" x2="8" y2="17" stroke="#00B42A" stroke-width="2"/>
    </svg>
    <div class="mt-5px">合同管理</div>
  </div>
</el-col>
```

---

## 3. 通用元素类型说明

### 现有元素类型一览

| 类型标识 | 中文名 | 默认尺寸 | 默认颜色 | 说明 |
|---------|--------|---------|---------|------|
| `page` | 页面 | 400x300 | 绿色 | 加载 URL/页面 |
| `menu` | 菜单 | 400x300 | 蓝色 | 顶部/左侧菜单 |
| `carousel` | 轮播图 | 600x300 | 紫色 | 图片轮播 |
| `app` | 应用 | 400x300 | 橙色 | 应用图标网格 |
| `folder` | 文件 | 400x300 | 棕色 | 文件管理 |
| `articleList` | 文章列表 | 400x400 | 粉红色 | 文章列表展示 |
| `search` | 搜索 | 500x60 | 蓝灰色 | 搜索框组件 |
| `serviceHall` | 办事平台 | 1200x700 | 蓝色 | 政务服务大厅 |
| `procurement` | 招标采购 | 1200x700 | 橙黄色 | 招标采购系统 |
| `employeeService` | 自助平台 | 1200x700 | 科技蓝 | 集团员工服务 |
| `appWorkbench` | 应用门户 | 1200x700 | 深蓝 | 应用中心 |
| `helpCenter` | 帮助中心 | 1200x700 | 蓝色 | 帮助文档中心 |
| `projectManage` | 项目管理 | 1200x700 | 蓝色 | 项目详情管理 |
| `contractManage` | 合同管理 | 1200x700 | 绿色 | 合同管理列表 |
| `hrManage` | 人事系统 | 1200x700 | 紫色 | 人事管理系统（16个功能模块） |
| `appCenter` | 应用中心 | 1200x700 | 深蓝 | 应用中心 |
| `homeTemplate` | 主页模板 | 1200x700 | 蓝色 | 主页模板 |
| `loginPage` | 登录页面 | 400x500 | 蓝色 | 登录页面 |
| `trainingPlatform` | 培训平台 | 1200x700 | 蓝色 | 培训平台（视频课程+热门推荐） |

---

## 4. 文件清单速查

| 操作 | 文件路径 | 修改内容 |
|------|---------|---------|
| 新增枚举 | `types/businessContainer.ts` | `BusinessContentType` 追加类型字符串 |
| 注册尺寸/名称 | `hooks/useHandleCreate.ts` | `sizeConfig` + `nameMap` |
| 新建 Viewer | `viewers/XxxViewer.vue` | 完整 Vue 组件 |
| 导入 Viewer | `components/BusinessContainer/index.vue` | import 语句 |
| 渲染 Viewer | `components/BusinessContainer/index.vue` | v-else-if 条件渲染 |
| 扩展接口 | `components/BusinessContainer/index.vue` | ContainerOverlay 接口 |
| 处理配置 | `components/BusinessContainer/index.vue` | updateOverlays 分支 |
| 覆盖层字段 | `components/BusinessContainer/index.vue` | overlays.push 配置字段 |
| Viewer 样式 | `components/BusinessContainer/index.vue` | .bc-xxx-viewer 样式 |
| 拖拽标记 | `views/Editor/.../EditorPool.vue` | isBusinessComponentDragging |
| 面板入口 | `views/Editor/.../EditorPool.vue` | el-col + SVG 元素 |

---

## 5. 常见问题

### Q1: 点击元素没有反应？
检查 `isBusinessComponentDragging` ref 中是否注册了该类型。点击创建依赖 `handleBusinessComponentMouseUp`，它会检查 `isBusinessComponentDragging[type]` 是否为 false。

### Q2: 拖拽后画布没有出现元素？
检查 `handleBusinessComponentDragStart` 中 dataTransfer 的 `contentType` 是否与 `BusinessContentType` 枚举值完全一致。区分大小写！

### Q3: Viewer 组件没有显示？
1. 检查 `BusinessContainer/index.vue` 中是否正确 import 了 Viewer 组件
2. 检查 `v-else-if="overlay.type === 'yourType'"` 的条件是否正确
3. 确认 `containerOverlays` 中存在对应类型的 overlay 对象

### Q4: Viewer 样式错位或溢出？
确保 Viewer 根 div 设置了 `width: 100%; height: 100%`，且 `.bc-xxx-viewer` 样式类设置了 `pointer-events: none; width: 100%; height: 100%`。

### Q5: 原有 HTML 页面如何转 Vue？
1. 将 `<body>` 内容移到 Vue `<template>` 中
2. `<style>` 内容移到 `<style scoped>` 中
3. `<script>` 中的全局变量和函数移到 `<script setup>` 的 ref/reactive/computed 中
4. HTML 事件（`onclick`）改为 Vue 事件（`@click`）
5. 原生 DOM 选择（`document.getElementById`）改为 Vue ref
6. 避免引用外部 JS 库，改用 Vue 生态替代

### Q6: 如何增加元素的配置面板（右侧设置）？
需要在 `BusinessContainer/index.vue` 的 `SettingsContent` 子组件中添加对应类型的配置 UI，或在 `settings/yourTypeConfig.vue` 中创建独立的配置面板。

---

## 快速检查清单

增加一个新元素前，确认以下所有步骤都已完成：

```
[ ] types/businessContainer.ts — BusinessContentType 新增类型
[ ] hooks/useHandleCreate.ts — sizeConfig 新增尺寸/颜色
[ ] hooks/useHandleCreate.ts — nameMap 新增中文名称
[ ] viewers/XxxViewer.vue — 创建完整的 Viewer 组件
[ ] BusinessContainer/index.vue — import Viewer
[ ] BusinessContainer/index.vue — v-else-if 渲染 Viewer
[ ] BusinessContainer/index.vue — ContainerOverlay 接口扩展
[ ] BusinessContainer/index.vue — updateOverlays 处理分支
[ ] BusinessContainer/index.vue — overlays.push 配置字段
[ ] BusinessContainer/index.vue — .bc-xxx-viewer 样式
[ ] EditorPool.vue — isBusinessComponentDragging 注册类型
[ ] EditorPool.vue — 系统分类添加 el-col 入口
[ ] 重启开发服务器验证
```

---

*文档版本：v1.0 | 更新日期：2026-04-22*
