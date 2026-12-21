<script setup lang="ts">
// DCIM 热力控制面板：四种指标切换 + 关闭 + 热点 TOP5，逐项标注数据来源。
// 依赖：pro-types。被依赖：DcimRoom3D.vue。
// 约束：颜色由 three 计算后以 rgb() 动态注入，不硬编码任何色值；温度标注演示，其余标注台账。
import { HEATMAP_META } from '../pro-types';
import type { HeatmapMode, HeatmapSample } from '../pro-types';

defineProps<{ mode: HeatmapMode; samples: HeatmapSample[] }>();
const emit = defineEmits<{ (e: 'change', mode: HeatmapMode): void }>();
const modes: HeatmapMode[] = ['temperature', 'power', 'capacity', 'weight', 'none'];

/** three 色值（0xRRGGBB）转 css rgb()，用整除与取模避免位运算。 */
function cssColor(hex: number): string {
  const r = Math.floor(hex / 65536) % 256;
  const g = Math.floor(hex / 256) % 256;
  const b = hex % 256;
  return `rgb(${r} ${g} ${b})`;
}
</script>

<template>
  <div class="pro-heat">
    <div class="pro-head">热力叠加</div>
    <div class="pro-heat-modes">
      <button v-for="m in modes" :key="m" type="button" :class="{ active: mode === m }" @click="emit('change', m)">
        {{ HEATMAP_META[m].label }}
      </button>
    </div>
    <div class="pro-heat-source">{{ HEATMAP_META[mode].source }}</div>
    <div v-if="samples.length && mode !== 'none'" class="pro-heat-top">
      <div class="pro-heat-top-head">热点 TOP5</div>
      <div v-for="(s, i) in samples.slice(0, 5)" :key="s.rackId" class="pro-heat-row">
        <span class="pro-rank">{{ i + 1 }}</span>
        <span class="pro-swatch" :style="{ background: cssColor(s.color) }" />
        <b>{{ s.rackCode }}</b>
        <span class="pro-value">{{ s.value }}{{ s.unit }}</span>
      </div>
    </div>
  </div>
</template>
