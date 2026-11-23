<script setup lang="ts">
// 20261123-chenweihua：CRM 子系统顶栏（页面标题 + 数据源开关 + 主题 + 返回 OA）。
// 依赖：naive-ui（NSwitch / NButton / NTag）、demo/catalog（接入进度口径）。
// 被依赖：crm-shell.vue。只上抛事件，不在顶栏内直接改数据源，保证「一键切换」只走一个入口。
import { computed } from 'vue';
import { NButton, NSwitch, NTag, NTooltip } from 'naive-ui';
import { wiredSummary } from '../demo/catalog';

const props = defineProps<{
  title: string;
  demoMode: boolean;
  backendReady: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggleDemo', on: boolean): void;
  (e: 'openTheme'): void;
  (e: 'back'): void;
}>();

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

      <NButton quaternary size="small" @click="emit('openTheme')">
        <template #icon>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3a9 9 0 0 0 0 18 4.5 4.5 0 0 1 0-9 4.5 4.5 0 0 1 0-9z" />
          </svg>
        </template>
        主题
      </NButton>

      <NButton quaternary size="small" @click="emit('back')">
        <template #icon>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </template>
        返回 OA
      </NButton>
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
</style>
