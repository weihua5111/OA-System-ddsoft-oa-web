<script setup lang="ts">
/**
 * CRM 图表容器（ECharts）
 *
 * 20261027-chenweihua：统计域的图表页（客户属性分析 / 销售漏斗 / 销售预测 /
 * 业务增长统计）都要画饼图与柱图，直接在每个页面里 echarts.init 会重复四遍
 * 初始化、resize、主题切换与销毁的样板 —— 其中「销毁」漏掉一次，
 * 路由来回切几次之后 canvas 会越堆越多，显存一直涨。
 *
 * 20261027-chenweihua：容器高度用动态 style 而不是写死在 style 标签里 ——
 * 不同图表高度不同（饼图 320、柱图 420），固定成一套就得让调用方再包一层。
 */
import { watch } from 'vue';
import { type ECOption, useEcharts } from '@/hooks/common/echarts';

interface Props {
  /** 图表配置 */
  option: ECOption;
  /** 容器高度 */
  height?: string;
}

const props = withDefaults(defineProps<Props>(), { height: '320px' });

const { domRef, updateOptions } = useEcharts<ECOption>(() => ({}));

watch(
  () => props.option,
  opt => {
    updateOptions(() => opt);
  },
  { deep: true, immediate: true }
);
</script>

<template>
  <div ref="domRef" class="crm-echart" :style="{ height: props.height }" />
</template>

<style scoped>
.crm-echart {
  width: 100%;
}
</style>
