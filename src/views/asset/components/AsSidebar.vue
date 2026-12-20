<script setup lang="ts">
// 20261219-chenweihua：资产模块外壳左侧导航（品牌区 + 分组导航 + 待办徽标 + 数据源页脚）。
// 依赖：demo/nav（navGroups）。被依赖：asset-shell.vue。
// 约束：徽标口径来自 demo/nav；后台态不提供演示重置入口；颜色一律走全局语义变量（UI 规范 §3）。
import { useRoute, useRouter } from 'vue-router';
import { navGroups } from '../demo/nav';

defineProps<{ demoMode: boolean }>();
const emit = defineEmits<{ reset: [] }>();

const route = useRoute();
const router = useRouter();

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <aside class="as-side">
    <div class="brand">
      <div class="brand-mark">
        <SvgIcon icon="mdi:warehouse" />
      </div>
      <div class="brand-text">
        <strong>设备资产管理</strong>
        <span>EAM · 全生命周期</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in navGroups" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <button
          v-for="it in g.items"
          :key="it.path"
          class="nav-item"
          :class="{ active: isActive(it.path) }"
          @click="go(it.path)"
        >
          <SvgIcon class="nav-ico" :icon="it.icon" />
          <span class="nav-label">{{ it.label }}</span>
          <span v-if="it.badge" class="nav-badge">{{ it.badge }}</span>
        </button>
      </div>
    </nav>

    <div class="side-foot">
      <div class="demo-pill">
        <span v-if="demoMode" class="pulse" />
        {{ demoMode ? '静态演示数据' : '后台服务数据' }}
      </div>
      <button v-if="demoMode" class="reset-btn" @click="emit('reset')">重置演示数据</button>
    </div>
  </aside>
</template>

<style scoped>
.as-side {
  display: flex;
  flex: 0 0 220px;
  flex-direction: column;
  width: 220px;
  background: var(--surface-bg-color);
  border-right: 1px solid var(--line-color);
}

.brand {
  display: flex;
  gap: 11px;
  align-items: center;
  padding: 18px 18px 14px;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  font-size: 20px;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.12);
  border-radius: 6px;
}

.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.brand-text span {
  font-size: 11px;
  color: var(--text-3);
}

.nav {
  flex: 1;
  padding: 6px 12px 12px;
  overflow-y: auto;
}

.nav-group {
  margin-bottom: 12px;
}

.nav-title {
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-4);
}

.nav-item {
  position: relative;
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 8px 12px;
  margin-bottom: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
  transition:
    background 0.15s,
    color 0.15s;
}

.nav-item:hover {
  color: var(--text-1);
  background: var(--hover-bg-color);
}

.nav-item.active {
  font-weight: 600;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.12);
}

.nav-item.active::before {
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: -12px;
  width: 3px;
  content: '';
  background: rgb(var(--primary-color));
  border-radius: 2px;
}

.nav-ico {
  flex: 0 0 auto;
  font-size: 17px;
}

.nav-label {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.nav-badge {
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: rgb(var(--primary-color));
  border-radius: 4px;
}

.side-foot {
  padding: 14px 16px;
  border-top: 1px solid var(--line-color);
}

.demo-pill {
  display: flex;
  gap: 7px;
  align-items: center;
  padding: 6px 10px;
  margin-bottom: 9px;
  font-size: 12px;
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 0.12);
  border-radius: 6px;
}

.pulse {
  width: 7px;
  height: 7px;
  background: rgb(var(--warning-color));
  border-radius: 50%;
  animation: asPulse 1.8s infinite;
}

@keyframes asPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}

.reset-btn {
  width: 100%;
  padding: 7px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  transition:
    background 0.15s,
    color 0.15s;
}

.reset-btn:hover {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.12);
}

@media (max-width: 900px) {
  .as-side {
    flex-basis: 64px;
    width: 64px;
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
