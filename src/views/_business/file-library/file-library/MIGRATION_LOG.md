# 文件管理模块迁移日志

## 迁移概述

从 `trunk` (Ant Design Vue 2.x) 迁移到 `ruoyi-plus-soybean-master` (Naive UI + Vue 3 + TypeScript)

迁移时间: 2026-04-06

---

## 对比分析

### trunk 文件列表 (`D:\20250122\oa\trunk\src\views\file\`)

| 文件名 | 功能描述 | 状态 |
|--------|----------|------|
| FileIndex.vue | 文件首页入口 | 已迁移 |
| DocumentPage.vue | 文件浏览主页面 | 已迁移 |
| FileIntegrityCheck.vue | 文件完整性检查 | **待完善** |
| fileLibraryDetail.vue | 文件库详情页 | 已迁移 |
| addLibrary.vue | 新增文件库弹窗 | 已迁移 |
| FileMini.vue | 文件迷你列表项 | 已迁移 |
| FileMiniList.vue | 文件迷你列表 | 已迁移 |
| FileSelector.vue | 文件选择器 | 已迁移 |
| FileSelectorList.vue | 文件选择列表 | 已迁移 |
| pdfDetail.vue | PDF/Office文件预览详情页 | **缺失** |
| VueOfficePreview.vue | VueOffice预览组件 | **缺失** |
| OpenOffice.vue | OpenOffice在线编辑 | **缺失** |

### soybean 文件列表 (`D:\20250122\oa\flowengine-reborn\ruoyi-plus-soybean-master\src\views\file-library\`)

| 文件名 | 功能描述 | 状态 |
|--------|----------|------|
| index.vue | 文件库首页 | 已完成 |
| detail/index.vue | 文件库详情 | 已完成 |
| integrity-check/index.vue | 完整性检查 | **已完善** |
| modules/add-library-modal.vue | 新增文件库 | 已完成 |
| document/DocumentPage.vue | 文件浏览主页面 | 已完成 |
| document/components/* | 文档组件集 | 已完成 |
| preview/index.vue | 预览入口 | 已完成 |
| preview/*.vue | 各类预览组件 | 已完成 |
| selector/*.vue | 文件选择器 | 已完成 |

---

## 迁移进度

### ✅ 已完成

1. **完整性检查组件** - 完善了文件夹选择功能
   - 文件: `integrity-check/index.vue`
   - 新增功能:
     - 文件夹树形选择弹窗
     - 根目录加载
     - 文件夹进入/返回功能
     - 面包屑路径显示
     - 选中状态高亮

### ⚠️ 待实现

1. **pdfDetail.vue** - PDF/Office文件预览详情页
   - trunk功能:
     - PDF.js分批流式加载
     - Word DOCX纯前端预览 (vue-office-docx)
     - Excel Luckysheet只读预览
     - PPT预览支持
     - 图片预览
     - 收藏/取消收藏
     - 分享功能
     - 日志查看
     - 下载功能
     - 版本查看

2. **VueOfficePreview.vue** - VueOffice预览组件
   - trunk功能:
     - 独立的Word文档预览页面
     - 支持docx格式
     - 下载和返回按钮

3. **OpenOffice.vue** - OpenOffice在线编辑
   - trunk功能:
     - 重新加载按钮
     - 编辑模式切换
     - 插入用户功能
     - Token验证
     - Office编辑器集成

---

## 技术规范

### 组件转换对照表

| Ant Design Vue | Naive UI | 说明 |
|----------------|----------|------|
| a-button | n-button | 按钮 |
| a-card | n-card | 卡片 |
| a-modal | n-modal | 弹窗 |
| a-drawer | n-drawer | 抽屉 |
| a-table | n-data-table | 数据表格 |
| a-input | n-input | 输入框 |
| a-select | n-select | 选择器 |
| a-checkbox | n-checkbox | 复选框 |
| a-spin | n-spin | 加载 |
| a-space | n-space | 间距 |
| a-tag | n-tag | 标签 |
| a-empty | n-empty | 空状态 |
| a-alert | n-alert | 警告提示 |
| a-statistic | n-statistic | 统计数字 |
| a-progress | n-progress | 进度条 |
| a-tabs/tab-pane | n-tabs/n-tab-pane | 标签页 |
| a-pagination | n-pagination | 分页 |
| a-tree | n-tree | 树形控件 |
| a-col/row | n-grid/gi | 栅格布局 |
| a-icon | n-icon + iconify | 图标 |

### API适配

| trunk API | soybean API | 说明 |
|-----------|-------------|------|
| fileUrl.getRoot() | fetchGetRoot() | 获取根目录 |
| fileUrl.getFileInfoById() | fetchGetFileInfoById() | 获取文件夹内容 |
| fileUrl.shareToUser() | fetchShareToUser() | 文件分享 |
| fileUrl.findLog() | fetchFindLog() | 获取日志 |
| checkFileIntegrity() | fetchCheckFileIntegrity() | 完整性检查 |

---

## 备注

- soybean 项目已完整迁移了文件库管理的主要功能
- 预览详情页（pdfDetail、VueOfficePreview、OpenOffice）需要进一步开发
- 所有组件均使用 Naive UI 重写，符合 soybean 项目技术栈
- 编码格式统一为 UTF-8 无 BOM
