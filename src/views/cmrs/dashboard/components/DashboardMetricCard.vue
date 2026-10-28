<script setup lang="ts">
/**
 * 工作台指标卡
 *
 * 20261026-chenweihua：工作台的卡片比统计页多一条左侧色带 ——
 * 两类页面长得太像时，用户会以为点错了页面；色带是最轻的区分手段。
 */
interface Props {
  /** 指标名 */
  label: string;
  /** 指标值（已格式化好的文本） */
  value: string;
  /** 副说明 */
  hint?: string;
  /** 左侧色带颜色 */
  tone?: 'primary' | 'success' | 'warning' | 'info';
}

defineProps<Props>();
</script>

<template>
  <div class="dashboard-metric" :class="tone ? `dashboard-metric--${tone}` : ''">
    <p class="dashboard-metric__label">{{ label }}</p>
    <p class="dashboard-metric__value">{{ value }}</p>
    <p v-if="hint" class="dashboard-metric__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.dashboard-metric {
  padding: 12px 14px;
  border: 1px solid var(--n-border-color, rgba(128, 128, 128, 0.16));
  border-left: 3px solid rgba(128, 128, 128, 0.35);
  border-radius: 8px;
}

.dashboard-metric--primary {
  border-left-color: #2080f0;
}

.dashboard-metric--success {
  border-left-color: #18a058;
}

.dashboard-metric--warning {
  border-left-color: #d97706;
}

.dashboard-metric--info {
  border-left-color: #7c3aed;
}

.dashboard-metric__label {
  margin: 0;
  font-size: 12px;
  opacity: 0.65;
}

.dashboard-metric__value {
  margin: 6px 0 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.dashboard-metric__hint {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.55;
}
</style>
