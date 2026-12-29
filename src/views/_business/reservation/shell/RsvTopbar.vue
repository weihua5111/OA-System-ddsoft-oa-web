<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统顶栏（面包屑 + 门户切换 + 演示数据开关 + 主题/明暗图标钮 + 用户头像）。
 *
 * 依赖：theme store、UserAvatar、sidebar-bus
 * 约束：只上抛事件（toggleDemo / openTheme / update:portalKey），不在顶栏内直接改数据源，
 *      一键切换统一由外壳入口处理，保证切换后子页重挂重新取数。
 */
import { computed } from 'vue';
import { NSelect, NSwitch, NTooltip } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import { PORTAL_KEYS, PORTAL_LABELS } from '@/hooks/reservation/portal-scope';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import { rsvSideCollapsed, toggleRsvSidebar } from './sidebar-bus';

const props = defineProps<{
  title: string;
  portalKey: string;
  demoMode: boolean;
  /** 20261228-chenweihua：生产构建演示态硬锁定，开关置灰不可切 */
  demoLocked?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggleDemo', on: boolean): void;
  (e: 'openTheme'): void;
  (e: 'update:portalKey', key: string): void;
}>();

const themeStore = useThemeStore();

const portalOptions = PORTAL_KEYS.map(k => ({ label: PORTAL_LABELS[k] ?? k, value: k }));

const portalValue = computed({
  get: () => props.portalKey,
  set: (v: string) => emit('update:portalKey', v)
});
</script>

<template>
  <header class="rsv-top">
    <button
      type="button"
      class="collapse-btn"
      :title="rsvSideCollapsed ? '展开导航' : '收起导航'"
      :aria-label="rsvSideCollapsed ? '展开导航' : '收起导航'"
      :aria-expanded="!rsvSideCollapsed"
      data-testid="rsv-side-toggle"
      @click="toggleRsvSidebar"
    >
      <!-- 20261229-chenweihua：收起按钮图标与统一侧栏收起按钮保持一致（面板图标：外框 + 左侧分栏线） -->
      <svg
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="16" rx="2.5" />
        <path d="M9 4v16" />
      </svg>
    </button>

    <div class="crumb">
      <span class="crumb-root">预约服务</span>
      <span class="crumb-sep" aria-hidden="true">/</span>
      <span class="crumb-cur" aria-current="page">{{ title }}</span>
    </div>

    <div class="actions">
      <NSelect
        v-model:value="portalValue"
        class="portal-select"
        size="small"
        :consistent="true"
        :options="portalOptions"
        aria-label="切换门户形态"
      />

      <NTooltip trigger="hover" placement="bottom">
        <template #trigger>
          <div class="switch-wrap">
            <span class="switch-label">演示数据</span>
            <NSwitch
              :value="demoMode"
              :disabled="demoLocked"
              size="small"
              data-testid="rsv-demo-switch"
              @update:value="(v: boolean) => emit('toggleDemo', v)"
            />
          </div>
        </template>
        {{
          demoLocked
            ? '当前为正式版本，已禁用演示数据，全部页面走真实后端接口'
            : '开启时全部页面读取内置演示数据（可增删改，刷新重置）；关闭后走真实后端接口'
        }}
      </NTooltip>

      <button type="button" class="icon-btn" title="主题设置" aria-label="主题设置" @click="emit('openTheme')">
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
          />
        </svg>
      </button>
      <button
        type="button"
        class="icon-btn"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
        :aria-label="themeStore.darkMode ? '切换浅色' : '切换深色'"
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
          aria-hidden="true"
        >
          <path
            v-if="themeStore.darkMode"
            d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
          />
          <path v-else d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
        </svg>
      </button>

      <div class="avatar">
        <UserAvatar />
      </div>
    </div>
  </header>
</template>

<style scoped>
.rsv-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 52px;
  padding: 0 16px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
}
.collapse-btn {
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}
.collapse-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.crumb {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 8px;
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
  color: var(--pv-text);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  white-space: nowrap;
}
.portal-select {
  width: 112px;
}
.switch-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  padding: 0 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.switch-label {
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}
.icon-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.avatar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  margin-left: 4px;
}
@media (max-width: 900px) {
  .portal-select {
    width: 92px;
  }
  .switch-label {
    display: none;
  }
  .switch-wrap {
    padding: 0 6px;
  }
}
@media (max-width: 560px) {
  .avatar {
    display: none;
  }
}
</style>
