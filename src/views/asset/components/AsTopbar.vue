<script setup lang="ts">
// 20261219-chenweihua：资产模块外壳顶栏（面包屑 + 全局搜索 + 主题设置 / 明暗切换 + 演示开关 + 用户头像）。
// 依赖：theme store、主系统 UserAvatar。被依赖：asset-shell.vue。
// 约束：搜索、主题与演示开关只上抛事件，由外壳统一做跳转、抽屉与数据源切换，顶栏不直接改全局状态。
import { ref } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

// 20261220-chenweihua：新增 demoLocked 入参——生产构建下演示态被硬锁定，顶栏不再渲染开关，避免出现「点了没反应」的假控件。
defineProps<{ title: string; demoMode: boolean; demoLocked?: boolean }>();
const emit = defineEmits<{
  search: [keyword: string];
  toggleDemo: [on: boolean];
  openTheme: [];
}>();

/** 20261228-chenweihua：与 AsSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('asset');

const themeStore = useThemeStore();
const keyword = ref('');
</script>

<template>
  <header class="as-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="设备资产管理导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">设备资产管理</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>

    <div class="top-right">
      <div class="search">
        <SvgIcon icon="mdi:magnify" />
        <input
          v-model="keyword"
          aria-label="搜索资产编码或名称"
          placeholder="搜索资产编码 / 名称…"
          @keyup.enter="emit('search', keyword)"
        />
      </div>
      <button class="icon-btn" title="主题设置（与主系统共用）" @click="emit('openTheme')">
        <SvgIcon icon="mdi:palette-outline" />
      </button>
      <button
        class="icon-btn"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
        @click="themeStore.toggleThemeScheme()"
      >
        <SvgIcon :icon="themeStore.darkMode ? 'mdi:white-balance-sunny' : 'mdi:weather-night'" />
      </button>
      <div v-if="!demoLocked" class="demo-switch">
        <span class="ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="emit('toggleDemo', $event)" />
      </div>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
.as-top {
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  flex: 0 0 52px;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  padding: 0 16px 0 20px;
  background: var(--surface-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.crumb {
  display: flex;
  flex: 0 1 auto;
  /* 20261228-chenweihua：顶栏新增左侧收起按钮后，面包屑用 auto 间距把右侧操作区推到最右 */
  margin-right: auto;
  gap: 6px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
}

.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}

.crumb-cur {
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
}

.top-right {
  display: flex;
  flex: 0 1 auto;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
}

/* 右上角控件一律不收缩，只允许搜索框让位，保证顶栏永远单行 */
.top-right > * {
  flex: 0 0 auto;
}

.search {
  display: flex;
  flex: 0 1 240px;
  gap: 6px;
  align-items: center;
  min-width: 140px;
  padding: 6px 12px;
  font-size: 15px;
  color: var(--text-3);
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.search:focus-within {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 3px rgb(var(--primary-color) / 0.12);
}

.search input {
  width: 100%;
  min-width: 0;
  font-size: 13px;
  color: var(--text-1);
  background: transparent;
  border: 0;
  outline: 0;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  font-size: 17px;
  color: var(--text-2);
  cursor: pointer;
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  transition:
    color 0.15s,
    background-color 0.15s,
    border-color 0.15s;
}

.icon-btn:hover {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.12);
  border-color: rgb(var(--primary-color));
}

.demo-switch {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 4px 8px;
  white-space: nowrap;
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.ds-label {
  font-size: 12px;
  color: var(--text-2);
}

@media (max-width: 1200px) {
  .search {
    flex-basis: 180px;
  }
}

@media (max-width: 980px) {
  .search {
    flex-basis: 150px;
    min-width: 110px;
  }
}
</style>
