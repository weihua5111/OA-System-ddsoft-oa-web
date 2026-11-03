<script setup lang="ts">
/**
 * 工作台指标卡
 *
 * 20261026-chenweihua：工作台的卡片比统计页多一条左侧色带 ——
 * 两类页面长得太像时，用户会以为点错了页面；色带是最轻的区分手段。
 *
 * 20261103-chenweihua：卡片底色改成 --crm-surface-muted、发丝描边 + 圆角，
 * 与工作台其它面板卡（.crm-panel）同一套令牌 ——
 * 原来这张卡只有 1px 通用灰描边、没有底色，
 * 压在白底面板上像一张没做完的草稿纸。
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
  border: 1px solid var(--crm-hairline);
  border-left: 3px solid var(--crm-hairline-strong);
  border-radius: var(--crm-radius-panel);
  background: var(--crm-surface-muted);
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
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

.dashboard-metric__value {
  margin: 4px 0 0;
  color: var(--crm-text);
  font-size: 22px;
  font-weight: 600;
  line-height: 28px;
  font-variant-numeric: tabular-nums;
}

.dashboard-metric__hint {
  margin: 2px 0 0;
  color: var(--crm-text-tertiary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}
</style>
