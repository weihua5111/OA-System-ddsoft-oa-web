<script setup lang="ts">
// 20261123-chenweihua：CRM 子系统顶栏（页面标题 + 数据源开关 + 主题/明暗图标钮 + 用户头像）。
// 依赖：naive-ui（NSwitch / NTag / NTooltip）、demo/catalog（接入进度口径）、
//       主系统 UserAvatar（头像/昵称/下拉菜单）与 theme store（明暗切换）。
// 被依赖：crm-shell.vue。只上抛事件，不在顶栏内直接改数据源，保证「一键切换」只走一个入口。
// 20261123-chenweihua：右上角对齐 /crms 顶栏——「返回 OA」按钮改为用户头像（下拉可回主系统），
// 带文字的「主题」按钮改为「主题设置 + 切换明暗」两个纯图标按钮。
import { computed } from 'vue';
import { NSwitch, NTag, NTooltip } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import { wiredSummary } from '../demo/catalog';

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

const wired = computed(() => wiredSummary());

const sourceTag = computed(() => {
  if (props.demoMode) return { text: '静态演示数据', type: 'info' as const };
  return props.backendReady
    ? { text: '后台接口已连接', type: 'success' as const }
    : { text: '后台未就绪 · 空数据', type: 'warning' as const };
});
</script>

<template>
  <header class="crm-top">
    <div class="crumb">
      <span class="crumb-root">CRM</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>

    <div class="actions">
      <NTag :type="sourceTag.type" size="small" :bordered="false" round>{{ sourceTag.text }}</NTag>

      <NTooltip trigger="hover" placement="bottom">
        <template #trigger>
          <div class="switch-wrap">
            <span class="switch-label">演示数据</span>
            <NSwitch :value="demoMode" size="small" @update:value="(v: boolean) => emit('toggleDemo', v)" />
          </div>
        </template>
        开启使用静态演示数据；关闭后已接入的页面改走后台 /crm/** 接口，未接入的页面显示空态（{{ wired.wired }}/{{
          wired.total
        }}
        页已接入）
      </NTooltip>

      <!--
        20261123-chenweihua：主题/明暗纯图标按钮，样式与交互对齐 /crms 顶栏（CrmsTopbar 的 icon-btn）；
        主题上抛 openTheme，明暗走 themeStore.toggleThemeScheme，与主系统共用同一主题状态
      -->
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

      <!--
        20261123-chenweihua：「返回 OA」改为复用主系统 UserAvatar（头像 + 昵称 + 下拉菜单），
        与 /crms 顶栏一致；回主系统走头像下拉，不再单独放返回按钮
      -->
      <div class="avatar">
        <UserAvatar />
      </div>
    </div>
  </header>
</template>

<style scoped>
.crm-top {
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
  flex: 0 1 auto;
  align-items: center;
  gap: 6px;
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
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

.switch-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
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

/* 20261123-chenweihua：图标按钮对齐 CrmsTopbar 的 icon-btn（32px 方钮 + hover 主色描边），
   配色走本子系统 --pv-* 令牌，随主题色 / 明暗自动联动 */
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
    border-color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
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
  margin-left: 2px;
}
</style>
