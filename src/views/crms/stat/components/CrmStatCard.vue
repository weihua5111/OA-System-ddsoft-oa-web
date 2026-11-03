<script setup lang="ts">
/**
 * 统计指标卡
 *
 * 20261026-chenweihua：指标卡做成组件而不是每个页面各写一遍 ——
 * 五个统计页加工作台一共六处，同样的卡片在不同页面高低胖瘦不一的话，
 * 翻两页就像两个系统。
 *
 * 20261103-chenweihua：改用 CRM 令牌，并和工作台的 DashboardMetricCard 统一外观。
 *
 * ① **不再用 `background: var(--n-color, transparent)`** ——
 *    `--n-color` 是 naive 的**内部变量**，它由祖先的 naive 组件（原先是壳里那张 NCard）提供；
 *    一旦祖先不是 naive 组件，CSS 变量会继续向上继承，
 *    于是这张卡会继承到外层某个蓝色 --n-color，整片变成蓝底蓝字（实测）。
 *    组件自己的颜色一律走 --crm-* 令牌，不依赖 naive 内部变量。
 * ② 底色改成 --crm-surface-muted + 发丝描边 + 圆角，与工作台指标卡同一套外观，
 *    强调色从「数字着色」改成「左侧色带」—— 数字保持深色才读得清。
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
  border: 1px solid var(--crm-hairline);
  border-left: 3px solid var(--crm-hairline-strong);
  border-radius: var(--crm-radius-panel);
  background: var(--crm-surface-muted);
}

.crm-stat-card__label {
  margin: 0;
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

.crm-stat-card__value {
  margin: 4px 0 0;
  color: var(--crm-text);
  font-size: 22px;
  font-weight: 600;
  line-height: 28px;
  font-variant-numeric: tabular-nums;
}

.crm-stat-card__hint {
  margin: 2px 0 0;
  color: var(--crm-text-tertiary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

/* 强调色落在左侧色带上；数字保持 --crm-text，深底浅字才读得清 */
.crm-stat-card--primary {
  border-left-color: #2080f0;
}

.crm-stat-card--success {
  border-left-color: #18a058;
}

.crm-stat-card--warning {
  border-left-color: #d97706;
}
</style>
