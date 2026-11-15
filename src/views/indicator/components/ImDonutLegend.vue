<script setup lang="ts">
/**
 * 指标在线动态监测 — 环形图 + 右侧图例（组成分析通用块）
 * 依赖：../charts、ImChart.vue
 * 被依赖：detail/ComposePanel.vue、detail/DetailAnalysis.vue
 */
import { computed } from 'vue';
import ImChart from '@/views/indicator/components/ImChart.vue';
import { type DonutSegment, donutOption } from '../charts';

const props = withDefaults(
  defineProps<{
    segments: DonutSegment[];
    legend: { label: string; text: string; color: string }[];
    centerLabel?: string;
    centerSub?: string;
    size?: string;
  }>(),
  { centerLabel: '', centerSub: '', size: '150px' }
);

const option = computed(() => donutOption(props.segments, props.centerLabel, props.centerSub));
</script>

<template>
  <div class="im-donut">
    <ImChart :option="option" :height="size" class="im-donut__chart" :style="{ width: size }" />
    <div class="im-donut__legend">
      <div v-for="(it, i) in legend" :key="i" class="im-donut__item">
        <i class="im-donut__dot" :style="{ background: it.color }" />
        <span class="im-donut__label">{{ it.label }}</span>
        <b class="im-donut__value">{{ it.text }}</b>
      </div>
      <NEmpty v-if="!legend.length" description="暂无组成数据" size="small" />
    </div>
  </div>
</template>

<style scoped>
.im-donut {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.im-donut__chart {
  flex: 0 0 auto;
}

.im-donut__legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
}

.im-donut__item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-donut__dot {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 2px;
}

.im-donut__label {
  flex: 0 0 auto;
}

.im-donut__value {
  margin-left: auto;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}
</style>
