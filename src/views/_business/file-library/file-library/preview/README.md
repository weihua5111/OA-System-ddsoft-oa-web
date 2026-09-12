# 文件预览模块 - 迁移文档

## 20260912 更新：预览降级链路

顺序（容错，非互斥）：

1. **kkFileView 优先**
2. kk 不通 → **Flyfish file-viewer**（`@/components/file-viewer`，需格式在 office preset 内）
3. 仍失败 → 本目录旧 PDF.js / vue-office / Excel，或下载

`VITE_FILE_VIEWER_ENABLED`：是否允许第 2 档降级（`N` 则跳过 file-viewer）。

---

## 迁移概述

本模块从 `trunk` 项目中的 Vue 2 + Ant Design Vue 代码迁移到 `soybean-master` 项目的 Vue 3 + Naive UI + TypeScript。

## 文件对应关系

| 源文件 (trunk) | 目标文件 (soybean-master) | 说明 |
|---------------|--------------------------|------|
| `pdfDetail.vue` | `index.vue` + `PdfPreview.vue` | PDF/Office 预览主组件 |
| `VueOfficePreview.vue` | `OfficePreview.vue` | Word 文档预览 |
| `OpenOffice.vue` | `OpenOfficeEdit.vue` | OpenOffice 在线编辑 |

## 新增文件

| 文件 | 说明 |
|------|------|
| `index.ts` | 模块统一导出 |
| `file-preview-types.ts` | 类型定义 |
| `file-preview-api.ts` | API 调用封装 |
| `ExcelPreview.vue` | Excel 表格预览 (Luckysheet) |
| `ImagePreview.vue` | 图片预览组件 |
| `IframePreview.vue` | 通用 iframe 预览 |
| `FileLogDrawer.vue` | 操作日志抽屉 |
| `UserSelector.vue` | 用户选择器 |

## 功能对照

### 预览功能

| 功能 | 源实现 | 目标实现 | 状态 |
|------|--------|----------|------|
| PDF 预览 | PDF.js | PDF.js | ✅ 已迁移 |
| Word 预览 (.docx) | vue-office-docx | vue-office-docx | ✅ 已迁移 |
| Excel 预览 | Luckysheet | Luckysheet | ✅ 已迁移 |
| PPT 预览 | PPTist / PDF.js | PDF.js (后端转PDF) | ✅ 已迁移 |
| 图片预览 | iframe | NImage | ✅ 已迁移 |
| OpenOffice 编辑 | iframe | iframe | ✅ 已迁移 |

### 操作功能

| 功能 | 源实现 | 目标实现 | 状态 |
|------|--------|----------|------|
| 收藏/取消收藏 | API 调用 | API 调用 | ✅ 已迁移 |
| 下载 | a 标签 | a 标签 | ✅ 已迁移 |
| 分享 | UserSelector | UserSelector | ✅ 已迁移 |
| 操作日志 | Drawer | Drawer | ✅ 已迁移 |

## 安装依赖

### 必需依赖

```bash
# PDF.js (通常已在 public/js 中，无需 npm 安装)
# Luckysheet
npm install luckysheet luckyexcel xlsx

# OpenOffice 编辑（后端服务）
# 需要配置 OpenOffice 服务端点
```

### 可选依赖

```bash
# Office 文档预览（可选，需要时安装）
npm install @vue-office/docx @vue-office/excel @vue-office/pptx
npm install @vue-office/docx/lib/index.css
```

## 路由配置

在路由文件中添加预览页面：

```typescript
// src/router/routes/modules/file-library.ts
{
  path: '/file-library',
  name: 'FileLibrary',
  component: Layout,
  meta: { title: '文件库' },
  children: [
    {
      path: 'preview',
      name: 'FilePreview',
      component: () => import('@/views/file-library/preview/index.vue'),
      meta: { title: '文件预览' }
    }
  ]
}
```

## 使用示例

### 1. 完整预览组件

