<script setup lang="ts">
/**
 * 指标在线动态监测 — 单位分析区（FR-IND-07 板块页签 + 下级穿透）
 * 依赖：../ImLamp.vue、../ImYoy.vue、../../constants
 * 被依赖：detail.vue
 */
import { computed, h, ref } from 'vue';
import { NButton, NTab } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorKind, UnitValueRow } from '@/types/api/indicator';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImNoteTip from '@/views/indicator/components/ImNoteTip.vue';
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

/** 20261116-chenweihua：口径说明改为标题右侧提示图标，文案随指标类型切换 */
const note = computed(
  () =>
    `${props.kind === 'rate' ? '率指标取同比增量（百分点）' : '量指标取累计同比（%）'} · 点击单位行穿透下级 · 板块为样例权重拆分`
);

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
  <NCard size="small" :bordered="false" class="im-unit">
    <!-- 20261115-chenweihua：口径与操作说明移到卡片头部，和「单位分析」标题同一行 -->
    <template #header>
      <!-- 20261116-chenweihua：口径说明改为标题右侧的感叹号提示，鼠标悬浮才展示 -->
      <div class="im-unit__head">
        <span class="im-unit__heading">单位分析</span>
        <ImNoteTip :text="note" />
        <!-- 20261116-chenweihua：板块页签由正文移到标题行右侧，页签只切换口径，表格统一在正文渲染 -->
        <NTabs :value="board" type="line" size="small" class="im-unit__tabs" @update:value="setBoard">
          <NTab v-for="b in boards" :key="b" :name="b" :tab="b" />
        </NTabs>
      </div>
    </template>

    <NDataTable :columns="columns" :data="units" :bordered="false" size="small" :max-height="260" :scroll-x="760">
      <template #empty>
        <NEmpty description="当前单位视角下无下级数据" />
      </template>
    </NDataTable>
  </NCard>
</template>

<style scoped>
.im-unit {
  height: 100%;
}

.im-unit__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.im-unit__heading {
  flex: none;
}

/* 20261116-chenweihua：标题行右侧的板块页签不参与伸缩；说明文字换行时页签仍靠右 */
.im-unit__tabs {
  flex: none;
  margin-left: auto;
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
