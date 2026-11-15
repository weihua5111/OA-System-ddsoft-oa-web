<script setup lang="ts">
/**
 * 指标在线动态监测 — ECharts 统一包装
 * 依赖：@/hooks/common/echarts
 * 被依赖：模块全部含图视图
 */
import { watch } from 'vue';
import { type ECOption, useEcharts } from '@/hooks/common/echarts';

const props = withDefaults(defineProps<{ option: ECOption; height?: string }>(), { height: '300px' });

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
  <div ref="domRef" class="im-chart" :style="{ height }" />
</template>

<style scoped>
.im-chart {
  width: 100%;
}
</style>
