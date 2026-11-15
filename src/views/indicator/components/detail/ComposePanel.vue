<script setup lang="ts">
/**
 * 指标在线动态监测 — 组成分析区（FR-IND-09）
 * 依赖：../ImDonutLegend.vue、../../constants
 * 被依赖：detail.vue
 */
import { computed } from 'vue';
import type { ComposeData } from '@/types/api/indicator';
import ImDonutLegend from '@/views/indicator/components/ImDonutLegend.vue';
import { CATEGORY_COLORS } from '../../constants';
import { fmtNum } from '../../utils';

const props = defineProps<{ compose: ComposeData; unit: string; precision: number }>();

function colorAt(i: number) {
  return CATEGORY_COLORS[i % CATEGORY_COLORS.length];
}

const segments = computed(() =>
  props.compose.items.map((it, i) => ({ label: it.name, value: it.ratio, color: colorAt(i) }))
);

const legend = computed(() =>
  props.compose.items.map((it, i) => ({
    label: it.name,
    text: `${fmtNum(it.value, props.precision)} ${props.unit} · ${fmtNum(it.ratio, 1)}%`,
    color: colorAt(i)
  }))
);
</script>

<template>
  <NCard size="small" :bordered="false" title="组成分析" class="im-compose">
    <ImDonutLegend
      :segments="segments"
      :legend="legend"
      :center-label="compose.type.slice(0, 2)"
      center-sub="构成"
      size="150px"
    />
    <p class="im-compose__note">{{ compose.note }}</p>
  </NCard>
</template>

<style scoped>
.im-compose {
  height: 100%;
}

.im-compose__note {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
