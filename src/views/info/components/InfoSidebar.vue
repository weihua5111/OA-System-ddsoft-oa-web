<script setup lang="ts">
// 20261119-chenweihua：信息平台外壳左侧导航（品牌区 + 分组导航），样式对齐 ImSidebar / PvPartnerSidebar。
// 依赖：vue-router。被依赖：info-shell.vue。
// 约束：导航分组覆盖 /info 全部常驻子页；详情/发布/栏目浏览等子页（hideInMenu）不进导航，
//       高亮按「最长前缀匹配」归属到最近的导航项（如 /info/system/config 高亮「信息配置」而非「信息系统」）。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();

// 20261119-chenweihua：分组与路由路径覆盖 /info 全部子页（与 routes/index.ts 的 info 父路由一一对应）
const groups: NavGroup[] = [
  {
    title: '总览',
    items: [
      { path: '/info/portal', label: '信息首页', icon: 'grid' },
      { path: '/info/system', label: '信息系统', icon: 'news' }
    ]
  },
  {
    title: '信息管理',
    items: [
      { path: '/info/news/list', label: '信息列表', icon: 'list' },
      { path: '/info/news/audit', label: '信息审核', icon: 'audit' },
      { path: '/info/news/stat', label: '信息统计', icon: 'chart' }
    ]
  },
  {
    title: '内容浏览',
    items: [
      { path: '/info/special', label: '信息专题', icon: 'layers' },
      { path: '/info/video', label: '信息视频', icon: 'video' }
    ]
  },
  {
    title: '个人中心',
    items: [{ path: '/info/my', label: '我的信息', icon: 'user' }]
  },
  {
    title: '系统管理',
    items: [
      { path: '/info/system/config', label: '信息配置', icon: 'settings' },
      { path: '/info/system/notice', label: '公告管理', icon: 'bell' },
      { path: '/info/special/manage', label: '专题管理', icon: 'clipboard' }
    ]
  }
];

// 20261119-chenweihua：最长前缀匹配——/info/system 是 /info/system/config 的前缀，
// 简单 startsWith 会让父子两项同时高亮；取命中项里路径最长者，保证只亮当前页对应的那一项。
const activePath = computed(() => {
  const matched = groups
    .flatMap(g => g.items.map(it => it.path))
    .filter(p => route.path === p || route.path.startsWith(`${p}/`));
  return matched.reduce((longest, p) => (p.length > longest.length ? p : longest), '');
});
const isActive = (path: string): boolean => path === activePath.value;
function go(path: string): void {
  router.push(path);
}

const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  news: 'M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2M18 14h-8M15 18h-5M10 6h8v4h-8V6Z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  audit: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  layers: 'M12 2 2 7l10 5 10-5-10-5M2 17l10 5 10-5M2 12l10 5 10-5',
  video: 'M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  settings: 'M20 7h-9M14 17H5M17 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  clipboard: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 12h6M9 16h6'
};
</script>

<template>
  <aside class="inf-side">
    <div class="brand">
      <div class="brand-mark">
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="rgb(var(--primary-color))"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="icons.news" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>信息平台</strong>
        <span>INFO · 信息文章平台</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in groups" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <button
          v-for="it in g.items"
          :key="it.label"
          class="nav-item"
          :class="{ active: isActive(it.path) }"
          @click="go(it.path)"
        >
          <svg
            class="nav-ico"
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="icons[it.icon]" />
          </svg>
          <span class="nav-label">{{ it.label }}</span>
        </button>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.inf-side {
  width: 220px;
  flex: 0 0 220px;
  display: flex;
  flex-direction: column;
  background: var(--inf-surface);
  border-right: 1px solid var(--inf-border-soft);
  position: relative;
  z-index: 5;
}
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 18px 14px;
}
.brand-mark {
  width: 38px;
  height: 38px;
  border-radius: var(--inf-radius);
  display: grid;
  place-items: center;
  background: var(--inf-primary-soft);
}
.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--inf-text);
}
.brand-text span {
  font-size: 11px;
  color: var(--inf-muted);
  letter-spacing: 0.03em;
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 6px 12px 12px;
}
.nav-group {
  margin-bottom: 12px;
}
.nav-title {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--inf-faint);
  padding: 6px 10px;
  font-weight: 600;
}
.nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 0;
  cursor: pointer;
  background: transparent;
  color: var(--inf-text-2);
  border-radius: var(--inf-radius);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  transition:
    background 0.15s,
    color 0.15s;
  margin-bottom: 2px;
  position: relative;
}
.nav-item:hover {
  background: var(--inf-fill);
  color: var(--inf-text);
}
.nav-item.active {
  background: var(--inf-primary-soft);
  color: var(--inf-primary);
  font-weight: 600;
}
.nav-item.active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 2px;
  background: var(--inf-primary);
}
.nav-ico {
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
}
@media (max-width: 900px) {
  .inf-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand-text,
  .nav-title,
  .nav-label {
    display: none;
  }
  .nav-item {
    justify-content: center;
  }
}
</style>
