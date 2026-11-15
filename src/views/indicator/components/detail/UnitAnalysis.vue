<script setup lang="ts">
/**
 * 指标在线动态监测 — 单位分析区（FR-IND-07 板块页签 + 下级穿透）
 * 依赖：../ImLamp.vue、../ImYoy.vue、../../constants
 * 被依赖：detail.vue
 */
import { computed, h, ref } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorKind, UnitValueRow } from '@/types/api/indicator';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { SEG_WEIGHT } from '../../constants';
import { fmtNum } from '../../utils';

const props = defineProps<{ units: UnitValueRow[]; kind: IndicatorKind; precision: number; dir: number }>();

const emit = defineEmits<{ drill: [unitId: string] }>();

const boards = Object.keys(SEG_WEIGHT);
const board = ref(boards[0]);

const weight = computed(() => SEG_WEIGHT[board.value]);
const yoyTitle = computed(() => (props.kind === 'rate' ? '同比增量(pp)' : '累计同比(%)'));
const yoySuffix = computed(() => (props.kind === 'rate' ? 'pp' : '%'));

/** 率指标不做板块拆分（比率不可加权求和），量指标按样例权重折算 */
function scaled(value: number) {
  return props.kind === 'rate' ? value : Number((value * weight.value).toFixed(props.precision));
}

const columns = computed<DataTableColumns<UnitValueRow>>(() => [
  { title: '单位', key: 'unitName', minWidth: 140, render: row => h('span', { class: 'im-unit__name' }, row.unitName) },
  {
    title: '本期值',
    key: 'cur',
    width: 110,
    align: 'right',
    render: row => h('span', { class: 'im-unit__num' }, fmtNum(scaled(row.cur), props.precision))
  },
  {
    title: '累计值',
    key: 'cum',
    width: 110,
    align: 'right',
    render: row => h('span', { class: 'im-unit__num' }, fmtNum(scaled(row.cum), props.precision))
  },
  {
    title: yoyTitle.value,
    key: 'yoy',
    width: 120,
    align: 'right',
    render: row => h(ImYoy, { value: row.yoy, dir: props.dir, suffix: yoySuffix.value })
  },
  {
    title: '年度完成',
    key: 'yearRate',
    width: 100,
    align: 'right',
    render: row => h('span', { class: 'im-unit__num' }, `${fmtNum(row.yearRate, 1)}%`)
  },
  {
    title: '监控灯',
    key: 'level',
    width: 80,
    align: 'center',
    render: row => h(ImLamp, { level: row.level, showLabel: false })
  },
  {
    title: '操作',
    key: 'op',
    width: 90,
    align: 'center',
    render: row =>
      row.hasChildren
        ? h(
            NButton,
            { text: true, type: 'primary', size: 'small', onClick: () => emit('drill', row.unitId) },
            { default: () => '穿透 ↓' }
          )
        : h('span', { class: 'im-unit__none' }, '—')
  }
]);

function setBoard(key: string) {
  board.value = key;
}
</script>

<template>
  <NCard size="small" :bordered="false" title="单位分析" class="im-unit">
    <NTabs :value="board" type="line" size="small" @update:value="setBoard">
      <NTabPane v-for="b in boards" :key="b" :name="b" :tab="b">
        <NDataTable :columns="columns" :data="units" :bordered="false" size="small" :max-height="260" :scroll-x="760">
          <template #empty>
            <NEmpty description="当前单位视角下无下级数据" />
          </template>
        </NDataTable>
      </NTabPane>
    </NTabs>
    <p class="im-unit__note">
      {{ kind === 'rate' ? '率指标取同比增量（百分点）' : '量指标取累计同比（%）' }} · 点击单位行穿透下级 ·
      板块为样例权重拆分
    </p>
  </NCard>
</template>

<style scoped>
.im-unit {
  height: 100%;
}

.im-unit__note {
  margin: 8px 0 0;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

:deep(.im-unit__name) {
  font-weight: 600;
}

:deep(.im-unit__num) {
  font-variant-numeric: tabular-nums;
}

:deep(.im-unit__none) {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.4);
}
</style>
