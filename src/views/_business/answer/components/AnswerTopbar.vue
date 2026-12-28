<script setup lang="ts">
// 20261127-chenweihua：问答子系统顶栏（面包屑 + 问题搜索 + 主题/明暗 + 演示数据开关 + 用户头像）。
// 依赖：theme store、主系统 UserAvatar。被依赖：answer-shell.vue。
// 约束：搜索跳转与数据源切换只上抛事件，由外壳统一执行（同 partner/pm 顶栏）。
import { ref } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';
import { demoSupported } from '../demo/mode';

defineProps<{ title: string; demoMode: boolean }>();
const emit = defineEmits<{
  search: [keyword: string];
  toggleDemo: [on: boolean];
  openTheme: [];
}>();

/** 20261228-chenweihua：与 AnswerSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('answer');

const themeStore = useThemeStore();
const keyword = ref('');

const icons: Record<string, string> = {
  palette:
    'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42'
};

function onSearch(): void {
  emit('search', keyword.value.trim());
}
</script>

<template>
  <header class="answer-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="知识问答导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">知识问答</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>

    <div class="top-right">
      <div class="search">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          v-model="keyword"
          aria-label="搜索问题标题或正文"
          placeholder="搜索问题标题 / 正文…"
          @keyup.enter="onSearch"
        />
      </div>
      <button class="icon-btn" title="主题设置（与主系统共用）" @click="emit('openTheme')">
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="icons.palette" />
        </svg>
      </button>
      <button
        class="icon-btn"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
        @click="themeStore.toggleThemeScheme()"
      >
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="themeStore.darkMode ? icons.sun : icons.moon" />
        </svg>
      </button>
      <div v-if="demoSupported" class="demo-switch">
        <span class="ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="emit('toggleDemo', $event)" />
      </div>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
.answer-top {
  height: 52px;
  flex: 0 0 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px 0 20px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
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
  color: var(--pv-muted);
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
  color: var(--pv-text);
  text-overflow: ellipsis;
}

.top-right {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

.search {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 240px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-muted);
  transition:
    border-color 0.15s,
    background-color 0.15s;
}

.search:focus-within {
  border-color: var(--pv-primary);
  background: var(--pv-surface);
}

.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--pv-text);
  font-family: inherit;
  font-size: 12px;
}

.search input::placeholder {
  color: var(--pv-muted);
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    color 0.15s;
}

.icon-btn:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}

.demo-switch {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}

.ds-label {
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}

@media (max-width: 1100px) {
  .search {
    width: 160px;
  }
}

@media (max-width: 820px) {
  .search,
  .ds-label {
    display: none;
  }
}
</style>
