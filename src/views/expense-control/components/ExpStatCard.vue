<script setup lang="ts">
// 20261229-chenweihua：费控 KPI 指标卡（数值 + 标签 + 辅助说明，可点击跳转对应报表）。
export type ExpStatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

const props = withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    sub?: string;
    note?: string;
    tone?: ExpStatTone;
    active?: boolean;
    clickable?: boolean;
  }>(),
  { sub: '', note: '', tone: 'default', active: false, clickable: false }
);

const emit = defineEmits<{ click: [] }>();

function onClick(): void {
  if (props.clickable) emit('click');
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.clickable) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    emit('click');
  }
}
</script>

<template>
  <div
    class="ec-stat"
    :class="[`tone-${tone}`, { 'is-clickable': clickable, 'is-active': active }]"
    :role="clickable ? 'button' : undefined"
    :tabindex="clickable ? 0 : undefined"
    @click="onClick"
    @keydown="onKeydown"
  >
    <div class="ec-stat-label">{{ label }}</div>
    <div class="ec-stat-value" :title="String(value)">{{ value }}</div>
    <div v-if="sub" class="ec-stat-sub">{{ sub }}</div>
    <div v-if="note" class="ec-stat-note">{{ note }}</div>
  </div>
</template>

<style scoped>
.ec-stat {
  --ec-stat-tone: var(--ec-text);
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--ec-border-soft);
  border-radius: 10px;
  background: var(--ec-surface);
  text-align: left;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.ec-stat.is-clickable {
  cursor: pointer;
}
.ec-stat.is-clickable:hover,
.ec-stat.is-clickable:focus-visible {
  border-color: var(--ec-stat-tone);
  box-shadow: 0 2px 10px rgb(var(--base-text-color) / 0.08);
  outline: none;
}
.ec-stat.is-active {
  border-color: var(--ec-stat-tone);
}
.tone-primary {
  --ec-stat-tone: var(--ec-primary);
}
.tone-success {
  --ec-stat-tone: var(--ec-success);
}
.tone-warning {
  --ec-stat-tone: var(--ec-warning);
}
.tone-danger {
  --ec-stat-tone: var(--ec-error);
}
.tone-info {
  --ec-stat-tone: var(--ec-info);
}
.ec-stat-label {
  overflow: hidden;
  font-size: 12px;
  color: var(--ec-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ec-stat-value {
  overflow: hidden;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--ec-stat-tone);
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ec-stat-sub {
  overflow: hidden;
  font-size: 11px;
  color: var(--ec-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ec-stat-note {
  font-size: 11px;
  color: var(--ec-warning);
}
</style>