```vue
<template>
  <FilePreview :file-id="fileId" @close="handleClose" />
</template>

<script setup lang="ts">
import { FilePreview } from '@/views/file-library/preview';

const fileId = ref('123');
const handleClose = () => {
  router.back();
};
</script>
```

### 2. 单独使用 PDF 预览

```vue
<template>
  <PdfPreview
    :file-id="fileId"
    :file-info="fileInfo"
    :height="600"
    @fallback="handleFallback"
    @loaded="handleLoaded"
  />
</template>

<script setup lang="tsx">
import { PdfPreview } from '@/views/file-library/preview';
</script>
```

### 3. 单独使用 Excel 预览

```vue
<template>
  <ExcelPreview
    :src="fileHref"
    :file-name="fileName"
    :height="600"
    @loaded="handleLoaded"
    @error="handleError"
  />
</template>

<script setup lang="tsx">
import { ExcelPreview } from '@/views/file-library/preview';
</script>
```

### 4. 图片预览

```vue
<template>
  <ImagePreview
    :src="imageUrl"
    :list="imageList"
    :file-name="fileName"
    @load="handleLoad"
  />
</template>

<script setup lang="tsx">
import { ImagePreview } from '@/views/file-library/preview';
</script>
```

### 5. OpenOffice 编辑

```vue
<template>
  <OpenOfficeEdit
    :id="fileId"
    :temp="false"
    :mode="'view'"
    @loaded="handleLoaded"
    @error="handleError"
  />
</template>

<script setup lang="tsx">
import { OpenOfficeEdit } from '@/views/file-library/preview';
</script>
```

## API 调用示例

```typescript
import {
  fetchGetFileInfoToById,
  fetchAddFileInCollect,
  fetchFindLog,
  downloadFile,
  getPreviewType,
  formatFileSize
} from '@/views/file-library/preview';

// 获取文件信息
const fileInfo = await fetchGetFileInfoToById({ fileId: '123' });

// 收藏文件
const result = await fetchAddFileInCollect({
  fileId: '123',
  type: 1  // 1-收藏, 2-取消收藏
});

// 获取预览类型
const previewType = getPreviewType('document.docx'); // 'docx'

// 格式化文件大小
const sizeStr = formatFileSize(1024 * 1024); // '1.0 MB'
```

## 类型定义

所有类型定义在 `file-preview-types.ts` 中：

```typescript
import type {
  FileInfo,
  FileAuth,
  PreviewType,
  PdfPageItem,
  PdfLoadConfig,
  ExcelFileInfo,
  OpenOfficeConfig,
  FilePreviewProps,
  PdfPreviewProps,
  OfficePreviewProps,
  ExcelPreviewProps
} from '@/views/file-library/preview';
```

## 注意事项

1. **PDF.js 资源**：确保 `/pdfjs/cmaps/` 目录存在并包含必要的 CMAP 文件
2. **Luckysheet 资源**：确保 `/luckysheet/` 目录存在并包含必要的 CSS 和 JS 文件
3. **XLSX 库**：确保 `/js/xlsx.full.min.js` 存在，用于解析 .xls 格式
4. **API 路径**：确保后端 API 路径正确，特别是 `/admin/file_manager/` 前缀
5. **Token 验证**：OpenOffice 编辑需要有效的访问令牌

## 与原 trunk 代码的差异

1. **Vue 版本**：Vue 2 → Vue 3，使用 `<script setup>` 语法
2. **UI 框架**：Ant Design Vue → Naive UI
3. **样式**：Less → SCSS，使用 `lang="scss"`
4. **类型**：JavaScript → TypeScript，完整类型定义
5. **API 调用**：原生 axios → 项目封装的 request
6. **组件引入**：动态组件 → 直接引入
7. **状态管理**：Vuex → Composition API (ref/shallowRef)

## 待完成项

1. [ ] 集成 @vue-office 系列组件（Word/Excel/PPT）
2. [ ] 完善 UserSelector 与后端用户 API 对接
3. [ ] 添加单元测试
4. [ ] 优化加载性能和错误处理
