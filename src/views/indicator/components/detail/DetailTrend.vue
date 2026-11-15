<script setup lang="ts">
/**
 * 指标在线动态监测 — 趋势分析卡（FR-IND-08）
 * 依赖：../../charts、../ImChart.vue
 * 被依赖：detail.vue
 * 约束：粒度（月/季/年）由父组件取数后传入，本组件只负责切换与展示；
 *       量指标按可加性求和、率指标取平均，折叠口径见 data/analytics.grainSeries。
 */
import { computed } from 'vue';
import type { ECOption } from '@/hooks/common/echarts';
import type { TrendSeries } from '@/types/api/indicator';
import ImChart from '../ImChart.vue';
import { trendOption } from '../../charts';

const props = defineProps<{ series: TrendSeries | null; grain: '月' | '季' | '年' }>();
const emit = defineEmits<{ (e: 'update:grain', value: '月' | '季' | '年'): void }>();

const GRAIN_OPTIONS = [
  { label: '月', value: '月' },
  { label: '季', value: '季' },
  { label: '年', value: '年' }
];

const option = computed<ECOption>(() => (props.series ? trendOption(props.series) : {}));

const note = computed(() => {
  if (props.grain === '月') {
    return '月度指标：本年 12 个月对比去年同期 · 灰柱=去年同期 · 蓝柱=本年累计 · 绿阶梯=月计划 · 橙线=同比（率指标取同比增量）';
  }
  if (props.grain === '季') {
    return '季度视图：可加指标按季求和、率指标取平均 · 灰柱=去年同期同季 · 蓝柱=本年累计 · 绿阶梯=计划 · 橙线=同比';
  }
  return '年度视图：整年累计与年度计划对比 · 灰柱=去年同期 · 蓝柱=本年累计 · 绿阶梯=年度计划';
});

function onGrain(value: string | number | boolean) {
  const next = String(value) as '月' | '季' | '年';
  if (next !== props.grain) emit('update:grain', next);
}
</script>

<template>
  <NCard size="small" :bordered="false">
    <!-- 20261115-chenweihua：图例说明移到卡片头部，和「趋势分析」标题同一行 -->
    <template #header>
      <div class="im-trend__head">
        <span class="im-trend__heading">趋势分析</span>
        <p class="im-trend__note">{{ note }}</p>
      </div>
    </template>
    <template #header-extra>
      <!--
        20261115-chenweihua：naive-ui 无 NSegmented 导出（幻影组件会阻断 rollup 构建），
        用 NRadioGroup＋NRadioButton 实现同语义的粒度切换（与 OpsMonitorPanel 同一写法）。
      -->
      <NRadioGroup :value="grain" size="small" class="im-trend__grain" @update:value="onGrain">
        <NRadioButton v-for="opt in GRAIN_OPTIONS" :key="opt.value" :value="opt.value" :label="opt.label" />
      </NRadioGroup>
    </template>
    <ImChart :option="option" height="300px" />
  </NCard>
</template>

<style scoped>
.im-trend__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.im-trend__heading {
  flex: none;
}

.im-trend__grain {
  flex: none;
}

.im-trend__note {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
