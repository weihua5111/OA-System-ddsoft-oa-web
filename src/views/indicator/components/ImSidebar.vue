<script setup lang="ts">
// 20261119-chenweihua：指标监测外壳左侧导航（品牌区 + 分组导航 + 待办徽标 + 演示页脚），样式对齐 PvPartnerSidebar。
// 依赖：../store、../data/service。被依赖：indicator-shell.vue。
// 约束：徽标数值取 DS 既有口径（预警结果条数 / 六类待办合计），不另建统计口径；
//       导航分组与路由路径覆盖 /indicator 全部子页（详情页 hideInMenu，不进导航）。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { DS } from '../data/service';
import { useIndicatorStore } from '../store';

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
const store = useIndicatorStore();

// 20261119-chenweihua：徽标与首页同源取数；version  bump（切视角/刷新/写操作）后同步重拉
const alertCount = ref(0);
const todoCount = ref(0);
async function loadBadges() {
  const [al, td] = await Promise.all([DS.get('alertResults'), DS.get('todos')]);
  alertCount.value = al.list.length;
  todoCount.value = td.reduce((sum, t) => sum + t.count, 0);
}
onMounted(() => {
  loadBadges().catch(() => undefined);
});
watch(
  () => store.version,
  () => {
    loadBadges().catch(() => undefined);
  }
);

const groups = computed<NavGroup[]>(() => [
  { title: '总览', items: [{ path: '/indicator/home', label: '监测首页', icon: 'grid' }] },
  {
    title: '监测与预警',
    items: [
      { path: '/indicator/monitor', label: '指标监测', icon: 'chart' },
      { path: '/indicator/alert', label: '监测预警', icon: 'bell', badge: alertCount.value }
    ]
  },
  {
    title: '指标资产',
    items: [
      { path: '/indicator/dict', label: '指标字典', icon: 'book' },
      { path: '/indicator/scene', label: '场景库', icon: 'layers' },
      { path: '/indicator/lineage', label: '指标血缘', icon: 'branch' }
    ]
  },
  {
    title: '治理与运营',
    items: [
      { path: '/indicator/quality', label: '数据质量', icon: 'shield' },
      { path: '/indicator/ticket', label: '工单督办', icon: 'clipboard', badge: todoCount.value },
      { path: '/indicator/assess', label: '考核对标', icon: 'trophy' },
      { path: '/indicator/ops', label: '运营管控', icon: 'settings' }
    ]
  },
  {
    title: '个人',
    items: [{ path: '/indicator/subscribe', label: '订阅与通知', icon: 'bellplus' }]
  }
]);

const isActive = (path: string): boolean => route.path === path || route.path.startsWith(`${path}/`);
function go(path: string): void {
  router.push(path);
}

const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15',
  layers: 'M12 2 2 7l10 5 10-5-10-5M2 17l10 5 10-5M2 12l10 5 10-5',
  branch: 'M6 3v12M18 9a9 9 0 0 1-9 9M18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10M9 12l2 2 4-4',
  clipboard: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 12h6M9 16h6',
  trophy: 'M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0zM7 6H4a2 2 0 0 0 0 4h3M17 6h3a2 2 0 0 1 0 4h-3',
  settings: 'M20 7h-9M14 17H5M17 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  bellplus: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0M12 5v4M10 7h4'
};
</script>

<template>
  <aside class="im-side">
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
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>指标监测</strong>
        <span>IM · 在线动态监测</span>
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
          <span v-if="it.badge" class="nav-badge">{{ it.badge }}</span>
        </button>
      </div>
    </nav>

    <!-- 20261119-chenweihua：演示页脚只在演示态渲染，后台态显示「静态演示数据」会误导 -->
    <div v-if="store.dsMode === 'demo'" class="side-foot">
      <div class="demo-pill">
        <span class="pulse" />
        静态演示数据
      </div>
    </div>
  </aside>
</template>

<style scoped>
.im-side {
  width: 220px;
  flex: 0 0 220px;
  display: flex;
  flex-direction: column;
  background: var(--im-surface);
  border-right: 1px solid var(--im-border-soft);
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
  border-radius: var(--im-radius);
  display: grid;
  place-items: center;
  background: var(--im-primary-soft);
}
.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--im-text);
}
.brand-text span {
  font-size: 11px;
  color: var(--im-muted);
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
  color: var(--im-faint);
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
  color: var(--im-text-2);
  border-radius: var(--im-radius);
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
  background: var(--im-fill);
  color: var(--im-text);
}
.nav-item.active {
  background: var(--im-primary-soft);
  color: var(--im-primary);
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
  background: var(--im-primary);
}
.nav-ico {
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
}
.nav-badge {
  background: var(--im-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
}
.side-foot {
  padding: 14px 16px;
  border-top: 1px solid var(--im-border-soft);
}
.demo-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--im-warning);
  background: rgb(var(--warning-color) / 0.12);
  padding: 6px 10px;
  border-radius: var(--im-radius);
}
.pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--im-warning);
  animation: imPulse 1.8s infinite;
}
@keyframes imPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}
@media (max-width: 900px) {
  .im-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand-text,
  .nav-title,
  .nav-label,
  .nav-badge,
  .side-foot {
    display: none;
  }
  .nav-item {
    justify-content: center;
  }
}
</style>
