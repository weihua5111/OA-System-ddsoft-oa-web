<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统统计卡片：概览数字 + 图标 + 辅助说明，色调仅用语义 CSS 变量。
 */
import RsvIcon from './RsvIcon.vue';

withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    hint?: string;
    icon?: string;
    tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  }>(),
  { hint: '', icon: 'chart', tone: 'primary' }
);
</script>

<template>
  <div class="rsv-stat" :class="`is-${tone}`">
    <span class="rsv-stat__ico" aria-hidden="true">
      <RsvIcon :name="icon" :size="18" />
    </span>
    <div class="rsv-stat__body">
      <span class="rsv-stat__label">{{ label }}</span>
      <strong class="rsv-stat__value">{{ value }}</strong>
      <span v-if="hint" class="rsv-stat__hint">{{ hint }}</span>
    </div>
  </div>
</template>

<style scoped>
.rsv-stat {
  --tone: var(--pv-primary);
  --tone-soft: var(--pv-primary-soft);
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
}
.rsv-stat.is-success {
  --tone: var(--pv-success);
  --tone-soft: var(--pv-success-soft);
}
.rsv-stat.is-warning {
  --tone: var(--pv-warning);
  --tone-soft: var(--pv-warning-soft);
}
.rsv-stat.is-danger {
  --tone: var(--pv-error);
  --tone-soft: var(--pv-error-soft);
}
.rsv-stat.is-info {
  --tone: var(--pv-info);
  --tone-soft: var(--pv-info-soft);
}
.rsv-stat.is-neutral {
  --tone: var(--pv-text-2);
  --tone-soft: var(--pv-fill);
}
.rsv-stat__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--tone);
  background: var(--tone-soft);
}
.rsv-stat__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}
.rsv-stat__label {
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-stat__value {
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.rsv-stat__hint {
  font-size: 11px;
  color: var(--pv-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
