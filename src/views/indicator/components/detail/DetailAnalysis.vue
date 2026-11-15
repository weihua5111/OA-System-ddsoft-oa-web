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

/** 20261115-chenweihua：页签条移入卡片头部，内容按 tab 在下方单独渲染 */
const TABS = [
  { key: 'unit', label: '单位' },
  { key: 'trend', label: '趋势' },
  { key: 'unitCompose', label: '单元组成' },
  { key: 'factorCompose', label: '因子组成' }
];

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
          <!-- 只借用页签条，内容在下方单独渲染；20261115-chenweihua：标签文字必须走 #tab 插槽 -->
          <NTabs :value="tab" type="line" size="small" class="im-danalysis__tabs" @update:value="setTab">
            <NTabPane v-for="t in TABS" :key="t.key" :name="t.key">
              <template #tab>{{ t.label }}</template>
            </NTabPane>
          </NTabs>
        </div>
      </template>
      <template #header-extra>
        <span class="im-danalysis__note">二级页面五区域：页签切换 / 分析图形 / 提示 / 明细数据 / 通用组件</span>
      </template>

      <template v-if="tab === 'unit'">
        <ImChart :option="unitBarOpt" :height="unitBarHeight" />
        <NEmpty v-if="!units.length" description="当前单位视角下无下级数据" />
      </template>

      <ImChart v-else-if="tab === 'trend'" :option="trendOpt" height="300px" />

      <ImDonutLegend
        v-else-if="tab === 'unitCompose'"
        :segments="segSegments"
        :legend="segLegend"
        center-label="单元"
        center-sub="业务板块组成"
        size="200px"
      />

      <template v-else>
        <NDataTable v-if="hasFactor" :columns="factorColumns" :data="compose.items" :bordered="false" size="small" />
        <NEmpty v-else description="该指标暂无因子组成内容" class="im-danalysis__empty" />
      </template>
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
  width: 100%;
}

.im-danalysis__title {
  flex: none;
  font-size: 16px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

/* 20261115-chenweihua：页签占剩余宽度，Naive 根节点默认 width:100% 需让出空间给 header-extra */
.im-danalysis__tabs {
  flex: 1 1 auto;
  min-width: 0;
}

/* 非 animated 时页签面板是 .n-tabs 的直接子节点（.n-tab-pane，带 8px 上内边距），直接隐藏空面板 */
.im-danalysis__tabs :deep(.n-tab-pane) {
  display: none;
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
