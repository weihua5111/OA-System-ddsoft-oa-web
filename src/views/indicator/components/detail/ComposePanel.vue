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
  <NCard size="small" :bordered="false" class="im-compose">
    <!-- 20261115-chenweihua：口径说明移到卡片头部，和「组成分析」标题同一行 -->
    <template #header>
      <div class="im-compose__head">
        <span class="im-compose__heading">组成分析</span>
        <p class="im-compose__note">{{ compose.note }}</p>
      </div>
    </template>

    <ImDonutLegend
      :segments="segments"
      :legend="legend"
      :center-label="compose.type.slice(0, 2)"
      center-sub="构成"
      size="150px"
    />
  </NCard>
</template>

<style scoped>
.im-compose {
  height: 100%;
}

.im-compose__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.im-compose__heading {
  flex: none;
}

.im-compose__note {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
