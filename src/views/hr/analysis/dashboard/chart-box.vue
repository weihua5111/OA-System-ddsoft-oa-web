<script setup lang="ts">
// 20261117-chenweihua：驾驶舱图表包装（Task 5，EChartBox.vue 先例）。
// 直接消费宿主共享 useEcharts hook：option 变化自动更新、亮/暗主题随 theme store 继承，
// 不引新图表库；jsdom/零尺寸容器下 hook 自身跳过 init（空态不塌陷由页面 NEmpty 承担）。
import { watch } from 'vue';
import { type ECOption, useEcharts } from '@/hooks/common/echarts';

const props = defineProps<{ option: ECOption; height?: string }>();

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
  <div ref="domRef" class="hr-chart-box" :style="{ height: height || '280px' }" />
</template>

<style scoped>
.hr-chart-box {
  width: 100%;
}
</style>
