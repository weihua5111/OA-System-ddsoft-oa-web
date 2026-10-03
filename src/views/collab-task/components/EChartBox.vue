<script setup lang="ts">
/**
 * ECharts 统一包装（§8.2 复用 useEcharts hook）
 * 传入 option 即渲染；option 变化自动更新；跟随主题亮/暗切换。
 */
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
  <div ref="domRef" :style="{ height: height || '300px', width: '100%' }" />
</template>
