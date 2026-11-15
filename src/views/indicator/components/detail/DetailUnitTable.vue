<script setup lang="ts">
/**
 * 指标在线动态监测 — 二级详情页明细数据表（FR-IND-11 十列口径）
 * 依赖：../ImLamp.vue、../ImYoy.vue
 * 被依赖：detail/DetailAnalysis.vue
 * 约束：月度/年度计划按「单位累计占全局累计的比重」折算，这是规格书给定的样例口径，
 *       后端提供真实分解计划后应改为直接取数，不再前端折算。
 */
import { computed, h } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorRow, UnitValueRow } from '@/types/api/indicator';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { fmtNum } from '../../utils';

const props = defineProps<{ ind: IndicatorRow; units: UnitValueRow[] }>();

const d = computed(() => props.ind.derive);
const shareBase = computed(() => d.value.cum || 1);
const yoySuffix = computed(() => (props.ind.kind === 'rate' ? 'pp' : '%'));

function monthPlanOf(u: UnitValueRow) {
  return props.ind.kind === 'rate' ? props.ind.target : (props.ind.target / 12) * (u.cum / shareBase.value);
}

function yearPlanOf(u: UnitValueRow) {
  return props.ind.kind === 'rate' ? props.ind.target : props.ind.target * (u.cum / shareBase.value);
}

function numCell(text: string) {
  return h('span', { class: 'im-dtable__num' }, text);
}

const columns = computed<DataTableColumns<UnitValueRow>>(() => [
  { title: '单位', key: 'unitName', minWidth: 140, fixed: 'left' },
  {
    title: '当期值',
    key: 'cur',
    width: 110,
    align: 'right',
    render: row => numCell(fmtNum(row.cur, props.ind.precision))
  },
  {
    title: '累计值',
    key: 'cum',
    width: 110,
    align: 'right',
    render: row => numCell(fmtNum(row.cum, props.ind.precision))
  },
  {
    title: '同比量',
    key: 'yoy',
    width: 100,
    align: 'right',
    render: row => h(ImYoy, { value: row.yoy, dir: props.ind.dir, suffix: yoySuffix.value })
  },
  {
    title: '环比量',
    key: 'mom',
    width: 100,
    align: 'right',
    render: () => h(ImYoy, { value: d.value.mom, dir: props.ind.dir, suffix: '%' })
  },
  {
    title: '月度计划',
    key: 'monthPlan',
    width: 110,
    align: 'right',
    render: row => numCell(fmtNum(monthPlanOf(row), props.ind.precision))
  },
  {
    title: '月计划监控',
    key: 'level',
    width: 100,
    align: 'center',
    render: row => h(ImLamp, { level: row.level, showLabel: false })
  },
  {
    title: '月度计划完成',
    key: 'monthRate',
    width: 120,
    align: 'right',
    render: row => {
      const plan = monthPlanOf(row);
      return numCell(`${fmtNum(plan ? (row.cur / plan) * 100 : 0, 1)}%`);
    }
  },
  {
    title: '年度计划',
    key: 'yearPlan',
    width: 110,
    align: 'right',
    render: row => numCell(fmtNum(yearPlanOf(row), props.ind.precision))
  },
  {
    title: '年度计划完成',
    key: 'yearRate',
    width: 120,
    align: 'right',
    render: row => numCell(`${fmtNum(row.yearRate, 1)}%`)
  }
]);
</script>

<template>
  <NCard size="small" :bordered="false" title="明细数据">
    <NDataTable :columns="columns" :data="units" :bordered="false" size="small" :max-height="360" :scroll-x="1180">
      <template #empty>
        <NEmpty description="当前单位视角下无明细数据" />
      </template>
    </NDataTable>
  </NCard>
</template>

<style scoped>
:deep(.im-dtable__num) {
  font-variant-numeric: tabular-nums;
}
</style>
