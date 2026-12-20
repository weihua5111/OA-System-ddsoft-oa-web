<script setup lang="ts">
// 20261219-chenweihua：资产模块 KPI 卡（图标块 + 主数值 + 指标名 + 可核对副指标 + 可选迷你趋势）。
// 依赖：全局 SvgIcon、naive-ui NCard/NTooltip/NIcon、@vicons/ionicons5。被依赖：各页顶部指标区。
// 约束（UI 规范 §5）：
//   · 一排 4 张；主数值用正文色，只有图标块与迷你趋势带语义色，不给数字上色；
//   · 副指标必须是可核对数据（口径写在 hint 悬停里），不写无法核对的环比/同比；
//   · 迷你趋势只画传入的真实序列（trend），没有序列就不画，不造数据；
//   · 卡片不做 hover 上浮，只变边框色。
import { computed } from 'vue';
import { HelpCircleOutline } from '@vicons/ionicons5';

const props = withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    /** 数值后缀单位（如「万」「件」「%」），与 value 分开排版，便于对齐 */
    unit?: string;
    sub?: string;
    icon?: string;
    tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
    clickable?: boolean;
    active?: boolean;
    /** 迷你趋势的真实数据序列（按时间正序）；不传则不渲染 */
    trend?: number[];
    /** 指标口径说明，悬停问号展示 */
    hint?: string;
  }>(),
  { unit: '', sub: '', icon: '', tone: 'default', clickable: false, active: false, trend: () => [], hint: '' }
);

const SPARK_W = 72;
const SPARK_H = 26;

/** 迷你趋势折线：等分横轴、按极值归一化纵轴；序列为空或全等值时不画 */
const spark = computed(() => {
  const list = props.trend;
  if (list.length < 2) return null;
  const min = Math.min(...list);
  const max = Math.max(...list);
  const span = max - min || 1;
  const step = SPARK_W / (list.length - 1);
  const points = list.map((v, i) => {
    const x = Number((i * step).toFixed(1));
    const y = Number((SPARK_H - 2 - ((v - min) / span) * (SPARK_H - 4)).toFixed(1));
    return `${x},${y}`;
  });
  return {
    line: points.join(' '),
    area: `0,${SPARK_H} ${points.join(' ')} ${SPARK_W},${SPARK_H}`
  };
});
</script>

<template>
  <NCard
    class="as-kpi"
    :class="[`tone-${tone}`, { 'is-clickable': clickable, 'is-active': active }]"
    :bordered="false"
    size="small"
    hoverable
  >
    <div class="kpi-top">
      <div v-if="icon" class="kpi-icon">
        <SvgIcon :icon="icon" />
      </div>
      <div class="kpi-main">
        <div class="kpi-value">
          {{ value }}
          <span v-if="unit" class="kpi-unit">{{ unit }}</span>
        </div>
        <div class="kpi-label">{{ label }}</div>
      </div>
      <svg v-if="spark" class="kpi-spark" :viewBox="`0 0 ${SPARK_W} ${SPARK_H}`" aria-hidden="true">
        <polygon class="spark-area" :points="spark.area" />
        <polyline class="spark-line" :points="spark.line" />
      </svg>
    </div>

    <div v-if="sub || hint" class="kpi-foot">
      <span v-if="sub" class="kpi-sub">{{ sub }}</span>
      <NTooltip v-if="hint" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '360px' }">
        <template #trigger>
          <NIcon class="kpi-hint" :size="14" :component="HelpCircleOutline" />
        </template>
        {{ hint }}
      </NTooltip>
    </div>
  </NCard>
</template>

<style scoped>
.as-kpi {
  --sc: var(--text-1);
  height: 100%;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.as-kpi.is-clickable {
  cursor: pointer;
}

.tone-primary {
  --sc: rgb(var(--primary-color));
}
.tone-success {
  --sc: rgb(var(--success-color));
}
.tone-warning {
  --sc: rgb(var(--warning-color));
}
.tone-danger {
  --sc: rgb(var(--error-color));
}
.tone-info {
  --sc: rgb(var(--info-color));
}

.as-kpi.is-active {
  background: color-mix(in srgb, var(--sc) 7%, transparent);
  border-color: var(--sc);
}

.kpi-top {
  display: flex;
  gap: 12px;
  align-items: center;
}

.kpi-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 20px;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
  border-radius: 10px;
}

.kpi-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.kpi-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-1);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.kpi-unit {
  margin-left: 4px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-3);
}

.kpi-label {
  overflow: hidden;
  font-size: 13px;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.kpi-spark {
  flex: 0 0 auto;
  width: 72px;
  height: 26px;
  overflow: visible;
  color: var(--sc);
}

.spark-line {
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.spark-area {
  fill: currentcolor;
  opacity: 0.12;
}

.kpi-foot {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--line-color);
}

.kpi-sub {
  flex: 1 1 auto;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.kpi-hint {
  flex: 0 0 auto;
  color: var(--text-4);
  cursor: help;
  transition: color 0.15s;
}

.kpi-hint:hover {
  color: rgb(var(--primary-color));
}
</style>
