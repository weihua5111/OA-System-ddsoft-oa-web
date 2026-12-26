<script setup lang="ts">
/**
 * 画布底部状态 Dock：显示校验结果和变量面板入口。20261223-chenweihua
 */
import { computed } from 'vue';
import { NIcon } from 'naive-ui';
import { AlertCircleOutline, CheckmarkCircleOutline, CodeSlashOutline } from '@vicons/ionicons5';

const props = defineProps<{
  errors: number;
  warnings: number;
  variableCount: number;
  activePanel: 'validation' | 'variables' | null;
}>();

const emit = defineEmits<{
  toggle: [panel: 'validation' | 'variables'];
}>();

const summary = computed(() => {
  if (props.errors > 0) return `${props.errors} 个错误`;
  if (props.warnings > 0) return `${props.warnings} 个提醒`;
  return '校验通过';
});
</script>

<template>
  <div class="wf-status-dock">
    <button
      type="button"
      class="wf-status-item"
      :class="{ 'is-on': activePanel === 'validation', 'is-error': errors > 0, 'is-warning': errors === 0 && warnings > 0 }"
      @click="emit('toggle', 'validation')"
    >
      <NIcon :size="14">
        <AlertCircleOutline v-if="errors > 0 || warnings > 0" />
        <CheckmarkCircleOutline v-else />
      </NIcon>
      <span>{{ summary }}</span>
    </button>
    <span class="wf-status-sep" />
    <button
      type="button"
      class="wf-status-item"
      :class="{ 'is-on': activePanel === 'variables' }"
      @click="emit('toggle', 'variables')"
    >
      <NIcon :size="14"><CodeSlashOutline /></NIcon>
      <span>{{ variableCount }} 个变量</span>
    </button>
  </div>
</template>

<style scoped>
.wf-status-dock {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 12px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 94%);
  backdrop-filter: blur(10px);
  box-shadow: 0 6px 20px rgb(var(--base-text-color) / 10%);
}
.wf-status-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 27px;
  padding: 0 10px;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 68%);
  background: transparent;
  transition: background 0.14s ease, color 0.14s ease;
}
.wf-status-item:hover { background: rgb(var(--base-text-color) / 6%); }
.wf-status-item.is-on { background: rgb(var(--primary-color) / 11%); color: rgb(var(--primary-color)); }
.wf-status-item.is-error { color: rgb(var(--error-color)); }
.wf-status-item.is-warning { color: rgb(var(--warning-color)); }
.wf-status-item.is-error.is-on { background: rgb(var(--error-color) / 10%); }
.wf-status-item.is-warning.is-on { background: rgb(var(--warning-color) / 12%); }
.wf-status-sep { width: 1px; height: 14px; background: rgb(var(--base-text-color) / 12%); }
</style>