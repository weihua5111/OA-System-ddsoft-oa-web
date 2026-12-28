<script setup>
import { computed, defineAsyncComponent, ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
/**
 * 基础设置（副本）
 *
 * 20260813-复制自 _common/basic-settings/index.vue（/svc/basic）。
 * 用于「系统监控」功能卡片的独立入口，后续可在本文件自由修改，
 * 不会影响原 /svc/basic 页面。
 *
 * 20260813-侧边栏菜单改造：移除原设置菜单（账号与安全/通用/...），
 * 替换为系统监控/运维导航项，点击后在右侧内容区动态渲染对应监控页面
 * （原生 Vue 组件，无 iframe、无整页跳转、无系统导航）。
 */

// 左侧菜单项（key 对应下方 viewMap 的视图组件）
const menuList = [
  {
    key: 'performance',
    name: '系统性能监控与优化管理',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>'
  },
  {
    key: 'heap',
    name: '堆内存监控',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>'
  },
  {
    key: 'websocket',
    name: 'WebSocket 连接监控',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>'
  },
  {
    key: 'redis-console',
    name: 'Redis管理控制台',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>'
  },
  {
    key: 'redis-cache',
    name: 'Redis 缓存监控',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>'
  },
  {
    key: 'resource-leak',
    name: '资源泄漏检测',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>'
  },
  {
    key: 'operlog',
    name: '操作日志',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>'
  },
  {
    key: 'thread',
    name: '线程管理',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>'
  }
];

// 视图组件映射：点击菜单后直接在当前页右侧 content-area 内原生渲染（无 iframe、无整页跳转、无系统导航）
const viewMap = {
  performance: defineAsyncComponent(() => import('@/views/_common/system/system_temp_migrate/performance/index.vue')),
  heap: defineAsyncComponent(() => import('@/views/_business/workflow/monitor/heap/index.vue')),
  websocket: defineAsyncComponent(() => import('@/views/_common/monitor/monitor_m/websocket/index.vue')),
  'redis-console': defineAsyncComponent(() => import('@/views/_common/monitor/monitor_m/redis/index.vue')),
  'redis-cache': defineAsyncComponent(() => import('@/views/_common/monitor/monitor_m/cache/index.vue')),
  'resource-leak': defineAsyncComponent(() => import('@/views/_business/workflow/monitor/resource-leak/index.vue')),
  operlog: defineAsyncComponent(() => import('@/views/_common/monitor/monitor_m/operlog/index.vue')),
  thread: defineAsyncComponent(() => import('@/views/_common/monitor/monitor_m/thread/index.vue'))
};

/** 当前右侧内容区显示的监控页面（默认加载第一项） */
const activeKey = ref('performance');

/** 原页面本身无边框的视图（Redis控制台/操作日志 内部全是 :bordered="false"），
 *  在副本页里套一层页面边框，使其与其它带卡片边框的监控页观感一致。不改原页面文件。 */
const framedViewKeys = ['redis-console', 'operlog'];
const isFramedView = computed(() => framedViewKeys.includes(activeKey));

/** 点击菜单项 → 在右侧内容区渲染对应监控页面 */
function onMenuClick(item) {
  activeKey.value = item.key;
}
</script>

<template>
  <div class="settings-app">
    <div class="settings-window">
      <!-- 窗口顶部栏 -->
      <div class="window-header">
        <span class="title">基础设置</span>
      </div>

      <div class="settings-body">
        <!-- 左侧侧边栏菜单 -->
        <aside class="sidebar">
          <ul class="menu-list">
            <li
              v-for="item in menuList"
              :key="item.key"
              :class="{ active: item.key === activeKey }"
              @click="onMenuClick(item)"
            >
              <span class="menu-icon" v-html="sanitizeRichTextHtml(item.icon)"></span>
              <span class="menu-text">{{ item.name }}</span>
            </li>
          </ul>
        </aside>

        <!-- 右侧内容区：动态渲染当前选中的监控页面（原生组件，无 iframe） -->
        <main class="content-area">
          <div class="content-view" :class="{ 'framed-view': isFramedView }">
            <component :is="viewMap[activeKey]" />
          </div>
        </main>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-app {
  /* 全屏占满视口：BlankLayout 外层高度 100%，这里把宽度+高度都锁死到视口尺寸 */
  width: 100vw;
  height: 100vh;
  display: flex;
  background: rgb(var(--container-bg-color));
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: var(--font-sans);
  overflow: hidden;

  /* 20260812-主题色联动：把根 --primary-color（空格分隔的 rgb 三元组，如 "22 93 255"）派发给整个设置页子树。
     当前 --primary-color 默认蓝 → 选中菜单项显示 #e8f0ff 浅蓝底 + #0066ff 蓝字；
     当用户在主题抽屉换品牌色时（如绿/紫/橙），theme store 会把 :root 的 --primary-color 更新，
     页面内所有 var(--app-primary*) 会自动继承新颜色，从而 li.active 背景/文字/图标都会同步改变。
     为避免"写 rgba(var(--pc), 0.10)"造成语法错（项目里 --pc 是空格分隔，须用 level4 斜杠语法），
     这里同时给 color-mix 回退 + rgb( / 10% ) 双层，保证浅底永不消失。 */
  --app-primary: rgb(var(--primary-color, 22 93 255));
  --app-primary-soft: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 10%, #ffffff); /* fb */
  --app-primary-soft-alpha: rgb(var(--primary-color, 22 93 255) / 10%); /* 覆盖写 */
}

/* 窗口容器 — 全屏版：取消圆角/阴影/最大宽高限制，直接撑满 .settings-app */
.settings-window {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 0;
  box-shadow: none;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* 顶部标题栏 — 全屏版：加高、加粗字重，左侧对齐（更贴合 macOS 系统偏好设置/企业微信设置风格）*/
.window-header {
  height: 60px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  position: relative;
  background: #f7f7fa;
  border-bottom: 1px solid #e5e5ea;
  flex-shrink: 0;
}
.window-header .title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  letter-spacing: 0.2px;
}

/* 主体内容 */
.settings-body {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

/* 侧边栏 — 全屏版：加宽以便容纳「系统性能监控与优化管理」等较长菜单名，菜单行高加大，视觉密度更舒展 */
.sidebar {
  width: 272px;
  background: #f7f7fa;
  border-right: 1px solid #e5e5ea;
  padding: 16px 0;
  overflow-y: auto;
  flex-shrink: 0;
}
.menu-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.menu-list li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 18px;
  margin: 3px 14px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14.5px;
  color: var(--text-1);
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  /* SVG 用 stroke="currentColor"，这里把 color 继承到 .menu-icon → .menu-text → svg，
     主题色一改，图标和文字立即同步变色，无需给 svg 单独写样式。 */
}
.menu-list li:hover {
  background: #ececf1;
}
.menu-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu-list li.active {
  /* 20260812-主题色联动：选中态 浅底 + 文字/图标 都跟随主题。
     color-mix 兜底 + level4 斜杠透明写法双层保证，避免旧 rgba 语法被浏览器丢弃导致"浅底消失" */
  background: var(--app-primary-soft);
  background: var(--app-primary-soft-alpha);
  color: var(--app-primary);
  font-weight: 500;
}
/* 专门让 menu-icon 的 currentColor 也继承 li 的 color（svg stroke=currentColor 就用父 span.color）*/
.menu-list li.active .menu-icon,
.menu-list li.active .menu-text {
  color: inherit;
}
.menu-icon {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 显式继承父级 color（默认已继承，这里写死确保 svg currentColor 拿到正确值） */
  color: inherit;
}
.menu-icon svg {
  display: block;
  /* stroke=currentColor 已在内联 SVG 上，只要父级 color 是主题色，svg 就同步 */
  color: inherit;
}

/* 右侧内容区：动态渲染监控视图组件，原生滚动 */
.content-area {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  background: rgb(var(--container-bg-color));
  min-width: 0;
}

/* 动态视图外层：短页面也撑满区域高度 */
.content-view {
  min-height: 100%;
  min-width: 0;
  box-sizing: border-box;
}

/* 为原页面无边框的视图（Redis控制台/操作日志）补一圈页面边框，观感与其它监控页一致 */
.framed-view {
  border: 1px solid #e0e0e6;
  border-radius: 8px;
  background: rgb(var(--container-bg-color));
}

/* 去除这 4 个页面根容器的 16px 内边距与灰底，让内容贴满内容区边缘（不改原页面文件） */
.content-area :deep(.performance-monitor),
.content-area :deep(.heap-monitor),
.content-area :deep(.resource-leak),
.content-area :deep(.thread-analysis) {
  padding: 0;
  background: transparent;
}

/* 滚动条美化 */
.content-area::-webkit-scrollbar,
.sidebar::-webkit-scrollbar {
  width: 8px;
}
.content-area::-webkit-scrollbar-track,
.sidebar::-webkit-scrollbar-track {
  background: transparent;
}
.content-area::-webkit-scrollbar-thumb,
.sidebar::-webkit-scrollbar-thumb {
  background: #d2d2d7;
  border-radius: 4px;
}
.content-area::-webkit-scrollbar-thumb:hover,
.sidebar::-webkit-scrollbar-thumb:hover {
  background: #86868b;
}

/*
 * 暗色主题适配（20261228-chenweihua）
 * 亮色字面量保留，只追加 html.dark 覆盖，浅色主题零回归：
 * 1) 顶栏/侧边栏的 #f7f7fa 底 + #e5e5ea 描边在暗色下是一整片亮底，而标题/菜单文字走 --text-1（浅色），
 *    暗色下直接看不见文字；改用比内容区（--container-bg-color）略亮的 --fill-2 做窗口壳层，描边走 --line-color；
 * 2) 菜单 hover #ececf1、选中态混白浅底、framed-view 描边、滚动条滑块同理改为令牌/主题色透明度写法；
 * 3) 内嵌监控页里只有「系统性能监控」（performance/index.vue）仍有亮色字面量，已在那个文件内补暗色覆盖。
 */
html.dark .window-header,
html.dark .sidebar {
  background: var(--fill-2);
  border-color: var(--line-color);
}
html.dark .menu-list li:hover {
  background: var(--fill-3);
}
html.dark .menu-list li.active {
  background: rgb(var(--primary-color, 22 93 255) / 18%);
}
html.dark .framed-view {
  border-color: var(--line-color);
}
html.dark .content-area::-webkit-scrollbar-thumb,
html.dark .sidebar::-webkit-scrollbar-thumb {
  background: var(--fill-3);
}
html.dark .content-area::-webkit-scrollbar-thumb:hover,
html.dark .sidebar::-webkit-scrollbar-thumb:hover {
  background: var(--text-4);
}
</style>
