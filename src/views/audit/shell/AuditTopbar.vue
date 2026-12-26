<script setup lang="ts">
// 20261225-chenweihua：内控审计子系统顶栏（面包屑 + 数据源徽标 + 演示数据一键开关 + 主题/明暗图标钮 + 用户头像）。
// 结构对齐 CrmTopbar；只上抛事件，不在顶栏内直接改数据源，保证「一键切换」只走外壳一个入口。
import { computed } from 'vue';
import { NSwitch, NTag, NTooltip } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';

const props = defineProps<{
  title: string;
  demoMode: boolean;
  backendReady: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggleDemo', on: boolean): void;
  (e: 'openTheme'): void;
}>();

const themeStore = useThemeStore();

const sourceTag = computed(() => {
  // 20261225-chenweihua：演示态徽标与开关标签区分文案，避免顶栏出现两个相同的「演示数据」
  if (props.demoMode) return { text: '演示模式', type: 'info' as const };
  return props.backendReady
    ? { text: '后台接口已连接', type: 'success' as const }
    : { text: '后台未就绪 · 空数据', type: 'warning' as const };
});
</script>

<template>
  <header class="audit-top">
    <div class="crumb">
      <span class="crumb-root">内控审计</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>

    <div class="actions">
      <NTag class="src-tag" :type="sourceTag.type" size="small" :bordered="false">{{ sourceTag.text }}</NTag>

      <NTooltip trigger="hover" placement="bottom">
        <template #trigger>
          <div class="switch-wrap">
            <span class="switch-label">演示数据</span>
            <NSwitch :value="demoMode" size="small" @update:value="(v: boolean) => emit('toggleDemo', v)" />
          </div>
        </template>
        开启：使用本地演示数据（完整示例库，可增删改并留痕）；关闭：走后台 /audit/v1/** 接口（需已登录并具备 audit
        权限）
      </NTooltip>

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
          <path
            d="M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
          />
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
.audit-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 52px;
  padding: 0 16px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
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
.src-tag {
  flex: 0 0 auto;
  white-space: nowrap;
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
/* 规范 §2.4：≤1100 顶栏隐藏「演示数据」文字标签（保留开关）；≤980 隐藏环境标识 */
@media (max-width: 1100px) {
  .switch-label {
    display: none;
  }
  .switch-wrap {
    padding: 0 6px;
  }
}
@media (max-width: 980px) {
  .src-tag {
    display: none;
  }
}
</style>
