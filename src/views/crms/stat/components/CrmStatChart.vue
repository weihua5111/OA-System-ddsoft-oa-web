<script setup lang="ts">
/**
 * 统计图表容器（带空态遮罩）
 *
 * 20261028-chenweihua：原型这几张统计页的图表区都是「坐标轴 + 图例」的完整版式，
 * 后端聚合端点没落地时如果直接换成 NEmpty，坐标轴与图例位置就没了，
 * 后面接口补齐还要重新做一遍版式。
 * 所以这里保留空图表（坐标轴、图例都画出来），只在中间盖一层空态提示 ——
 * 结构先立住，数据到位就自动填上。
 */
import type { ECOption } from '@/hooks/common/echarts';
import CrmEChart from '@/views/crms/stat/components/CrmEChart.vue';

interface Props {
  /** 图表配置 */
  option: ECOption;
  /** 图表高度 */
  height?: string;
  /** 空态文案；不给就不显示空态 */
  empty?: string;
}

const props = withDefaults(defineProps<Props>(), { height: '420px', empty: '' });
</script>

<template>
  <div class="crm-stat-chart" :style="{ height: props.height }">
    <CrmEChart :option="props.option" :height="props.height" />
    <div v-if="props.empty" class="crm-stat-chart__empty">
      <NEmpty :description="props.empty" size="small" />
    </div>
  </div>
</template>

<style scoped>
.crm-stat-chart {
  position: relative;
  width: 100%;
}

.crm-stat-chart__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
</style>
