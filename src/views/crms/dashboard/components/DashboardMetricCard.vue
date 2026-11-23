<script setup lang="ts">
/**
 * 工作台指标卡
 *
 * 20261123-chenweihua：按用户提供的参考图改版 ——
 * 白卡细描边，大号深色数值在上、灰色标签在下，无图标块。
 * 原「左侧图标块 + 彩色数值」样式与 icon/tone 入参一并废弃。
 * 配色走 CRM 令牌（--crm-*），暗色主题自动适配。
 */

interface Props {
  /** 指标名 */
  label: string;
  /** 指标值（已格式化好的文本） */
  value: string;
}

defineProps<Props>();
</script>

<template>
  <div class="dashboard-metric">
    <div class="metric-value">{{ value }}</div>
    <div class="metric-label">{{ label }}</div>
  </div>
</template>

<style scoped>
/* 卡面：CRM 表面色 + 发丝描边 + 8px 圆角 + 轻阴影（暗色自动适配） */
.dashboard-metric {
  padding: 20px;
  border: 1px solid var(--crm-hairline);
  border-radius: 8px;
  background: var(--crm-surface);
  box-shadow: 0 1px 2px rgb(0 0 0 / 4%);
}

/* 大号深色数值在上；等宽数字对齐，超长省略号截断不撑破卡面 */
.metric-value {
  overflow: hidden;
  color: var(--crm-text);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}

/* 灰色标签在下 */
.metric-label {
  margin-top: 6px;
  color: var(--crm-text-secondary);
  font-size: 13px;
}
</style>
