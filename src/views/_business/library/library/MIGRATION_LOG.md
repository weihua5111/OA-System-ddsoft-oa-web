# Library 模块迁移日志

## 迁移概述

本日志记录从 `trunk/src/views/libraryApp` 到 `ruoyi-plus-soybean-master/src/views/library` 的迁移工作。

- **源目录**: `D:\20250122\oa\trunk\src\views\libraryApp`
- **目标目录**: `D:\20250122\oa\flowengine-reborn\ruoyi-plus-soybean-master\src\views\library`
- **迁移时间**: 2026-04-06
- **技术栈**: Vue 3 + Naive UI + TypeScript

## 已迁移文件

### Home 子组件 (src/views/library/Home/)

| 源文件 | 目标文件 | 功能说明 |
|--------|----------|----------|
| `libraryApp/Home/docTitle.vue` | `library/Home/DocTitle.vue` | 文档分类标题展示，包含栏目选择和类型切换 |
| `libraryApp/Home/bannerMone.vue` | `library/Home/BannerMone.vue` | 顶部横幅和用户信息模块 |
| `libraryApp/Home/switchTitle.vue` | `library/Home/SwitchTitle.vue` | 标题切换组件，支持 Tab 切换 |
| `libraryApp/Home/docRanking.vue` | `library/Home/DocRanking.vue` | 文档排行榜，支持阅读/下载/收藏排序 |

### components 子组件 (src/views/library/components/)

| 源文件 | 目标文件 | 功能说明 |
|--------|----------|----------|
| `libraryApp/components/recommend.vue` | `library/components/Recommend.vue` | 为你推荐组件 |
| `libraryApp/components/searchHot.vue` | `library/components/SearchHot.vue` | 热门搜索组件 |
| `libraryApp/components/course.vue` | `library/components/Course.vue` | 精品课程组件 |
| `libraryApp/components/libraryAdd.vue` | `library/components/LibraryAdd.vue` | 上传文档弹窗组件 |

### 页面组件

| 源文件 | 目标文件 | 功能说明 |
|--------|----------|----------|
| `libraryApp/listPage.vue` | `library/ListPage.vue` | 文档列表页面，支持栏目/类型筛选和排序 |
| `libraryApp/searchPage.vue` | `library/SearchPage.vue` | 搜索结果页面，支持关键词搜索和排序 |

### 路由配置

| 目标文件 | 说明 |
|----------|------|
| `src/router/routes/index.ts` | 添加了 `/library` 模块路由，包含 index、list、search、detail 四个路由 |

## 功能对齐

### DocTitle.vue
- 动态加载栏目列表
- 支持子类型展示
- 栏目/类型点击跳转
- 更多/收起展开功能

### BannerMone.vue
- 顶部图片轮播
- 用户信息展示
- 粉丝/关注/浏览记录统计
- 我上传/我收藏/我下载快捷入口
- 广告位展示

### SwitchTitle.vue
- 标题展示
- Tab 切换功能
- 更多按钮跳转

### DocRanking.vue
- 阅读/下载/收藏排行榜
- 数字排名高亮
- 点击跳转详情

### Recommend.vue
- 推荐文档列表
- 缩略图展示
- 作者和阅读数显示

### SearchHot.vue
- 热门搜索词列表
- 排名高亮
- 搜索和刷新事件

### Course.vue
- 课程卡片展示
- 价格/标签显示
- 横向滚动

### LibraryAdd.vue
- 文档上传弹窗
- 标题/分类/标签输入
- 文件上传
- 封面图片上传

### ListPage.vue
- 栏目选择
- 类型筛选
- 属性选择（免费/付费）
- 排序切换（综合/阅读最多/上传时间/收藏最多）
- 分页

### SearchPage.vue
- 搜索输入
- 结果列表展示
- 文件类型图标
- 评分/阅读/下载/时间/大小显示
- 排序切换

## API 对应

| trunk API | soybean API | 说明 |
|-----------|-------------|------|
| `libraryProjectApi.qetFileBycondition` | `getLibraryList` | 获取文档列表 |
| `questionsApi.getListColumn` | `getLibraryColumns` | 获取栏目列表 |
| `questionsApi.getListClass` | `getLibraryClasses` | 获取类型列表 |

## 组件使用转换

| Ant Design Vue | Naive UI | 说明 |
|---------------|----------|------|
| `a-select` | `n-select` | 下拉选择 |
| `a-tabs` | `n-tabs` | 标签页 |
| `a-tab-pane` | `n-tab-pane` | 标签页面板 |
| `a-pagination` | `n-pagination` | 分页 |
| `a-input` | `n-input` | 输入框 |
| `a-button` | `n-button` | 按钮 |
| `a-icon` | `n-icon` + `@vicons/ionicons5` | 图标 |
| `a-upload` | `n-upload` | 上传 |
| `a-modal` | `n-modal` | 弹窗 |
| `a-form` | `n-form` | 表单 |
| `a-form-item` | `n-form-item` | 表单项 |
| `a-carousel` | `n-carousel` | 轮播 |
| `a-card` | `n-card` | 卡片 |
| `a-grid` | `n-grid` | 网格 |
| `a-gi` | `n-gi` | 网格项 |

## 注意事项

1. 所有组件已转换为 Vue 3 Composition API (`<script setup lang="ts">`)
2. 使用 Naive UI 组件替代 Ant Design Vue
3. 图标使用 `@vicons/ionicons5`
4. 路由使用 Vue Router 4
5. 样式保留原有布局，适配 Naive UI
6. API 调用适配 soybean 项目结构

## 待完善

- [ ] Home.vue 主页面整合各子组件
- [ ] detail.vue 详情页完善
- [ ] API 接口对接测试
- [ ] 国际化文案配置
