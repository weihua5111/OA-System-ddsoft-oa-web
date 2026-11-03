<script setup lang="ts">
/**
 * 统计指标卡
 *
 * 20261026-chenweihua：指标卡做成组件而不是每个页面各写一遍 ——
 * 五个统计页加工作台一共六处，同样的卡片在不同页面高低胖瘦不一的话，
 * 翻两页就像两个系统。
 */
interface Props {
  /** 指标名 */
  label: string;
  /** 指标值（已格式化好的文本） */
  value: string;
  /** 副说明 */
  hint?: string;
  /** 强调色：不给就是中性色 */
  accent?: 'primary' | 'success' | 'warning';
}

defineProps<Props>();
</script>

<template>
  <div class="crm-stat-card" :class="accent ? `crm-stat-card--${accent}` : ''">
    <p class="crm-stat-card__label">{{ label }}</p>
    <p class="crm-stat-card__value">{{ value }}</p>
    <p v-if="hint" class="crm-stat-card__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.crm-stat-card {
  padding: 12px 14px;
  border: 1px solid var(--n-border-color, rgba(128, 128, 128, 0.16));
  border-radius: 8px;
  background: var(--n-color, transparent);
}

.crm-stat-card__label {
  margin: 0;
  font-size: 12px;
  opacity: 0.65;
}

.crm-stat-card__value {
  margin: 6px 0 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.crm-stat-card__hint {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.55;
}

.crm-stat-card--primary .crm-stat-card__value {
  color: #2080f0;
}

.crm-stat-card--success .crm-stat-card__value {
  color: #18a058;
}

.crm-stat-card--warning .crm-stat-card__value {
  color: #d97706;
}
</style>
