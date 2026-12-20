<script setup lang="ts">
// 会议中心外壳左侧导航（品牌区 + 分组导航 + 徽标 + 演示数据重置）。
// 依赖：demo/source（stats）、demo/mode、demo/store（resetDemo）。被依赖：meeting-center-shell.vue。
// 约束：徽标数值统一取数据源适配层，后台态不重播演示种子；导航路径与路由表逐条对应。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { demoMode } from '../demo/mode';
import { resetDemo } from '../demo/store';
import { stats } from '../demo/source';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  badge?: number;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();

const groups = computed<NavGroup[]>(() => [
  {
    title: '总览',
    items: [{ path: '/meeting-center/dashboard', label: '工作台', icon: 'grid' }]
  },
  {
    title: '会议室资源',
    items: [
      { path: '/meeting-center/room', label: '会议室管理', icon: 'room', badge: stats.value.roomsEnabled },
      {
        path: '/meeting-center/reservation',
        label: '预定与占用',
        icon: 'calendar',
        badge: stats.value.todayReservations
      }
    ]
  },
  {
    title: '会议全流程',
    items: [
      { path: '/meeting-center/meeting', label: '会议管理', icon: 'users', badge: stats.value.published },
      { path: '/meeting-center/execute', label: '会议执行', icon: 'play', badge: stats.value.ongoing },
      { path: '/meeting-center/task', label: '会议任务', icon: 'check', badge: stats.value.pendingTasks }
    ]
  },
  {
    // 20261218：统计分析已并入工作台（dashboard），不再单列导航
    title: '沉淀',
    items: [{ path: '/meeting-center/archive', label: '会议归档', icon: 'archive' }]
  }
]);

const icons: Record<string, string> = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  room: 'M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 10h1M14 10h1',
  calendar: 'M4 5h16v16H4zM4 9h16M9 3v4M15 3v4',
  users:
    'M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  play: 'M6 3l15 9-15 9z',
  check: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  archive: 'M4 4h16v4H4zM5 8v12h14V8M10 12h4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2'
};

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <aside class="mc-side">
    <div class="mc-brand" @click="go('/meeting-center/dashboard')">
      <div class="brand-mark">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" stroke-linecap="round" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>会议中心</strong>
        <span>Meeting Center</span>
      </div>
    </div>

    <nav class="mc-nav">
      <div v-for="g in groups" :key="g.title" class="nav-group">
        <div class="group-title">{{ g.title }}</div>
        <button
          v-for="item in g.items"
          :key="item.path"
          class="nav-item"
          :class="{ active: route.path === item.path }"
          @click="go(item.path)"
        >
          <svg
            class="nav-icon"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="icons[item.icon]" />
          </svg>
          <span class="nav-label">{{ item.label }}</span>
          <span v-if="item.badge" class="nav-badge">{{ item.badge }}</span>
        </button>
      </div>
    </nav>

    <div class="mc-side-foot">
      <button v-if="demoMode" class="reset-btn" @click="resetDemo">
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        >
          <path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" />
        </svg>
        重置演示数据
      </button>
    </div>
  </aside>
</template>

<style scoped>
.mc-side {
  width: 208px;
  flex: 0 0 208px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--mc-surface);
  border: 1px solid var(--mc-border-soft);
  border-radius: var(--mc-radius);
}
.mc-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 16px 14px;
  border-bottom: 1px solid var(--mc-border-soft);
  cursor: pointer;
}
.brand-mark {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #fff;
  background: var(--mc-primary);
}
.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand-text strong {
  font-size: 14px;
  font-weight: 600;
  color: var(--mc-text);
}
.brand-text span {
  font-size: 10px;
  color: var(--mc-faint);
  letter-spacing: 0.06em;
}
.mc-nav {
  flex: 1;
  overflow-y: auto;
  padding: 8px 8px 16px;
}
.nav-group {
  margin-top: 12px;
}
.group-title {
  padding: 4px 10px 6px;
  font-size: 11px;
  color: var(--mc-faint);
  letter-spacing: 0.05em;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}
.nav-item:hover {
  background: var(--mc-hover);
  color: var(--mc-text);
}
.nav-item.active {
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
  font-weight: 500;
}
.nav-icon {
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.nav-badge {
  flex: 0 0 auto;
  min-width: 18px;
  padding: 1px 5px;
  border-radius: 9px;
  background: var(--mc-hover);
  color: var(--mc-muted);
  font-size: 10px;
  text-align: center;
}
.nav-item.active .nav-badge {
  background: var(--mc-primary);
  color: #fff;
}
.mc-side-foot {
  padding: 12px;
  border-top: 1px solid var(--mc-border-soft);
}
.reset-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 30px;
  border: 1px solid var(--mc-border);
  border-radius: 6px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.reset-btn:hover {
  color: var(--mc-primary);
  border-color: var(--mc-primary);
}
</style>
