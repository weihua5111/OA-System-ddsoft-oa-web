<script setup lang="ts">
// 20261115-chenweihua：KPI 卡（44px 图标方块 + 标签 + 大数字 + 副标题，UI 规范 §5.1）。
defineProps<{ label: string; value: string | number; sub?: string; color?: string }>();
defineEmits<{ click: [] }>();
</script>

<template>
  <div class="ex-kpi" @click="$emit('click')">
    <div class="kpi-icon" :style="{ background: `${color ?? '#2F6BFF'}14`, color: color ?? '#2F6BFF' }">
      <slot name="icon">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 3v18h18M18 17V9M13 17V5M8 17v-3" />
        </svg>
      </slot>
    </div>
    <div class="kpi-main">
      <div class="kpi-label">{{ label }}</div>
      <div class="kpi-value">{{ value }}</div>
      <div v-if="sub" class="kpi-sub">{{ sub }}</div>
    </div>
  </div>
</template>

<style scoped>
.ex-kpi {
  display: flex;
  gap: 14px;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 20px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.ex-kpi:hover {
  border-color: var(--ex-primary);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.kpi-icon {
  width: 44px;
  height: 44px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}
.kpi-main {
  min-width: 0;
}
.kpi-label {
  font-size: 12px;
  color: var(--ex-muted);
}
.kpi-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--ex-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  font-size: 12px;
  color: var(--ex-faint);
  margin-top: 2px;
}
</style>
