<script setup lang="ts">
/**
 * 指标在线动态监测 — 二级详情页（FR-IND-11 页签切换 / 分析图形 / 明细数据）
 * 依赖：../../charts、../ImChart.vue、../ImDonutLegend.vue、DetailUnitTable.vue
 * 被依赖：detail.vue
 */
import { computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { ComposeData, IndicatorRow, LampKey, TrendSeries, UnitValueRow } from '@/types/api/indicator';
import ImChart from '@/views/indicator/components/ImChart.vue';
import ImDonutLegend from '@/views/indicator/components/ImDonutLegend.vue';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import DetailUnitTable from '@/views/indicator/components/detail/DetailUnitTable.vue';
import { hbarOption, trendOption } from '../../charts';
import { CATEGORY_COLORS, LAMP_META, SEG_WEIGHT } from '../../constants';
import { fmtNum } from '../../utils';

const props = defineProps<{
  ind: IndicatorRow;
  series: TrendSeries;
  compose: ComposeData;
  units: UnitValueRow[];
  level: LampKey;
}>();

const tab = ref('unit');

function setTab(key: string) {
  tab.value = key;
}

const trendOpt = computed(() => trendOption(props.series));

const unitBarOpt = computed(() =>
  hbarOption(
    props.units.map(u => ({
      label: u.unitName,
      value: u.cum,
      color: LAMP_META[u.level].color,
      lamp: u.level,
      digits: props.ind.precision
    }))
  )
);

const unitBarHeight = computed(() => `${Math.max(1, props.units.length) * 32 + 16}px`);

const boards = Object.keys(SEG_WEIGHT);

const segColor = (i: number) => CATEGORY_COLORS[i % CATEGORY_COLORS.length];

const segSegments = computed(() =>
  boards.map((b, i) => ({ label: b, value: SEG_WEIGHT[b] * 100, color: segColor(i) }))
);

const segLegend = computed(() =>
  boards.map((b, i) => ({
    label: b,
    text: `${fmtNum(props.ind.derive.cum * SEG_WEIGHT[b], props.ind.precision)} ${props.ind.unit}`,
    color: segColor(i)
  }))
);

const hasFactor = computed(() => props.compose.type === '因子组成');

const factorColumns: DataTableColumns<ComposeData['items'][number]> = [
  { title: '因子', key: 'name', minWidth: 160 },
  {
    title: '完成值',
    key: 'value',
    width: 140,
    align: 'right',
    render: row => h('span', { class: 'im-danalysis__num' }, fmtNum(row.value, props.ind.precision))
  },
  {
    title: '占比',
    key: 'ratio',
    width: 120,
    align: 'right',
    render: row => h('span', { class: 'im-danalysis__num' }, `${fmtNum(row.ratio, 1)}%`)
  }
];
</script>

<template>
  <div class="im-danalysis">
    <NCard size="small" :bordered="false">
      <template #header>
        <div class="im-danalysis__head">
          <span class="im-danalysis__title">{{ ind.name }} · 详细分析</span>
          <ImLamp :level="level" />
        </div>
      </template>
      <template #header-extra>
        <span class="im-danalysis__note">二级页面五区域：页签切换 / 分析图形 / 提示 / 明细数据 / 通用组件</span>
      </template>

      <NTabs :value="tab" type="line" animated @update:value="setTab">
        <NTabPane name="unit" tab="单位">
          <ImChart :option="unitBarOpt" :height="unitBarHeight" />
          <NEmpty v-if="!units.length" description="当前单位视角下无下级数据" />
        </NTabPane>

        <NTabPane name="trend" tab="趋势">
          <ImChart :option="trendOpt" height="300px" />
        </NTabPane>

        <NTabPane name="unitCompose" tab="单元组成">
          <ImDonutLegend
            :segments="segSegments"
            :legend="segLegend"
            center-label="单元"
            center-sub="业务板块组成"
            size="200px"
          />
        </NTabPane>

        <NTabPane name="factorCompose" tab="因子组成">
          <NDataTable v-if="hasFactor" :columns="factorColumns" :data="compose.items" :bordered="false" size="small" />
          <NEmpty v-else description="该指标暂无因子组成内容" class="im-danalysis__empty" />
        </NTabPane>
      </NTabs>
    </NCard>

    <DetailUnitTable :ind="ind" :units="units" />
  </div>
</template>

<style scoped>
.im-danalysis {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-danalysis__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

.im-danalysis__title {
  font-size: 16px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

.im-danalysis__note {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-danalysis__empty {
  padding: 32px 0;
}

:deep(.im-danalysis__num) {
  font-variant-numeric: tabular-nums;
}
</style>
